import * as THREE from "three";

export interface OpcionesMuro {
  largo: number; // a lo largo del muro (cm)
  alto: number;
  grosor: number;
  dedos: number; // número de segmentos verticales en cada orilla
  /** true: el segmento 0 sobresale (muros frente/atrás). false: complementario (muros laterales). */
  empiezaFuera: boolean;
  agujeros?: THREE.Path[];
}

/**
 * Muro de MDF con uniones de caja (finger joints) en las dos orillas verticales.
 * El origen queda en la base del muro y centrado en x, así que escalar en y lo "extruye" desde el suelo.
 */
export function geometriaMuro({ largo, alto, grosor, dedos, empiezaFuera, agujeros = [] }: OpcionesMuro): THREE.ExtrudeGeometry {
  const h = largo / 2;
  const seg = alto / dedos;
  const s = new THREE.Shape();
  const fuera = (i: number) => (i % 2 === 0) === empiezaFuera;

  // Orilla izquierda, de abajo hacia arriba
  s.moveTo(fuera(0) ? -h : -h + grosor, 0);
  for (let i = 0; i < dedos; i++) {
    const x = fuera(i) ? -h : -h + grosor;
    s.lineTo(x, i * seg);
    s.lineTo(x, (i + 1) * seg);
  }
  // Orilla derecha, de arriba hacia abajo
  for (let i = dedos - 1; i >= 0; i--) {
    const x = fuera(i) ? h : h - grosor;
    s.lineTo(x, (i + 1) * seg);
    s.lineTo(x, i * seg);
  }
  s.closePath();
  s.holes.push(...agujeros);

  const g = new THREE.ExtrudeGeometry(s, { depth: grosor, bevelEnabled: false, curveSegments: 16 });
  g.translate(0, 0, -grosor / 2); // centrado en su grosor
  return g;
}

/** Ranuras verticales de la rejilla de ventilación. */
export function ranurasRejilla(cx: number, cy: number, n: number, ancho: number, alto: number, sep: number): THREE.Path[] {
  const total = (n - 1) * sep;
  return Array.from({ length: n }, (_, i) => {
    const x = cx - total / 2 + i * sep;
    const p = new THREE.Path();
    const r = ancho / 2;
    // Ranura con extremos redondeados (como sale del láser)
    p.moveTo(x - r, cy - alto / 2 + r);
    p.lineTo(x - r, cy + alto / 2 - r);
    p.absarc(x, cy + alto / 2 - r, r, Math.PI, 0, true);
    p.lineTo(x + r, cy - alto / 2 + r);
    p.absarc(x, cy - alto / 2 + r, r, 0, Math.PI, true);
    return p;
  });
}

export function orificio(cx: number, cy: number, radio: number): THREE.Path {
  const p = new THREE.Path();
  p.absarc(cx, cy, radio, 0, Math.PI * 2, true);
  return p;
}
