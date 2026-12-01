/**
 * Funciones puras para preparar los datos del dashboard. No dependen de React ni de la red,
 * así que se prueban fácil (transform.test.ts).
 */
import type { Alarmas, Estado, FilasLectura, Kpis, Lecturas, PuntoBebedero, PuntoHoraAire, PuntoHoraHumedad, PuntoOscurece, TablaLectura } from "./api";
import { MUESTRA } from "./muestra";

export const ADC_MAX = 1023;

/** Lectura cruda del sensor de humedad (ADC, más alto = más seco) → % de humedad, como en Looker. */
export function humedadPct(adc: number): number {
  return Math.round(((ADC_MAX - adc) / ADC_MAX) * 1000) / 10;
}

export type CategoriaAQI = { nombre: "Buena" | "Moderada" | "Mala"; color: string };
export function categoriaAQI(aqi: number): CategoriaAQI {
  if (aqi <= 50) return { nombre: "Buena", color: "#8fd14f" };
  if (aqi <= 100) return { nombre: "Moderada", color: "#f2c14e" };
  return { nombre: "Mala", color: "#e0574f" };
}

/** 72 000 → "20:00" */
export function horaDelDia(segundos: number): string {
  const s = ((Math.round(segundos) % 86400) + 86400) % 86400;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
/** "2026-11-21" → "21 nov" */
export function etiquetaDia(iso: string): string {
  const [, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!m || !d) return iso;
  return `${d} ${MESES[m - 1]}`;
}

/** "2026-11-23 11:28:14" → "23 nov, 11:28" */
export function etiquetaFechaHora(iso: string): string {
  return `${etiquetaDia(iso)}, ${iso.slice(11, 16)}`;
}

/** Texto relativo para "última lectura": "hace 3 min", "hace 2 h", "hace 4 días". */
export function haceCuanto(iso: string | null | undefined, ahora: Date = new Date()): string {
  if (!iso) return "sin lecturas";
  const t = new Date(iso.replace(" ", "T"));
  const seg = Math.max(0, (ahora.getTime() - t.getTime()) / 1000);
  if (Number.isNaN(seg)) return "sin lecturas";
  if (seg < 60) return "hace unos segundos";
  if (seg < 3600) return `hace ${Math.floor(seg / 60)} min`;
  if (seg < 86400) return `hace ${Math.floor(seg / 3600)} h`;
  const d = Math.floor(seg / 86400);
  return `hace ${d} ${d === 1 ? "día" : "días"}`;
}

// ---------------------------------------------------------------- periodo y URL

export type Preset = "todo" | "hoy" | "7d" | "30d" | "personalizado";
export interface Periodo {
  preset: Preset;
  desde?: string; // AAAA-MM-DD
  hasta?: string;
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const esFecha = (v: string | null): v is string => !!v && FECHA.test(v) && !Number.isNaN(Date.parse(v));

export function aISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Lee el periodo de la URL (?periodo=7d o ?desde=…&hasta=…). Valores raros → "todo". */
export function periodoDesdeURL(search: string): Periodo {
  const p = new URLSearchParams(search);
  const preset = p.get("periodo");
  const desde = p.get("desde");
  const hasta = p.get("hasta");
  if (esFecha(desde) || esFecha(hasta)) {
    const a = esFecha(desde) ? desde : undefined;
    const b = esFecha(hasta) ? hasta : undefined;
    if (a && b && a > b) return { preset: "personalizado", desde: b, hasta: a };
    return { preset: "personalizado", desde: a, hasta: b };
  }
  if (preset === "hoy" || preset === "7d" || preset === "30d") return { preset };
  return { preset: "todo" };
}

/** Escribe el periodo en la URL conservando los demás parámetros. */
export function periodoAURL(search: string, periodo: Periodo): string {
  const p = new URLSearchParams(search);
  p.delete("periodo");
  p.delete("desde");
  p.delete("hasta");
  if (periodo.preset === "personalizado") {
    if (periodo.desde) p.set("desde", periodo.desde);
    if (periodo.hasta) p.set("hasta", periodo.hasta);
  } else if (periodo.preset !== "todo") {
    p.set("periodo", periodo.preset);
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}

/**
 * Convierte el periodo en fechas concretas para la API. Los presets cuentan hacia atrás desde
 * el último día con lecturas (no desde hoy), para que "Últimos 7 días" nunca salga vacío.
 */
export function rangoDePeriodo(periodo: Periodo, ultimoDia?: string | null): { desde?: string; hasta?: string } {
  if (periodo.preset === "todo") return {};
  if (periodo.preset === "personalizado") return { desde: periodo.desde, hasta: periodo.hasta };
  const fin = ultimoDia && esFecha(ultimoDia) ? new Date(`${ultimoDia}T12:00:00`) : new Date();
  const dias = periodo.preset === "hoy" ? 0 : periodo.preset === "7d" ? 6 : 29;
  const ini = new Date(fin);
  ini.setDate(ini.getDate() - dias);
  return { desde: aISO(ini), hasta: aISO(fin) };
}

// ---------------------------------------------------------------- datos de muestra con la forma de la API

/** Los datos de muestra del brief, ya con la misma forma que devuelve la API. */
export function muestraKpis(): Kpis {
  const k = MUESTRA.kpi;
  return {
    humedad_pct: humedadPct(k.humedad),
    alertas: k.alertas,
    aqi: Math.round(k.aqi * 10) / 10,
    vasos: k.vasos,
    luz_adc: Math.round(k.luz * 10) / 10,
    luz_max: ADC_MAX,
    ultima_lectura: "2026-11-25 12:00:00",
  };
}
export const muestraAire = (): PuntoHoraAire[] => MUESTRA.aqi_hora.map(([hora, aqi]) => ({ hora, aqi }));
export const muestraHumedad = (): PuntoHoraHumedad[] => MUESTRA.humedad_hora.map(([hora, adc]) => ({ hora, humedad_pct: humedadPct(adc) }));
export function muestraBebedero(): PuntoBebedero[] {
  let acumulado = 0;
  return MUESTRA.vasos_dia.map(([dia, vasos]) => ({ dia, vasos, acumulado: (acumulado += vasos) }));
}
export const muestraOscurece = (): PuntoOscurece[] => MUESTRA.oscurece.map(([dia, h]) => ({ dia, segundos: Math.round(h * 3600) }));
export function muestraAlarmas(pagina: number, limite: number): Alarmas {
  const filas = MUESTRA.alarmas.map(([id_node_mcu, fecha_hora], i) => ({ id: i + 1, id_node_mcu, zona: "Hojas secas", fecha_hora, encendido: 1 }));
  return { total: filas.length, pagina, limite, filas: filas.slice((pagina - 1) * limite, pagina * limite) };
}
export function muestraEstado(): Estado {
  const k = muestraKpis();
  return {
    riego: { humedad_pct: k.humedad_pct, lectura: k.ultima_lectura, bomba_encendida: false },
    luz: { valor_adc: k.luz_adc, lectura: k.ultima_lectura, brillo_pct: 0 },
    aire: { aqi: k.aqi, calidad: categoriaAQI(k.aqi ?? 0).nombre, lectura: k.ultima_lectura },
    fuego: { flama: false, lectura: k.ultima_lectura, buzzer_encendido: false },
    bebedero: { vaso: false, lectura: k.ultima_lectura, angulo_servo: 0 },
    nodos: [],
  };
}

const ZONA_DE: Record<TablaLectura, [number, string]> = {
  humedad: [3, "Llano de pasto"],
  aire: [5, "Letrero"],
  luz: [2, "Iluminación"],
  led: [2, "Iluminación"],
  flama: [4, "Hojas secas"],
  infrarrojo: [1, "Camino principal"],
};

/** Filas de muestra para la página de tablas: 30 lecturas por tabla, una cada 5 min hacia atrás. */
export function muestraLecturas<K extends TablaLectura>(tabla: K, pagina: number, limite: number): Lecturas<K> {
  const [id_node_mcu, zona] = ZONA_DE[tabla];
  const fin = Date.UTC(2026, 10, 25, 12, 0, 0);
  const total = 30;
  const todas = Array.from({ length: total }, (_, i) => {
    const id = total - i;
    const fecha_hora = new Date(fin - i * 5 * 60_000).toISOString().slice(0, 19).replace("T", " ");
    const ola = Math.sin(id * 0.7);
    const base = { id, id_node_mcu, zona, fecha_hora };
    const porTabla: { [T in TablaLectura]: FilasLectura[T] } = {
      humedad: { ...base, valor_adc: Math.round(760 + ola * 80), humedad_pct: humedadPct(Math.round(760 + ola * 80)) },
      aire: { ...base, valor_sensor: Math.round(78 + ola * 30), calidad: categoriaAQI(Math.round(78 + ola * 30)).nombre },
      luz: { ...base, valor_adc: Math.round(36 + ola * 20) },
      led: { ...base, id_lectura_luz: id, brillo_pct: 60 + (id % 5) * 10, color: ["Blanco", "0,8,255", "Naranja y Morado"][id % 3], modo: ["Normal", "Solido", "Halloween"][id % 3] },
      flama: { ...base, flama_detectada: id % 11 === 0 },
      infrarrojo: { ...base, objeto_detectado: id % 3 === 0 },
    };
    return porTabla[tabla] as FilasLectura[K];
  });
  return { total, ultima_lectura: todas[0].fecha_hora, pagina, limite, filas: todas.slice((pagina - 1) * limite, pagina * limite) };
}

/** Cuántos vasos equivalen a botellas de plástico ahorradas (1 vaso = 1 botella, como en el dashboard). */
export const botellasAhorradas = (serie: PuntoBebedero[]) => (serie.length ? serie[serie.length - 1].acumulado : 0);

/** La hora (del día) con el peor promedio de AQI, para el texto de ayuda de la gráfica. */
export function peorHora<T extends { hora: number }>(serie: T[], valor: (p: T) => number | null): T | undefined {
  return serie.reduce<T | undefined>((max, p) => {
    const v = valor(p);
    if (v == null) return max;
    return !max || v > (valor(max) ?? -Infinity) ? p : max;
  }, undefined);
}
