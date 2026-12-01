import { useEffect, useRef, useState, type ReactNode } from "react";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { HAY_API, type FilasLectura, type TablaLectura } from "../data/api";
import { REFRESCO_LECTURAS_MS, useLecturas } from "../data/hooks";
import { ADC_MAX, categoriaAQI, etiquetaDia, haceCuanto } from "../data/transform";
import { Panel } from "../components/dashboard/Panel";

const LIMITE = 10;

interface Columna<K extends TablaLectura> {
  titulo: string;
  celda(f: FilasLectura[K]): ReactNode;
}
interface ConfigTabla<K extends TablaLectura> {
  id: K;
  icono: string;
  titulo: string;
  tablaSQL: string;
  columnas: Columna<K>[];
}

/** "2026-11-23 11:37:06" → "23 nov · 11:37:06" (aquí sí importan los segundos) */
const fechaHora = (iso: string) => `${etiquetaDia(iso)} · ${iso.slice(11, 19)}`;
const numero = (v: number | null | undefined, d = 0) => (v == null ? "—" : v.toFixed(d));

const colZona = { titulo: "Zona", celda: (f: { zona: string | null; id_node_mcu: number }) => <>{f.zona ?? "—"} <small className="lecturas__nodo">NodeMCU {f.id_node_mcu}</small></> };
const colFecha = { titulo: "Fecha y hora", celda: (f: { fecha_hora: string }) => fechaHora(f.fecha_hora) };
const colId = { titulo: "#", celda: (f: { id: number }) => <span className="lecturas__id">{f.id}</span> };

const HUMEDAD: ConfigTabla<"humedad"> = {
  id: "humedad",
  icono: "🌱",
  titulo: "Humedad del suelo",
  tablaSQL: "Lectura_humedad",
  columnas: [colId, colZona, { titulo: "Sensor (ADC)", celda: (f) => numero(f.valor_adc) }, { titulo: "Humedad", celda: (f) => `${numero(f.humedad_pct, 1)} %` }, colFecha],
};
const AIRE: ConfigTabla<"aire"> = {
  id: "aire",
  icono: "🍃",
  titulo: "Calidad del aire",
  tablaSQL: "Lectura_aire",
  columnas: [
    colId,
    colZona,
    { titulo: "AQI", celda: (f) => numero(f.valor_sensor) },
    {
      titulo: "Calidad",
      celda: (f) => {
        const nombre = f.calidad ?? (f.valor_sensor != null ? categoriaAQI(f.valor_sensor).nombre : "—");
        const clase = nombre === "Mala" ? "insignia--alerta" : nombre === "Moderada" ? "insignia--aviso" : "";
        return <span className={`insignia ${clase}`}>{nombre}</span>;
      },
    },
    colFecha,
  ],
};
const LUZ: ConfigTabla<"luz"> = {
  id: "luz",
  icono: "💡",
  titulo: "Lecturas del LDR",
  tablaSQL: "Lectura_luz",
  columnas: [colId, colZona, { titulo: `Sensor LDR (/ ${ADC_MAX})`, celda: (f) => numero(f.valor_adc) }, colFecha],
};

/** Colores con nombre que guarda la tira LED; "0,8,255" se toma como RGB. */
const COLORES: Record<string, string> = {
  rojo: "#e0574f", verde: "#4fbf5c", azul: "#3d7bff", blanco: "#f4f4f0", amarillo: "#f2d24e", naranja: "#f08a3c",
  morado: "#9b5de5", rosa: "#ff7eb6", cian: "#3fd4e0", turquesa: "#3fd4c0", violeta: "#8f6bff",
};
function coloresCSS(texto: string): string[] {
  const rgb = texto.match(/^\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*$/);
  if (rgb) return [`rgb(${rgb[1]}, ${rgb[2]}, ${rgb[3]})`];
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/\s+y\s+|,|\//)
    .map((c) => COLORES[c.trim()])
    .filter((c): c is string => !!c);
}
function Color({ texto }: { texto: string | null }) {
  if (!texto) return <>—</>;
  return (
    <span className="lecturas__color">
      {coloresCSS(texto).map((c, i) => (
        <span key={i} className="lecturas__muestra" style={{ background: c }} aria-hidden="true" />
      ))}
      {texto}
    </span>
  );
}

const LED: ConfigTabla<"led"> = {
  id: "led",
  icono: "🌈",
  titulo: "Activaciones de la tira LED",
  tablaSQL: "Activacion_led",
  columnas: [
    colId,
    { titulo: "Modo", celda: (f) => (f.modo === "Alarma" ? <span className="insignia insignia--alerta">{f.modo}</span> : <span className="insignia">{f.modo ?? "—"}</span>) },
    { titulo: "Color", celda: (f) => <Color texto={f.color} /> },
    { titulo: "Brillo", celda: (f) => (f.brillo_pct == null ? "—" : `${f.brillo_pct} %`) },
    { titulo: "Lectura LDR", celda: (f) => (f.id_lectura_luz == null ? "—" : <span className="lecturas__id">#{f.id_lectura_luz}</span>) },
    colFecha,
  ],
};
const FLAMA: ConfigTabla<"flama"> = {
  id: "flama",
  icono: "🔥",
  titulo: "Detector de flama",
  tablaSQL: "Lectura_flama",
  columnas: [
    colId,
    colZona,
    { titulo: "Flama", celda: (f) => (f.flama_detectada ? <span className="insignia insignia--alerta">⚠ Detectada</span> : <span className="insignia insignia--neutra">Sin flama</span>) },
    colFecha,
  ],
};
const INFRARROJO: ConfigTabla<"infrarrojo"> = {
  id: "infrarrojo",
  icono: "💧",
  titulo: "Bebedero (infrarrojo)",
  tablaSQL: "Lectura_infrarrojo",
  columnas: [
    colId,
    colZona,
    { titulo: "Vaso", celda: (f) => (f.objeto_detectado ? <span className="insignia">● Detectado</span> : <span className="insignia insignia--neutra">Sin vaso</span>) },
    colFecha,
  ],
};
/** Índice de arriba: la tira LED va dentro del panel de luz. */
const INDICE = [HUMEDAD, AIRE, { ...LUZ, titulo: "Luz y tira LED" }, FLAMA, INFRARROJO];

/** Ids que llegaron en el último refresco, para resaltarlos un momento. Solo en la primera página. */
function useFilasNuevas(filas: { id: number }[] | undefined, pagina: number) {
  const maximo = useRef<number | null>(null);
  const [nuevas, setNuevas] = useState<ReadonlySet<number>>(new Set());
  useEffect(() => {
    if (!filas?.length || pagina !== 1) return;
    const max = Math.max(...filas.map((f) => f.id));
    const antes = maximo.current;
    if (antes !== null && max > antes) setNuevas(new Set(filas.filter((f) => f.id > antes).map((f) => f.id)));
    maximo.current = Math.max(antes ?? 0, max);
  }, [filas, pagina]);
  return nuevas;
}

/** Estado de una tabla paginada: su consulta, la página y las filas nuevas. */
function useTablaPaginada<K extends TablaLectura>(id: K) {
  const [pagina, setPagina] = useState(1);
  const q = useLecturas(id, pagina, LIMITE);
  const total = q.data?.total ?? 0;
  const nuevas = useFilasNuevas(q.data?.filas, pagina);
  return { q, pagina, setPagina, total, paginas: Math.max(1, Math.ceil(total / LIMITE)), filas: q.data?.filas ?? [], nuevas };
}
type TablaPaginada<K extends TablaLectura> = ReturnType<typeof useTablaPaginada<K>>;

const resumen = (t: TablaPaginada<TablaLectura>) =>
  t.q.data ? `${t.total.toLocaleString("es-MX")} ${t.total === 1 ? "fila" : "filas"} · última ${haceCuanto(t.q.data.ultima_lectura)}` : "";

function CuerpoTabla<K extends TablaLectura>({ config, t }: { config: ConfigTabla<K>; t: TablaPaginada<K> }) {
  const { pagina, setPagina, total, paginas, filas, nuevas } = t;
  return (
    <>
      <div className="lecturas__desliza">
        <table className="tabla">
          <caption className="lecturas__sql">{config.tablaSQL}</caption>
          <thead>
            <tr>
              {config.columnas.map((c) => (
                <th key={c.titulo} scope="col">
                  {c.titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.id} className={nuevas.has(f.id) ? "fila--nueva" : undefined}>
                {config.columnas.map((c) => (
                  <td key={c.titulo}>{c.celda(f)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <nav className="paginacion" aria-label={`Páginas de ${config.titulo}`}>
        {pagina > 1 && (
          <button type="button" className="panel__boton" onClick={() => setPagina(1)}>
            Más recientes
          </button>
        )}
        <button type="button" className="panel__boton" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)} aria-label="Página anterior">
          ‹
        </button>
        <span>
          {total === 0 ? 0 : (pagina - 1) * LIMITE + 1}–{Math.min(total, pagina * LIMITE)} de {total.toLocaleString("es-MX")}
        </span>
        <button type="button" className="panel__boton" disabled={pagina >= paginas} onClick={() => setPagina((p) => p + 1)} aria-label="Página siguiente">
          ›
        </button>
      </nav>
    </>
  );
}

function PanelLectura<K extends TablaLectura>({ config }: { config: ConfigTabla<K> }) {
  const t = useTablaPaginada(config.id);
  return (
    <div id={`tabla-${config.id}`} className="lecturas__celda">
      <Panel
        icono={config.icono}
        titulo={config.titulo}
        subtitulo={resumen(t) || config.tablaSQL}
        cargando={t.q.isPending}
        error={t.q.isError && !t.q.data}
        vacio={!t.q.isPending && t.total === 0}
        alReintentar={() => t.q.refetch()}
      >
        <CuerpoTabla config={config} t={t} />
      </Panel>
    </div>
  );
}

/** Una de las dos tablas del panel de luz, con su título y sus propios estados. */
function BloqueTabla<K extends TablaLectura>({ config, t }: { config: ConfigTabla<K>; t: TablaPaginada<K> }) {
  return (
    <section className="lecturas__bloque" aria-label={config.titulo}>
      <h4 className="lecturas__bloque-titulo">
        <span aria-hidden="true">{config.icono}</span> {config.titulo}
      </h4>
      <p className="panel__subtitulo">{resumen(t) || "\u00a0"}</p>
      {t.q.isError && !t.q.data ? (
        <div className="panel__estado panel__estado--error" role="alert">
          <p>No pudimos leer esta tabla.</p>
          <button type="button" className="panel__boton" onClick={() => t.q.refetch()}>
            Reintentar
          </button>
        </div>
      ) : t.q.isPending ? (
        <div className="panel__esqueleto" aria-label="Cargando" />
      ) : t.total === 0 ? (
        <div className="panel__estado">
          <p>Todavía no hay filas.</p>
        </div>
      ) : (
        <CuerpoTabla config={config} t={t} />
      )}
    </section>
  );
}

/** Luz ambiental: lo que mide el LDR y cómo respondió la tira LED, lado a lado. */
function PanelLuz() {
  const luz = useTablaPaginada("luz");
  const led = useTablaPaginada("led");
  return (
    <div id="tabla-luz" className="lecturas__celda lecturas__celda--completa">
      <Panel icono="💡" titulo="Luz ambiental y tira LED" subtitulo="El LDR mide cuánta luz hay y la tira LED se enciende según esa lectura">
        <div className="lecturas__doble">
          <BloqueTabla config={LUZ} t={luz} />
          <BloqueTabla config={LED} t={led} />
        </div>
      </Panel>
    </div>
  );
}

/** "En vivo · próxima actualización en 12 s", con la hora del refresco más reciente de las 5 tablas. */
function EstadoEnVivo() {
  const qc = useQueryClient();
  const actualizando = useIsFetching({ queryKey: ["lecturas"] }) > 0;
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setAhora(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  if (!HAY_API)
    return (
      <p className="linea-estado linea-estado--muestra" role="status">
        Datos de muestra · conecta la API para ver las tablas de Aiven en vivo
      </p>
    );

  const consultas = qc.getQueryCache().findAll({ queryKey: ["lecturas"] });
  const conError = consultas.some((c) => c.state.status === "error");
  const ultima = Math.max(0, ...consultas.map((c) => c.state.dataUpdatedAt));
  const faltan = ultima ? Math.max(0, Math.ceil((ultima + REFRESCO_LECTURAS_MS - ahora) / 1000)) : null;
  return (
    <p className={`linea-estado ${conError ? "linea-estado--error" : ""}`}>
      <span className="linea-estado__punto" aria-hidden="true" />
      <span role="status">{conError ? "Sin conexión con la base · mostrando lo último que llegó" : "En vivo desde MySQL en Aiven"}</span>
      <span className="linea-estado__nota">
        {" "}
        · se actualiza cada {REFRESCO_LECTURAS_MS / 1000} s
        {actualizando ? " · actualizando…" : faltan != null ? ` · próxima en ${faltan} s` : ""}
      </span>
    </p>
  );
}

export function PaginaLecturas() {
  return (
    <div className="tablero lecturas">
      <header className="tablero__cabeza">
        <div>
          <a href={import.meta.env.BASE_URL} className="lecturas__marca" aria-label="EcoMonitor, ir al inicio">
            <img src={import.meta.env.BASE_URL + "marca/logo.png"} alt="" className="tablero__logo" width={180} height={56} />
          </a>
          <p className="tarjeta__kicker">Los datos del parque</p>
          <h1 className="tablero__titulo">Tablas de lecturas</h1>
          <p className="lecturas__intro">Lo que guardan los 5 sensores en la base (y cómo respondió la tira LED), de la fila más nueva a la más vieja.</p>
          <EstadoEnVivo />
        </div>
        <a className="panel__boton lecturas__volver" href={import.meta.env.BASE_URL + "#datos"}>
          ← Volver al dashboard
        </a>
      </header>
      <nav className="lecturas__indice" aria-label="Ir a una tabla">
        {INDICE.map((t) => (
          <a key={t.id} href={`#tabla-${t.id}`} className="panel__boton">
            <span aria-hidden="true">{t.icono}</span> {t.titulo}
          </a>
        ))}
      </nav>
      <div className="lecturas__rejilla">
        <PanelLectura config={HUMEDAD} />
        <PanelLectura config={AIRE} />
        <PanelLuz />
        <PanelLectura config={FLAMA} />
        <PanelLectura config={INFRARROJO} />
      </div>
    </div>
  );
}
