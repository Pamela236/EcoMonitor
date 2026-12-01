import * as THREE from "three";

/**
 * Textura procedural de MDF oscuro con una veta muy sutil.
 * El MDF real casi no tiene veta; el corte láser deja los cantos más oscuros (eso lo da la geometría).
 */
export function crearTexturaMDF(tam = 512): { mapa: THREE.CanvasTexture } {
  const c = document.createElement("canvas");
  c.width = c.height = tam;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#3a2519";
  ctx.fillRect(0, 0, tam, tam);

  // Fibras: líneas horizontales muy finas con ruido
  let semilla = 7;
  const azar = () => {
    semilla = (semilla * 16807) % 2147483647;
    return semilla / 2147483647;
  };
  for (let i = 0; i < 1400; i++) {
    const y = azar() * tam;
    const largo = 20 + azar() * 160;
    const x = azar() * tam;
    const claro = azar() > 0.5;
    ctx.strokeStyle = claro ? `rgba(120,80,55,${0.05 + azar() * 0.08})` : `rgba(15,8,5,${0.08 + azar() * 0.12})`;
    ctx.lineWidth = 0.5 + azar() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + largo * 0.3, y + (azar() - 0.5) * 3, x + largo * 0.7, y + (azar() - 0.5) * 3, x + largo, y);
    ctx.stroke();
  }
  // Moteado fino
  const img = ctx.getImageData(0, 0, tam, tam);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (azar() - 0.5) * 14;
    img.data[i] += n;
    img.data[i + 1] += n * 0.8;
    img.data[i + 2] += n * 0.6;
  }
  ctx.putImageData(img, 0, 0);

  const mapa = new THREE.CanvasTexture(c);
  mapa.colorSpace = THREE.SRGBColorSpace;
  mapa.wrapS = mapa.wrapT = THREE.RepeatWrapping;
  mapa.anisotropy = 8;

  return { mapa };
}
