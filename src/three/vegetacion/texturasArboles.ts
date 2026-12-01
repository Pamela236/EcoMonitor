import * as THREE from "three";
import { azar } from "../util";

/*
 * Texturas en canvas para los árboles con flores. Se dibujan en tonos claros casi neutros
 * para que el color por instancia (instanceColor) las tiña: así una sola textura sirve
 * para hojas verdes, rojizas o amarillas.
 */

function lienzo(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, g: c.getContext("2d")! };
}

function textura(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  return t;
}

/** Hoja ovalada con nervadura, centrada en (x, y) apuntando en el ángulo a. */
function hoja(g: CanvasRenderingContext2D, x: number, y: number, largo: number, ancho: number, a: number, luz: number) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  const grad = g.createLinearGradient(0, -ancho, 0, ancho);
  grad.addColorStop(0, `hsl(90, 25%, ${72 + luz}%)`);
  grad.addColorStop(1, `hsl(90, 20%, ${55 + luz}%)`);
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(largo * 0.45, -ancho, largo, 0);
  g.quadraticCurveTo(largo * 0.45, ancho, 0, 0);
  g.fill();
  g.strokeStyle = `hsla(90, 20%, ${45 + luz}%, 0.7)`;
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(largo * 0.92, 0);
  g.stroke();
  g.restore();
}

/** Ramillete de hojas (vista de una ramita con 14 a 18 hojas). Neutro: se tiñe por instancia. */
export function texturaRamilleteHojas(semilla = 71): THREE.CanvasTexture {
  const { c, g } = lienzo(256, 256);
  const r = azar(semilla);
  g.strokeStyle = "#7a6a55";
  g.lineCap = "round";
  for (let i = 0; i < 17; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * Math.PI * 1.7;
    const d = 30 + r() * 70;
    const bx = 128 + Math.cos(a) * d * 0.45;
    const by = 150 + Math.sin(a) * d * 0.45;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(128, 200);
    g.quadraticCurveTo(128, 160, bx, by);
    g.stroke();
    hoja(g, bx, by, 34 + r() * 22, 11 + r() * 5, a + (r() - 0.5) * 0.5, (r() - 0.5) * 16);
  }
  return textura(c);
}

/** Racimo de flores de cerezo: florecitas de 5 pétalos casi blancas (se tiñen de rosa por instancia). */
export function texturaFloresCerezo(semilla = 73): THREE.CanvasTexture {
  const { c, g } = lienzo(256, 256);
  const r = azar(semilla);
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 92;
    const x = 128 + Math.cos(a) * d;
    const y = 128 + Math.sin(a) * d * 0.85;
    const R = 13 + r() * 9;
    const luz = 80 + r() * 15;
    for (let p = 0; p < 5; p++) {
      const ap = (p / 5) * Math.PI * 2 + r();
      g.fillStyle = `hsl(0, 0%, ${luz}%)`;
      g.beginPath();
      g.ellipse(x + Math.cos(ap) * R * 0.55, y + Math.sin(ap) * R * 0.55, R * 0.55, R * 0.42, ap, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "rgba(120, 60, 70, 0.55)";
    g.beginPath();
    g.arc(x, y, R * 0.22, 0, Math.PI * 2);
    g.fill();
  }
  return textura(c);
}

/**
 * Racimo colgante (lluvia de oro, glicina) o panícula (crespón): eje central con florecitas que se
 * hacen más chicas hacia la punta. La punta queda abajo en la textura.
 */
export function texturaRacimo(semilla = 79, densidad = 70): THREE.CanvasTexture {
  const { c, g } = lienzo(128, 512);
  const r = azar(semilla);
  g.strokeStyle = "#8a8a70";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(64, 0);
  g.lineTo(64, 490);
  g.stroke();
  for (let i = 0; i < densidad; i++) {
    const t = i / densidad;
    const y = 12 + t * 480 + (r() - 0.5) * 8;
    const ancho = (1 - t) * 46 + 8;
    const x = 64 + (r() - 0.5) * 2 * ancho;
    const R = (1 - t) * 11 + 5;
    g.fillStyle = `hsl(0, 0%, ${78 + r() * 20}%)`;
    g.beginPath();
    g.ellipse(x, y, R, R * 0.8, r() * 3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(0,0,0,0.12)";
    g.beginPath();
    g.ellipse(x + R * 0.25, y + R * 0.3, R * 0.5, R * 0.35, 0, 0, Math.PI * 2);
    g.fill();
  }
  return textura(c);
}

/** Corteza: veteado vertical para las ramas (se repite a lo largo). */
export function texturaCorteza(base: string, veta: string, semilla = 83): THREE.CanvasTexture {
  const { c, g } = lienzo(64, 256);
  const r = azar(semilla);
  g.fillStyle = base;
  g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = veta;
    g.globalAlpha = 0.25 + r() * 0.4;
    g.lineWidth = 1 + r() * 2;
    const x = r() * 64;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + (r() - 0.5) * 10, 80, x + (r() - 0.5) * 10, 170, x + (r() - 0.5) * 6, 256);
    g.stroke();
  }
  g.globalAlpha = 1;
  const t = textura(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
