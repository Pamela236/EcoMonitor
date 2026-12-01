import * as THREE from "three";

/** Pantalla LCD 16×2 azul con texto blanco, dibujada en un canvas. */
export function crearLCD() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const textura = new THREE.CanvasTexture(c);
  textura.colorSpace = THREE.SRGBColorSpace;
  let ultimo = "";

  function escribir(l1: string, l2: string) {
    const clave = l1 + "|" + l2;
    if (clave === ultimo) return;
    ultimo = clave;
    ctx.fillStyle = "#1b3fd6";
    ctx.fillRect(0, 0, c.width, c.height);
    // Celdas de los 16×2 caracteres
    const cw = c.width / 16;
    const ch = c.height / 2;
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    for (let fila = 0; fila < 2; fila++)
      for (let col = 0; col < 16; col++) ctx.fillRect(col * cw + 2, fila * ch + 6, cw - 4, ch - 12);
    ctx.fillStyle = "#f4f7ff";
    ctx.font = "bold 44px 'Courier New', monospace";
    ctx.textBaseline = "middle";
    [l1, l2].forEach((linea, fila) => {
      linea
        .padEnd(16)
        .slice(0, 16)
        .split("")
        .forEach((car, col) => ctx.fillText(car, col * cw + cw * 0.18, fila * ch + ch / 2 + 2));
    });
    textura.needsUpdate = true;
  }

  escribir("Calidad:Moderada", "AQI: 70");
  return { textura, escribir };
}
