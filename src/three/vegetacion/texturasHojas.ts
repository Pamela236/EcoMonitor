import * as THREE from "three";
import { azar } from "../util";

/** Fronda de ciprés artificial (verde lima) dibujada en un canvas con fondo transparente. */
export function texturaFronda(colores = ["#a6d64a", "#8fc23d", "#b8e05e", "#7fae34"], semilla = 3): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const r = azar(semilla);
  ctx.lineCap = "round";
  // tallo central
  ctx.strokeStyle = "#5d7a2a";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(W / 2, H);
  ctx.quadraticCurveTo(W / 2 + 10, H / 2, W / 2, 10);
  ctx.stroke();
  // ramitas con hojitas escamosas
  for (let i = 0; i < 26; i++) {
    const y = H - 20 - i * ((H - 40) / 26);
    const lado = i % 2 === 0 ? 1 : -1;
    const largo = (W / 2 - 10) * (0.45 + 0.55 * Math.sin((i / 26) * Math.PI)) * (0.8 + r() * 0.3);
    for (let k = 0; k < 10; k++) {
      const t = k / 10;
      const x = W / 2 + lado * t * largo;
      const yy = y - t * 30;
      ctx.fillStyle = colores[Math.floor(r() * colores.length)];
      ctx.beginPath();
      ctx.ellipse(x, yy, 10 * (1 - t * 0.5), 5 * (1 - t * 0.4), lado * -0.6, 0, Math.PI * 2);
      ctx.fill();
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(x + 3, yy + s * 7, 6 * (1 - t * 0.5), 3, s * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Espiga de flores tipo lavanda (rosa o morada). */
export function texturaEspiga(color: string, semilla = 9): THREE.CanvasTexture {
  const W = 64;
  const H = 256;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const r = azar(semilla);
  ctx.strokeStyle = "#5d6b3a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W / 2, H);
  ctx.lineTo(W / 2, 8);
  ctx.stroke();
  const base = new THREE.Color(color);
  for (let i = 0; i < 90; i++) {
    const t = r();
    const y = 10 + t * (H * 0.75);
    const ancho = (W / 2 - 6) * (0.35 + t * 0.65);
    const x = W / 2 + (r() * 2 - 1) * ancho;
    const k = 0.75 + r() * 0.45;
    ctx.fillStyle = `rgb(${(base.r * 255 * k) | 0},${(base.g * 255 * k) | 0},${(base.b * 255 * k) | 0})`;
    ctx.beginPath();
    ctx.arc(x, y, 3 + r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Fronda ramificada (versión anterior de la maqueta): rama con sub-ramas y hojitas en las puntas. */
export function texturaFrondaRamificada(col1: string, col2: string, semilla = 31): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d")!;
  const r = azar(semilla);
  g.translate(64, 250);
  g.lineCap = "round";
  const rama = (largo: number, ang: number, w: number, nivel: number) => {
    g.save();
    g.rotate(ang);
    g.strokeStyle = nivel ? col2 : "#4f6b2f";
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -largo);
    g.stroke();
    if (nivel < 2) {
      for (let t = 0.15; t < 1; t += nivel ? 0.16 : 0.09) {
        g.save();
        g.translate(0, -largo * t);
        const s = (1 - t) * 0.55 + 0.15;
        rama(largo * s * (nivel ? 0.5 : 0.62), 0.75, w * 0.6, nivel + 1);
        rama(largo * s * (nivel ? 0.5 : 0.62), -0.75, w * 0.6, nivel + 1);
        g.restore();
      }
    } else {
      for (let t = 0; t < 1; t += 0.22) {
        g.fillStyle = r() < 0.5 ? col1 : col2;
        g.beginPath();
        g.ellipse(0, -largo * t, 3.2, 5.5, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  };
  rama(230, 0, 3, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Ramillete de hojitas de boj (para los arbustos). */
export function texturaBoj(semilla = 41): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = azar(semilla);
  const tonos = ["#8cc63f", "#a6d64a", "#79b535", "#b8de5c"];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (r() - 0.5) * 0.4;
    const rad = 28 + r() * 24;
    const x = 64 + Math.cos(a) * rad;
    const y = 64 + Math.sin(a) * rad;
    g.strokeStyle = "#3f6b25";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(64, 64);
    g.lineTo(x, y);
    g.stroke();
    g.fillStyle = tonos[Math.floor(r() * tonos.length)];
    g.beginPath();
    g.ellipse(x, y, 11, 7, a, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(255,255,255,.18)";
    g.beginPath();
    g.ellipse(x - 2, y - 2, 5, 2.5, a, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Tira LED negra con contactos naranjas (textura). */
export function texturaTiraLED(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 32;
  const g = c.getContext("2d")!;
  g.fillStyle = "#101012";
  g.fillRect(0, 0, 1024, 32);
  for (let x = 0; x < 1024; x += 18.3) {
    g.fillStyle = "#c87b3c";
    g.fillRect(x + 1, 4, 3, 6);
    g.fillRect(x + 1, 22, 3, 6);
    g.fillStyle = "#5c5c60";
    g.fillRect(x + 12, 13, 4, 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
