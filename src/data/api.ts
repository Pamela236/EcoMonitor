/**
 * Cliente de la API de solo lectura (backend/app.py).
 * Si no hay VITE_API_URL, la página funciona con los datos de muestra y lo dice en pantalla.
 */

export const API_URL: string | undefined = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "") || undefined;
export const HAY_API = !!API_URL;

export interface Kpis {
  humedad_pct: number | null;
  alertas: number;
  aqi: number | null;
  vasos: number;
  luz_adc: number | null;
  luz_max: number;
  ultima_lectura: string | null;
}
export interface PuntoHoraAire {
  hora: number;
  aqi: number | null;
}
export interface PuntoHoraHumedad {
  hora: number;
  humedad_pct: number | null;
}
export interface PuntoBebedero {
  dia: string;
  vasos: number;
  acumulado: number;
}
export interface PuntoOscurece {
  dia: string;
  segundos: number;
}
export interface FilaAlarma {
  id: number;
  id_node_mcu: number;
  zona: string;
  fecha_hora: string;
  encendido: number;
}
export interface Alarmas {
  total: number;
  pagina: number;
  limite: number;
  filas: FilaAlarma[];
}
export interface Nodo {
  id: number;
  nombre: string;
  ip: string;
  estado: string;
  zona: string;
}
export interface Estado {
  riego: { humedad_pct: number | null; lectura: string | null; bomba_encendida: boolean | null };
  luz: { valor_adc: number | null; lectura: string | null; brillo_pct: number | null };
  aire: { aqi: number | null; calidad: string | null; lectura: string | null };
  fuego: { flama: boolean | null; lectura: string | null; buzzer_encendido: boolean | null };
  bebedero: { vaso: boolean | null; lectura: string | null; angulo_servo: number | null };
  nodos: Nodo[];
}
export interface Rango {
  desde: string | null;
  hasta: string | null;
}

export class ErrorAPI extends Error {
  constructor(
    message: string,
    public estado?: number,
  ) {
    super(message);
  }
}

/** GET a la API con tiempo límite. Los parámetros vacíos no se mandan. */
export async function obtener<T>(ruta: string, params: Record<string, string | number | undefined> = {}, signal?: AbortSignal): Promise<T> {
  if (!API_URL) throw new ErrorAPI("No hay API configurada");
  const url = new URL(`${API_URL}${ruta}`);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  const tiempo = AbortSignal.timeout(30000);
  const r = await fetch(url, { signal: signal ? AbortSignal.any([signal, tiempo]) : tiempo, headers: { Accept: "application/json" } });
  if (!r.ok) {
    let msg = `Error ${r.status}`;
    try {
      msg = ((await r.json()) as { error?: string }).error ?? msg;
    } catch {
      /* respuesta sin JSON */
    }
    throw new ErrorAPI(msg, r.status);
  }
  return (await r.json()) as T;
}

/** Las tablas que muestra la página de tablas (/lecturas/): las 5 de lectura y la de la tira LED. */
export type TablaLectura = "humedad" | "aire" | "luz" | "led" | "flama" | "infrarrojo";
interface FilaBase {
  id: number;
  id_node_mcu: number;
  zona: string | null;
  fecha_hora: string;
}
export interface FilasLectura {
  humedad: FilaBase & { valor_adc: number | null; humedad_pct: number | null };
  aire: FilaBase & { valor_sensor: number | null; calidad: string | null };
  luz: FilaBase & { valor_adc: number | null };
  led: FilaBase & { id_lectura_luz: number | null; brillo_pct: number | null; color: string | null; modo: string | null };
  flama: FilaBase & { flama_detectada: boolean | null };
  infrarrojo: FilaBase & { objeto_detectado: boolean | null };
}
export interface Lecturas<K extends TablaLectura> {
  total: number;
  ultima_lectura: string | null;
  pagina: number;
  limite: number;
  filas: FilasLectura[K][];
}
