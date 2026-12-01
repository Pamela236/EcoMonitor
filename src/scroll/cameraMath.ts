/**
 * Funciones puras para convertir el scroll en el parámetro de la cámara.
 * Dentro de cada sección la cámara se queda quieta mientras se lee la tarjeta
 * y vuela a la siguiente toma al final de la sección.
 */

export const RETENCION = 0.5; // fracción de la sección en la que la cámara no se mueve

export function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** seccion: posición continua en secciones (p. ej. 1.3). Devuelve la posición de la cámara en secciones. */
export function camaraDesdeSeccion(seccion: number, total: number, retencion: number | readonly number[] = RETENCION): number {
  const max = total - 1;
  const s = Math.min(max, Math.max(0, seccion));
  const i = Math.floor(s);
  if (i >= max) return max;
  const r = typeof retencion === "number" ? retencion : (retencion[i] ?? RETENCION);
  return i + smoothstep(r, 1, s - i);
}

/** Convierte la posición de la cámara (en secciones) al parámetro u de una curva Catmull-Rom con un punto por sección. */
export function uDeCurva(camara: number, total: number): number {
  return total <= 1 ? 0 : Math.min(1, Math.max(0, camara / (total - 1)));
}

/** Para movimiento reducido: la toma de la sección activa, sin vuelos intermedios. */
export function camaraReducida(seccion: number, total: number): number {
  return Math.min(total - 1, Math.max(0, Math.round(seccion)));
}

/**
 * Convierte la posición de la cámara (en secciones) al parámetro u de una curva Catmull-Rom
 * cuyos puntos tienen tiempos no uniformes (p. ej. [0, 1, 2, 2.6, 3]).
 */
export function uDeTiempos(camara: number, tiempos: readonly number[]): number {
  const n = tiempos.length;
  if (n <= 1) return 0;
  if (camara <= tiempos[0]) return 0;
  if (camara >= tiempos[n - 1]) return 1;
  let k = 0;
  while (k < n - 2 && camara > tiempos[k + 1]) k++;
  const f = (camara - tiempos[k]) / (tiempos[k + 1] - tiempos[k]);
  return (k + f) / (n - 1);
}
