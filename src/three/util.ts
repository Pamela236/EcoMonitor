import * as THREE from "three";
import { CAJA, CAMINO, GRAVA_FRENTE } from "../config/maqueta";

/** Generador pseudoaleatorio con semilla (mulberry32) para que la escena sea siempre igual. */
export function azar(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Rebote al crecer (como GSAP "back.out"). */
export function backOut(t: number, s = 1.9): number {
  const x = clamp01(t) - 1;
  return 1 + (s + 1) * x * x * x + s * x * x;
}

/** Crecimiento escalonado: devuelve la escala de un elemento con retraso r (0..1) dentro de una animación global p. */
export function crecer(p: number, r: number, duracion = 0.35): number {
  return backOut((p - r * (1 - duracion)) / duracion);
}

const interiorX = CAJA.ancho / 2 - CAJA.grosor;
const interiorZ = CAJA.fondo / 2 - CAJA.grosor;

/** Franjas de grava del borde trasero derecho (aprox., según las fotos). */
export const GRAVA_TRASERA = [{ x0: 6, x1: interiorX, z0: -interiorZ, z1: -20.6 }];

/** Zonas de pasto seco (x, z, radio) compartidas por el shader del suelo y el pasto instanciado. */
export const PARCHES_SECOS: [number, number, number][] = [
  [-20, 14, 7],
  [-24, -16, 6],
  [8, 12, 5],
  [22, -12, 6],
  [-6, -18, 5],
  [26, 18, 4],
];

/** 1 si (x, z) está sobre grava. Debe coincidir con mascaraGrava() del shader del suelo. */
export function esGrava(x: number, z: number): boolean {
  if (z > CAMINO.zAtras && z < CAMINO.zFrente) return true;
  if (z > GRAVA_FRENTE.zAtras) return true;
  return GRAVA_TRASERA.some((g) => x > g.x0 && x < g.x1 && z > g.z0 && z < g.z1);
}

export function sequedad(x: number, z: number): number {
  let s = 0;
  for (const [px, pz, r] of PARCHES_SECOS) {
    const d = Math.hypot(x - px, z - pz) / r;
    s = Math.max(s, Math.exp(-d * d * 1.6));
  }
  return s;
}

export const INTERIOR = { x: interiorX, z: interiorZ };

export function cargarTextura(url: string, repetir = true): THREE.Texture {
  const t = new THREE.TextureLoader().load(url);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/**
 * Oscuridad de la escena: 1 en el modo noche y 0.85 mientras se lee el sistema de iluminación,
 * para que las tiras LED se vean encenderse "al anochecer".
 */
export function oscuridad(noche: number, progresoLuz: number): number {
  const s = (a: number, b: number, x: number) => {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const luz = s(0.04, 0.22, progresoLuz) * (1 - s(0.86, 1, progresoLuz));
  return Math.max(s(0, 1, noche), 0.85 * luz);
}
