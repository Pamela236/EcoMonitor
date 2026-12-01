"""Pruebas de la API sin base de datos real: se reemplaza db.consulta por datos falsos."""
import json
import os
import re

import pytest

os.environ.setdefault("DB_HOST", "x")
os.environ.setdefault("DB_USER", "x")
os.environ.setdefault("DB_PASSWORD", "x")
os.environ.setdefault("DB_NAME", "x")
os.environ.setdefault("DB_SSL_DESACTIVADO", "1")
os.environ["ALLOWED_ORIGINS"] = "http://localhost:5173"
os.environ["CACHE_SEGUNDOS"] = "0"

import app as api  # noqa: E402
import db  # noqa: E402

CONSULTAS: list[tuple[str, tuple]] = []


@pytest.fixture()
def cliente(monkeypatch):
    CONSULTAS.clear()

    def falsa(sql, params=()):
        CONSULTAS.append((sql, params))
        if "DATE(fecha_hora) AS dia, COUNT(*)" in sql:
            return [{"dia": "2026-11-21", "vasos": 1}, {"dia": "2026-11-22", "vasos": 23}, {"dia": "2026-11-23", "vasos": 50}]
        return [{"v": 1, "n": 1}]

    monkeypatch.setattr(db, "consulta", falsa)
    return api.create_app().test_client()


def test_fechas_invalidas_dan_400(cliente):
    assert cliente.get("/api/kpis?desde=2026-13-01").status_code == 400
    assert cliente.get("/api/kpis?desde=2026-11-23&hasta=2026-11-01").status_code == 400
    assert cliente.get("/api/alarmas?limite=abc").status_code == 400


def test_serie_desconocida_da_404(cliente):
    assert cliente.get("/api/series/empleados").status_code == 404


def test_valores_van_como_parametros_no_en_el_sql(cliente):
    cliente.get("/api/kpis?desde=2026-11-21&hasta=2026-11-23")
    assert CONSULTAS
    for sql, params in CONSULTAS:
        assert "2026-11" not in sql  # las fechas nunca se pegan en el texto del SQL
        assert params == () or len(params) >= 2


def test_acumulado_del_bebedero(cliente):
    datos = cliente.get("/api/series/bebedero").get_json()
    assert [d["acumulado"] for d in datos] == [1, 24, 74]


def test_cors_solo_para_el_sitio(cliente):
    ok = cliente.get("/api/salud", headers={"Origin": "http://localhost:5173"})
    malo = cliente.get("/api/salud", headers={"Origin": "https://otro-sitio.com"})
    assert ok.headers.get("Access-Control-Allow-Origin") == "http://localhost:5173"
    assert malo.headers.get("Access-Control-Allow-Origin") is None


def test_solo_get(cliente):
    assert cliente.post("/api/kpis").status_code == 405


def test_ninguna_consulta_toca_datos_personales():
    """Ninguna consulta del código menciona Empleado, password_hash, correo ni telefono."""
    fuente = open(os.path.join(os.path.dirname(__file__), "..", "app.py"), encoding="utf-8").read()
    sqls = re.findall(r'"""[\s\S]*?"""|"(?:SELECT|FROM|WHERE)[^"]*"', fuente)
    texto = " ".join(x for x in sqls if "SELECT" in x or "FROM" in x).lower()
    for prohibido in ("empleado", "password", "correo", "telefono", "mac_address"):
        assert prohibido not in texto


def test_error_de_base_no_filtra_detalles(monkeypatch):
    def explota(*_a, **_k):
        raise RuntimeError("Access denied for user 'secreto'@'host'")

    monkeypatch.setattr(db, "consulta", explota)
    r = api.create_app().test_client().get("/api/zonas")
    assert r.status_code == 503
    assert "secreto" not in json.dumps(r.get_json())


def test_lecturas_tabla_desconocida_da_404(cliente):
    assert cliente.get("/api/lecturas/Empleado").status_code == 404
    assert cliente.get("/api/lecturas/humedad;DROP").status_code == 404


def test_lecturas_las_5_tablas(cliente):
    for nombre in ("humedad", "aire", "luz", "led", "flama", "infrarrojo"):
        r = cliente.get(f"/api/lecturas/{nombre}?pagina=2&limite=5")
        assert r.status_code == 200
        datos = r.get_json()
        assert datos["pagina"] == 2 and datos["limite"] == 5
        assert "max-age=10" in r.headers["Cache-Control"]
    sql, params = CONSULTAS[-1]
    assert "Lectura_infrarrojo" in sql
    assert params[-2:] == (5, 5)  # LIMIT y OFFSET van como parámetros


def test_lecturas_limite_y_errores(cliente):
    assert cliente.get("/api/lecturas/aire?limite=abc").status_code == 400
    assert cliente.get("/api/lecturas/aire?limite=5000").get_json()["limite"] == 100


def test_lecturas_convierte_booleanos(monkeypatch):
    def falsa(sql, params=()):
        if "COUNT(*)" in sql:
            return [{"v": 1, "ultima": "2026-11-30 22:00:00"}]
        return [{"id": 1, "id_node_mcu": 4, "zona": "Hojas secas", "flama_detectada": 1, "fecha_hora": "2026-11-30 22:00:00"}]

    monkeypatch.setattr(db, "consulta", falsa)
    datos = api.create_app().test_client().get("/api/lecturas/flama").get_json()
    assert datos["filas"][0]["flama_detectada"] is True
    assert datos["total"] == 1
