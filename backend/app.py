"""
API de solo lectura de EcoMonitor.

Lee las lecturas de los sensores desde MySQL (Aiven) y las entrega a la página.
Nunca toca la tabla Empleado ni expone contraseñas, correos o teléfonos.
"""
from __future__ import annotations

import logging
import os
import threading
import time
from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Any, Callable

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS

load_dotenv()

import db  # noqa: E402  (después de cargar el .env)

log = logging.getLogger("ecomonitor")

ADC_MAX = 1023
# En la maqueta, el sensor de humedad guarda la lectura cruda del ADC en humedad_pct
# (más alto = más seco). La página la muestra como % de humedad: (1023 − lectura) / 1023 × 100,
# igual que el dashboard de Looker Studio. Si algún día la columna guarda ya un porcentaje, pon HUMEDAD_ES_ADC=0.
HUMEDAD_ES_ADC = os.getenv("HUMEDAD_ES_ADC", "1") == "1"
EXPR_HUMEDAD = f"(({ADC_MAX} - humedad_pct) / {ADC_MAX} * 100)" if HUMEDAD_ES_ADC else "humedad_pct"

FECHA_MIN = date(2000, 1, 1)
FECHA_MAX = date(2999, 12, 31)


# ---------------------------------------------------------------- utilidades

class ErrorPeticion(ValueError):
    pass


def _fecha(nombre: str, defecto: date) -> date:
    v = request.args.get(nombre, "").strip()
    if not v:
        return defecto
    try:
        return datetime.strptime(v, "%Y-%m-%d").date()
    except ValueError as e:
        raise ErrorPeticion(f"'{nombre}' debe tener formato AAAA-MM-DD") from e


def periodo() -> tuple[datetime, datetime]:
    """Rango [desde, hasta + 1 día) a partir de ?desde=AAAA-MM-DD&hasta=AAAA-MM-DD."""
    desde = _fecha("desde", FECHA_MIN)
    hasta = _fecha("hasta", FECHA_MAX)
    if desde > hasta:
        raise ErrorPeticion("'desde' no puede ser después de 'hasta'")
    return datetime.combine(desde, datetime.min.time()), datetime.combine(hasta, datetime.min.time()) + timedelta(days=1)


def _entero(nombre: str, defecto: int, minimo: int, maximo: int) -> int:
    v = request.args.get(nombre, "").strip()
    if not v:
        return defecto
    if not v.isdigit():
        raise ErrorPeticion(f"'{nombre}' debe ser un número entero")
    return max(minimo, min(maximo, int(v)))


def _json(v: Any) -> Any:
    if isinstance(v, Decimal):
        return float(v)
    if isinstance(v, datetime):
        return v.isoformat(sep=" ")
    if isinstance(v, date):
        return v.isoformat()
    if isinstance(v, timedelta):  # columnas TIME
        return int(v.total_seconds())
    if isinstance(v, dict):
        return {k: _json(x) for k, x in v.items()}
    if isinstance(v, (list, tuple)):
        return [_json(x) for x in v]
    return v


def _redondear(v: Any, d: int = 1) -> float | None:
    return None if v is None else round(float(v), d)


class Cache:
    """Caché en memoria con caducidad: muchas visitas a la vez = una sola consulta a la base."""

    def __init__(self, segundos: int):
        self.segundos = segundos
        self._datos: dict[str, tuple[float, Any]] = {}
        self._candado = threading.Lock()

    def obtener(self, clave: str, calcular: Callable[[], Any]) -> Any:
        ahora = time.monotonic()
        with self._candado:
            hit = self._datos.get(clave)
            if hit and ahora - hit[0] < self.segundos:
                return hit[1]
        valor = calcular()
        with self._candado:
            self._datos[clave] = (ahora, valor)
        return valor


# ---------------------------------------------------------------- consultas

def q_kpis(desde: datetime, hasta: datetime) -> dict[str, Any]:
    p = (desde, hasta)
    hum = db.una(f"SELECT AVG({EXPR_HUMEDAD}) AS v, COUNT(*) AS n FROM Lectura_humedad WHERE fecha_hora >= %s AND fecha_hora < %s", p)
    alertas = db.una("SELECT COUNT(*) AS v FROM Activacion_buzzer WHERE encendido = 1 AND fecha_hora >= %s AND fecha_hora < %s", p)
    aire = db.una("SELECT AVG(valor_sensor) AS v, COUNT(*) AS n FROM Lectura_aire WHERE fecha_hora >= %s AND fecha_hora < %s", p)
    vasos = db.una("SELECT COUNT(*) AS v FROM Lectura_infrarrojo WHERE objeto_detectado = 1 AND fecha_hora >= %s AND fecha_hora < %s", p)
    luz = db.una("SELECT AVG(valor_adc) AS v, COUNT(*) AS n FROM Lectura_luz WHERE fecha_hora >= %s AND fecha_hora < %s", p)
    ultima = db.una(
        """
        SELECT MAX(x) AS v FROM (
          SELECT MAX(fecha_hora) AS x FROM Lectura_humedad
          UNION ALL SELECT MAX(fecha_hora) FROM Lectura_aire
          UNION ALL SELECT MAX(fecha_hora) FROM Lectura_luz
          UNION ALL SELECT MAX(fecha_hora) FROM Lectura_flama
          UNION ALL SELECT MAX(fecha_hora) FROM Lectura_infrarrojo
        ) t
        """
    )
    return {
        "humedad_pct": _redondear(hum.get("v")),
        "alertas": int(alertas.get("v") or 0),
        "aqi": _redondear(aire.get("v")),
        "vasos": int(vasos.get("v") or 0),
        "luz_adc": _redondear(luz.get("v")),
        "luz_max": ADC_MAX,
        "lecturas": {"humedad": hum.get("n", 0), "aire": aire.get("n", 0), "luz": luz.get("n", 0)},
        "ultima_lectura": ultima.get("v"),
    }


def q_serie_aire(desde: datetime, hasta: datetime) -> list[dict[str, Any]]:
    filas = db.consulta(
        "SELECT HOUR(fecha_hora) AS hora, AVG(valor_sensor) AS aqi, COUNT(*) AS n FROM Lectura_aire "
        "WHERE fecha_hora >= %s AND fecha_hora < %s GROUP BY HOUR(fecha_hora) ORDER BY hora",
        (desde, hasta),
    )
    return [{"hora": f["hora"], "aqi": _redondear(f["aqi"]), "n": f["n"]} for f in filas]


def q_serie_humedad(desde: datetime, hasta: datetime) -> list[dict[str, Any]]:
    filas = db.consulta(
        f"SELECT HOUR(fecha_hora) AS hora, AVG({EXPR_HUMEDAD}) AS humedad, COUNT(*) AS n FROM Lectura_humedad "
        "WHERE fecha_hora >= %s AND fecha_hora < %s GROUP BY HOUR(fecha_hora) ORDER BY hora",
        (desde, hasta),
    )
    return [{"hora": f["hora"], "humedad_pct": _redondear(f["humedad"]), "n": f["n"]} for f in filas]


def q_serie_bebedero(desde: datetime, hasta: datetime) -> list[dict[str, Any]]:
    filas = db.consulta(
        "SELECT DATE(fecha_hora) AS dia, COUNT(*) AS vasos FROM Lectura_infrarrojo "
        "WHERE objeto_detectado = 1 AND fecha_hora >= %s AND fecha_hora < %s GROUP BY DATE(fecha_hora) ORDER BY dia",
        (desde, hasta),
    )
    acumulado = 0
    out = []
    for f in filas:
        acumulado += int(f["vasos"])
        out.append({"dia": f["dia"], "vasos": int(f["vasos"]), "acumulado": acumulado})
    return out


def q_serie_oscurece(desde: datetime, hasta: datetime) -> list[dict[str, Any]]:
    # Primera vez en el día que se encendió la tira LED = la hora en que oscureció
    filas = db.consulta(
        "SELECT DATE(fecha_hora) AS dia, MIN(TIME(fecha_hora)) AS hora FROM Activacion_led "
        "WHERE fecha_hora >= %s AND fecha_hora < %s GROUP BY DATE(fecha_hora) ORDER BY dia",
        (desde, hasta),
    )
    return [{"dia": f["dia"], "segundos": f["hora"]} for f in filas]


def q_alarmas(desde: datetime, hasta: datetime, limite: int, pagina: int) -> dict[str, Any]:
    p = (desde, hasta)
    total = db.una("SELECT COUNT(*) AS v FROM Activacion_buzzer WHERE encendido = 1 AND fecha_hora >= %s AND fecha_hora < %s", p)
    filas = db.consulta(
        "SELECT b.id_activacion_buzzer AS id, b.id_node_mcu, z.nombre AS zona, b.fecha_hora, b.encendido "
        "FROM Activacion_buzzer b JOIN Node_mcu n ON n.id_node_mcu = b.id_node_mcu JOIN Zona z ON z.id_zona = n.id_zona "
        "WHERE b.encendido = 1 AND b.fecha_hora >= %s AND b.fecha_hora < %s "
        "ORDER BY b.fecha_hora DESC LIMIT %s OFFSET %s",
        (desde, hasta, limite, (pagina - 1) * limite),
    )
    return {"total": int(total.get("v") or 0), "pagina": pagina, "limite": limite, "filas": filas}


def q_estado() -> dict[str, Any]:
    """Última lectura de cada sistema, para que la maqueta 3D muestre el estado real."""
    ult = lambda sql: db.una(sql + " ORDER BY fecha_hora DESC LIMIT 1")  # noqa: E731 (SQL fijo, sin parámetros)
    hum = ult(f"SELECT {EXPR_HUMEDAD} AS humedad_pct, fecha_hora FROM Lectura_humedad")
    bomba = ult("SELECT encendida, duracion_seg, fecha_hora FROM Activacion_bomba")
    luz = ult("SELECT valor_adc, fecha_hora FROM Lectura_luz")
    led = ult("SELECT brillo_pct, modo, fecha_hora FROM Activacion_led")
    aire = ult("SELECT valor_sensor AS aqi, calidad, fecha_hora FROM Lectura_aire")
    flama = ult("SELECT flama_detectada, fecha_hora FROM Lectura_flama")
    buzzer = ult("SELECT encendido, fecha_hora FROM Activacion_buzzer")
    ir = ult("SELECT objeto_detectado, fecha_hora FROM Lectura_infrarrojo")
    servo = ult("SELECT angulo, fecha_hora FROM Activacion_servo")
    nodos = db.consulta(
        "SELECT n.id_node_mcu AS id, n.nombre, n.ip, n.estado, z.nombre AS zona FROM Node_mcu n JOIN Zona z ON z.id_zona = n.id_zona ORDER BY n.id_node_mcu"
    )
    return {
        "riego": {"humedad_pct": _redondear(hum.get("humedad_pct")), "lectura": hum.get("fecha_hora"), "bomba_encendida": bool(bomba.get("encendida")) if bomba else None, "bomba": bomba.get("fecha_hora")},
        "luz": {"valor_adc": luz.get("valor_adc"), "lectura": luz.get("fecha_hora"), "brillo_pct": led.get("brillo_pct"), "led": led.get("fecha_hora")},
        "aire": {"aqi": aire.get("aqi"), "calidad": aire.get("calidad"), "lectura": aire.get("fecha_hora")},
        "fuego": {"flama": bool(flama.get("flama_detectada")) if flama else None, "lectura": flama.get("fecha_hora"), "buzzer_encendido": bool(buzzer.get("encendido")) if buzzer else None, "buzzer": buzzer.get("fecha_hora")},
        "bebedero": {"vaso": bool(ir.get("objeto_detectado")) if ir else None, "lectura": ir.get("fecha_hora"), "angulo_servo": servo.get("angulo"), "servo": servo.get("fecha_hora")},
        "nodos": nodos,
    }


def q_zonas() -> list[dict[str, Any]]:
    return db.consulta("SELECT id_zona AS id, nombre, descripcion, area FROM Zona ORDER BY id_zona")


def q_rango() -> dict[str, Any]:
    """Primer y último día con lecturas, para el selector de periodo."""
    f = db.una(
        """
        SELECT DATE(MIN(m)) AS desde, DATE(MAX(x)) AS hasta FROM (
          SELECT MIN(fecha_hora) AS m, MAX(fecha_hora) AS x FROM Lectura_humedad
          UNION ALL SELECT MIN(fecha_hora), MAX(fecha_hora) FROM Lectura_aire
          UNION ALL SELECT MIN(fecha_hora), MAX(fecha_hora) FROM Lectura_luz
          UNION ALL SELECT MIN(fecha_hora), MAX(fecha_hora) FROM Lectura_infrarrojo
          UNION ALL SELECT MIN(fecha_hora), MAX(fecha_hora) FROM Activacion_buzzer
        ) t
        """
    )
    return {"desde": f.get("desde"), "hasta": f.get("hasta")}


# Las 5 tablas de lectura que la página de tablas muestra completas.
# Los nombres de tabla y columnas son fijos: nunca se arman con texto de la petición.
LECTURAS: dict[str, dict[str, str]] = {
    "humedad": {"tabla": "Lectura_humedad", "id": "id_lectura_humedad", "campos": f"t.humedad_pct AS valor_adc, {EXPR_HUMEDAD} AS humedad_pct"},
    "aire": {"tabla": "Lectura_aire", "id": "id_lectura_aire", "campos": "t.valor_sensor, t.calidad"},
    "luz": {"tabla": "Lectura_luz", "id": "id_lectura_luz", "campos": "t.valor_adc"},
    # La tira LED responde a la luz: cada activación guarda la lectura del LDR que la provocó
    "led": {"tabla": "Activacion_led", "id": "id_activacion_led", "campos": "t.id_lectura_luz, t.brillo_pct, t.color, t.modo"},
    "flama": {"tabla": "Lectura_flama", "id": "id_lectura_flama", "campos": "t.flama_detectada"},
    "infrarrojo": {"tabla": "Lectura_infrarrojo", "id": "id_lectura_ir", "campos": "t.objeto_detectado"},
}
_BOOLEANOS = ("flama_detectada", "objeto_detectado")


def q_lecturas(nombre: str, desde: datetime, hasta: datetime, limite: int, pagina: int) -> dict[str, Any]:
    """Filas de una tabla de lectura, de la más nueva a la más vieja, con la zona de su NodeMCU."""
    d = LECTURAS[nombre]
    p = (desde, hasta)
    resumen = db.una(f"SELECT COUNT(*) AS v, MAX(fecha_hora) AS ultima FROM {d['tabla']} WHERE fecha_hora >= %s AND fecha_hora < %s", p)
    filas = db.consulta(
        f"SELECT t.{d['id']} AS id, t.id_node_mcu, z.nombre AS zona, {d['campos']}, t.fecha_hora FROM {d['tabla']} t "
        "LEFT JOIN Node_mcu n ON n.id_node_mcu = t.id_node_mcu LEFT JOIN Zona z ON z.id_zona = n.id_zona "
        f"WHERE t.fecha_hora >= %s AND t.fecha_hora < %s ORDER BY t.fecha_hora DESC, t.{d['id']} DESC LIMIT %s OFFSET %s",
        (desde, hasta, limite, (pagina - 1) * limite),
    )
    for f in filas:
        if "humedad_pct" in f:
            f["humedad_pct"] = _redondear(f["humedad_pct"])
        for b in _BOOLEANOS:
            if b in f and f[b] is not None:
                f[b] = bool(f[b])
    return {"total": int(resumen.get("v") or 0), "ultima_lectura": resumen.get("ultima"), "pagina": pagina, "limite": limite, "filas": filas}


# ---------------------------------------------------------------- app

def create_app() -> Flask:
    app = Flask(__name__)
    app.json.ensure_ascii = False
    origenes = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
    CORS(app, resources={r"/api/*": {"origins": origenes}}, methods=["GET"], max_age=3600)
    cache = Cache(int(os.getenv("CACHE_SEGUNDOS", "30")))
    # La página de tablas se refresca cada 20 s: su caché tiene que ser más corta que eso
    cache_lecturas = Cache(int(os.getenv("CACHE_LECTURAS_SEGUNDOS", "10")))

    def responder(clave: str, calcular: Callable[[], Any], cache: Cache = cache, max_age: int = 30):
        try:
            datos = cache.obtener(clave, calcular)
        except ErrorPeticion as e:
            return jsonify({"error": str(e)}), 400
        except Exception:  # noqa: BLE001
            # El detalle se queda en el log del servidor; al navegador no se le filtran datos de la base
            log.exception("Error consultando la base")
            return jsonify({"error": "No se pudo leer la base de datos"}), 503
        resp = jsonify(_json(datos))
        resp.headers["Cache-Control"] = f"public, max-age={max_age}"
        return resp

    def con_periodo(nombre: str, fn: Callable[[datetime, datetime], Any]):
        try:
            d, h = periodo()
        except ErrorPeticion as e:
            return jsonify({"error": str(e)}), 400
        return responder(f"{nombre}:{d:%F}:{h:%F}", lambda: fn(d, h))

    @app.get("/api/salud")
    def salud():
        return jsonify({"ok": True})

    @app.get("/api/kpis")
    def kpis():
        return con_periodo("kpis", q_kpis)

    series = {"aire": q_serie_aire, "humedad": q_serie_humedad, "bebedero": q_serie_bebedero, "oscurece": q_serie_oscurece}

    @app.get("/api/series/<nombre>")
    def serie(nombre: str):
        fn = series.get(nombre)
        if fn is None:
            return jsonify({"error": f"Serie desconocida. Usa una de: {', '.join(series)}"}), 404
        return con_periodo(f"serie-{nombre}", fn)

    @app.get("/api/alarmas")
    def alarmas():
        try:
            d, h = periodo()
            limite = _entero("limite", 8, 1, 100)
            pagina = _entero("pagina", 1, 1, 100000)
        except ErrorPeticion as e:
            return jsonify({"error": str(e)}), 400
        return responder(f"alarmas:{d:%F}:{h:%F}:{limite}:{pagina}", lambda: q_alarmas(d, h, limite, pagina))

    @app.get("/api/lecturas/<nombre>")
    def lecturas(nombre: str):
        if nombre not in LECTURAS:
            return jsonify({"error": f"Tabla desconocida. Usa una de: {', '.join(LECTURAS)}"}), 404
        try:
            d, h = periodo()
            limite = _entero("limite", 10, 1, 100)
            pagina = _entero("pagina", 1, 1, 100000)
        except ErrorPeticion as e:
            return jsonify({"error": str(e)}), 400
        return responder(
            f"lecturas-{nombre}:{d:%F}:{h:%F}:{limite}:{pagina}",
            lambda: q_lecturas(nombre, d, h, limite, pagina),
            cache=cache_lecturas,
            max_age=10,
        )

    @app.get("/api/estado")
    def estado():
        return responder("estado", q_estado)

    @app.get("/api/zonas")
    def zonas():
        return responder("zonas", q_zonas)

    @app.get("/api/rango")
    def rango():
        return responder("rango", q_rango)

    @app.after_request
    def seguridad(resp):
        resp.headers["X-Content-Type-Options"] = "nosniff"
        return resp

    return app


app = create_app()

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    app.run(host="127.0.0.1", port=int(os.getenv("PORT", "5000")), debug=False)
