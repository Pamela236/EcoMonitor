import { useEffect, useState } from "react";
import gsap from "gsap";
import { HAY_API } from "../../data/api";
import { useAlarmas, useEstado, useKpis, usePeriodo, useSerie } from "../../data/hooks";
import { botellasAhorradas, categoriaAQI, etiquetaDia, etiquetaFechaHora, haceCuanto, horaDelDia, peorHora, type Preset } from "../../data/transform";
import { indiceDe } from "../../content/sections";
import { useSceneStore } from "../../state/sceneStore";
import { GraficaAire, GraficaBebedero, GraficaHumedad, GraficaOscurece, TablaDatos } from "./Graficas";
import { Panel } from "./Panel";

const PRESETS: { id: Preset; nombre: string }[] = [
  { id: "todo", nombre: "Todo" },
  { id: "30d", nombre: "Últimos 30 días" },
  { id: "7d", nombre: "Últimos 7 días" },
  { id: "hoy", nombre: "Último día" },
  { id: "personalizado", nombre: "Elegir fechas" },
];

/** Lleva la página a la sección del sistema en la maqueta 3D. */
function irASistema(id: string) {
  const el = document.querySelectorAll<HTMLElement>("[data-seccion]")[indiceDe(id)];
  if (!el) return;
  const destino = el.offsetTop + el.offsetHeight * 0.3;
  if (useSceneStore.getState().movimientoReducido) window.scrollTo({ top: destino });
  else gsap.to(window, { scrollTo: destino, duration: 1.8, ease: "power2.inOut" });
}

function FiltroPeriodo() {
  const { periodo, setPeriodo, rango } = usePeriodo();
  return (
    <div className="filtro" role="group" aria-label="Periodo de los datos">
      <label className="filtro__campo">
        <span>Periodo</span>
        <select
          value={periodo.preset}
          onChange={(e) => {
            const preset = e.target.value as Preset;
            setPeriodo(preset === "personalizado" ? { preset, desde: rango?.desde ?? undefined, hasta: rango?.hasta ?? undefined } : { preset });
          }}
        >
          {PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </select>
      </label>
      {periodo.preset === "personalizado" && (
        <>
          <label className="filtro__campo">
            <span>Desde</span>
            <input type="date" value={periodo.desde ?? ""} min={rango?.desde ?? undefined} max={periodo.hasta ?? rango?.hasta ?? undefined} onChange={(e) => setPeriodo({ ...periodo, desde: e.target.value || undefined })} />
          </label>
          <label className="filtro__campo">
            <span>Hasta</span>
            <input type="date" value={periodo.hasta ?? ""} min={periodo.desde ?? rango?.desde ?? undefined} max={rango?.hasta ?? undefined} onChange={(e) => setPeriodo({ ...periodo, hasta: e.target.value || undefined })} />
          </label>
        </>
      )}
    </div>
  );
}

function Indicadores() {
  const { fechas } = usePeriodo();
  const { data: k, isPending, isError, refetch } = useKpis(fechas);
  if (isError && !k)
    return (
      <div className="kpis__error" role="alert">
        No pudimos leer los indicadores.{" "}
        <button type="button" className="panel__boton" onClick={() => refetch()}>
          Reintentar
        </button>
      </div>
    );
  const aqi = k?.aqi ?? null;
  const tarjetas = [
    { id: "riego", nombre: "Humedad del suelo", valor: k?.humedad_pct != null ? `${Math.round(k.humedad_pct)}` : "—", unidad: "%", nota: "promedio del llano" },
    { id: "fuego", nombre: "Alertas de incendio", valor: k ? String(k.alertas) : "—", unidad: "alarmas", nota: "veces que sonó el buzzer" },
    { id: "aire", nombre: "Calidad del aire", valor: aqi != null ? String(Math.round(aqi)) : "—", unidad: "AQI", nota: aqi != null ? `${categoriaAQI(aqi).nombre} · más bajo es mejor` : "más bajo es mejor" },
    { id: "bebedero", nombre: "Vasos detectados", valor: k ? String(k.vasos) : "—", unidad: "vasos", nota: "botellas de plástico menos" },
    { id: "luz", nombre: "Luz ambiental", valor: k?.luz_adc != null ? String(Math.round(k.luz_adc)) : "—", unidad: `/ ${k?.luz_max ?? 1023}`, nota: "nivel del sensor LDR" },
  ];
  return (
    <ul className="kpis" aria-busy={isPending}>
      {tarjetas.map((t) => (
        <li key={t.id} className="kpi">
          <p className="kpi__nombre">{t.nombre}</p>
          <p className="kpi__valor">
            {t.valor} <small>{t.unidad}</small>
          </p>
          <p className="kpi__nota">{t.nota}</p>
          <button type="button" className="kpi__ir" onClick={() => irASistema(t.id)}>
            Ver en la maqueta ↑
          </button>
        </li>
      ))}
    </ul>
  );
}

function PanelAire() {
  const { fechas } = usePeriodo();
  const q = useSerie("aire", fechas);
  const datos = q.data ?? [];
  const peor = peorHora(datos, (p) => p.aqi);
  const mejor = datos.filter((p) => p.aqi != null).sort((a, b) => (a.aqi ?? 0) - (b.aqi ?? 0))[0];
  return (
    <Panel
      icono="🍃"
      titulo="Aire: ¿a qué hora conviene visitar el parque?"
      subtitulo={peor && mejor ? `AQI promedio por hora (más bajo es mejor). Mejor a las ${mejor.hora}:00 h; evita las ${peor.hora}:00 h.` : "AQI promedio por hora del día · más bajo es mejor"}
      cargando={q.isPending}
      error={q.isError && !q.data}
      vacio={!q.isPending && datos.length === 0}
      alReintentar={() => q.refetch()}
      tabla={<TablaDatos columnas={["Hora", "AQI promedio", "Categoría"]} filas={datos.map((p) => [`${p.hora}:00`, Math.round(p.aqi ?? 0), categoriaAQI(p.aqi ?? 0).nombre])} />}
    >
      <GraficaAire datos={datos} />
    </Panel>
  );
}

function PanelHumedad() {
  const { fechas } = usePeriodo();
  const q = useSerie("humedad", fechas);
  const datos = q.data ?? [];
  const seca = datos.filter((p) => p.humedad_pct != null).sort((a, b) => (a.humedad_pct ?? 0) - (b.humedad_pct ?? 0))[0];
  return (
    <Panel
      icono="🌱"
      titulo="Riego: ¿a qué hora el suelo está más seco?"
      subtitulo={seca ? `El suelo está más seco a las ${seca.hora}:00 h (${seca.humedad_pct?.toFixed(0)} %).` : "Humedad promedio del suelo por hora del día"}
      cargando={q.isPending}
      error={q.isError && !q.data}
      vacio={!q.isPending && datos.length === 0}
      alReintentar={() => q.refetch()}
      tabla={<TablaDatos columnas={["Hora", "Humedad del suelo"]} filas={datos.map((p) => [`${p.hora}:00`, `${p.humedad_pct?.toFixed(1)} %`])} />}
    >
      <GraficaHumedad datos={datos} />
    </Panel>
  );
}

function PanelBebedero() {
  const { fechas } = usePeriodo();
  const q = useSerie("bebedero", fechas);
  const datos = q.data ?? [];
  return (
    <Panel
      icono="💧"
      titulo="Bebedero: ¿cuántas botellas de plástico se han ahorrado?"
      subtitulo={datos.length ? `${botellasAhorradas(datos)} botellas ahorradas en el periodo.` : "Vasos por día y acumulado"}
      cargando={q.isPending}
      error={q.isError && !q.data}
      vacio={!q.isPending && datos.length === 0}
      alReintentar={() => q.refetch()}
      tabla={<TablaDatos columnas={["Día", "Vasos", "Acumulado"]} filas={datos.map((p) => [etiquetaDia(p.dia), p.vasos, p.acumulado])} />}
    >
      <GraficaBebedero datos={datos} />
    </Panel>
  );
}

function PanelOscurece() {
  const { fechas } = usePeriodo();
  const q = useSerie("oscurece", fechas);
  const datos = q.data ?? [];
  return (
    <Panel
      icono="💡"
      titulo="Alumbrado: ¿a qué hora oscurece cada día?"
      subtitulo="Primera vez en el día que se encendió la tira LED"
      cargando={q.isPending}
      error={q.isError && !q.data}
      vacio={!q.isPending && datos.length === 0}
      alReintentar={() => q.refetch()}
      tabla={<TablaDatos columnas={["Día", "Hora en que oscureció"]} filas={datos.map((p) => [etiquetaDia(p.dia), horaDelDia(p.segundos)])} />}
    >
      <GraficaOscurece datos={datos} />
    </Panel>
  );
}

function PanelAlarmas() {
  const { fechas } = usePeriodo();
  const [pagina, setPagina] = useState(1);
  const limite = 6;
  useEffect(() => setPagina(1), [fechas.desde, fechas.hasta]);
  const q = useAlarmas(fechas, pagina, limite);
  const total = q.data?.total ?? 0;
  const paginas = Math.max(1, Math.ceil(total / limite));
  const filas = q.data?.filas ?? [];
  return (
    <Panel
      icono="🔥"
      titulo="Bitácora de alarmas de incendio"
      subtitulo={`${total} ${total === 1 ? "vez" : "veces"} sonó el buzzer en el periodo`}
      cargando={q.isPending}
      error={q.isError && !q.data}
      vacio={!q.isPending && total === 0}
      alReintentar={() => q.refetch()}
    >
      <table className="tabla">
        <thead>
          <tr>
            <th scope="col">NodeMCU</th>
            <th scope="col">Zona</th>
            <th scope="col">Fecha y hora</th>
            <th scope="col">Buzzer</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.id}>
              <td>{f.id_node_mcu}</td>
              <td>{f.zona}</td>
              <td>{etiquetaFechaHora(f.fecha_hora)}</td>
              <td>
                <span className="insignia insignia--alerta">⚠ Sonó</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <nav className="paginacion" aria-label="Páginas de la bitácora">
        <button type="button" className="panel__boton" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)} aria-label="Página anterior">
          ‹
        </button>
        <span>
          {total === 0 ? 0 : (pagina - 1) * limite + 1}–{Math.min(total, pagina * limite)} de {total}
        </span>
        <button type="button" className="panel__boton" disabled={pagina >= paginas} onClick={() => setPagina((p) => p + 1)} aria-label="Página siguiente">
          ›
        </button>
      </nav>
    </Panel>
  );
}

function PanelEstado() {
  const q = useEstado();
  const e = q.data;
  const sistemas = e
    ? [
        { id: "riego", nombre: "Riego", texto: e.riego.humedad_pct != null ? `${Math.round(e.riego.humedad_pct)} % de humedad` : "—", activo: !!e.riego.bomba_encendida, activoTxt: "Bomba regando", lectura: e.riego.lectura },
        { id: "luz", nombre: "Iluminación", texto: e.luz.valor_adc != null ? `Luz ${e.luz.valor_adc} / 1023` : "—", activo: (e.luz.brillo_pct ?? 0) > 0, activoTxt: "LED encendidos", lectura: e.luz.lectura },
        { id: "aire", nombre: "Calidad del aire", texto: e.aire.aqi != null ? `AQI ${e.aire.aqi} · ${e.aire.calidad ?? categoriaAQI(e.aire.aqi).nombre}` : "—", activo: false, activoTxt: "", lectura: e.aire.lectura },
        { id: "fuego", nombre: "Alerta de fuego", texto: e.fuego.flama ? "Flama detectada" : "Sin flama", activo: !!e.fuego.buzzer_encendido, activoTxt: "Buzzer sonando", lectura: e.fuego.lectura },
        { id: "bebedero", nombre: "Bebedero", texto: e.bebedero.vaso ? "Vaso detectado" : "Esperando vaso", activo: !!e.bebedero.vaso, activoTxt: "Sirviendo agua", lectura: e.bebedero.lectura },
      ]
    : [];
  return (
    <Panel icono="📡" titulo="Así está el parque ahora" subtitulo="Última lectura de cada sistema" cargando={q.isPending} error={q.isError && !q.data} alReintentar={() => q.refetch()}>
      <ul className="estado">
        {sistemas.map((s) => (
          <li key={s.id}>
            <button type="button" className="estado__fila" onClick={() => irASistema(s.id)}>
              <span className="estado__nombre">{s.nombre}</span>
              <span className="estado__texto">{s.texto}</span>
              {s.activo && <span className={`insignia ${s.id === "fuego" ? "insignia--alerta" : ""}`}>● {s.activoTxt}</span>}
              <span className="estado__cuando">{haceCuanto(s.lectura)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function LineaEstado() {
  const { fechas } = usePeriodo();
  const { data, isFetching, isError } = useKpis(fechas);
  if (!HAY_API)
    return (
      <p className="linea-estado linea-estado--muestra" role="status">
        Datos de muestra · conecta la API para ver las lecturas de Aiven en vivo
      </p>
    );
  return (
    <p className={`linea-estado ${isError ? "linea-estado--error" : ""}`} role="status">
      <span className="linea-estado__punto" aria-hidden="true" />
      {isError ? "Sin conexión con la base · mostrando lo último que llegó" : `En vivo desde MySQL en Aiven · última lectura ${haceCuanto(data?.ultima_lectura)}`}
      {isFetching && !isError && <span className="linea-estado__sync"> · actualizando…</span>}
      <span className="linea-estado__nota"> · se actualiza cada minuto</span>
    </p>
  );
}

/** Dashboard en vivo: mismo contenido que el dashboard de Looker Studio, pero interactivo y dentro de la página. */
export function Dashboard() {
  return (
    <div className="tablero" id="datos">
      <header className="tablero__cabeza">
        <div>
          <p className="tarjeta__kicker">Los datos del parque</p>
          <h2 className="tablero__titulo">
            <img src={import.meta.env.BASE_URL + "marca/logo.png"} alt="EcoMonitor" className="tablero__logo" width={180} height={56} />
            <span>Cuidado y uso del parque</span>
          </h2>
          <LineaEstado />
          <a className="panel__boton enlace-lecturas" href={import.meta.env.BASE_URL + "lecturas/"}>
            📋 Ver las 5 tablas de lecturas en vivo · cada 20 s →
          </a>
        </div>
        <FiltroPeriodo />
      </header>
      <Indicadores />
      <div className="tablero__rejilla">
        <PanelBebedero />
        <PanelOscurece />
        <PanelHumedad />
        <PanelAire />
        <PanelAlarmas />
        <PanelEstado />
      </div>
    </div>
  );
}
