import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, Line } from "@react-three/drei";
import * as THREE from "three";
import { CAJA, CAMINO, COLORES, OBJETOS, SISTEMAS } from "../config/maqueta";
import { scrollState } from "../scroll/scrollState";
import { smoothstep } from "../scroll/cameraMath";

type P3 = [number, number, number];
const Y = 0.05; // el plano vive en el piso; los muros se "extruyen" desde estas líneas
const { ancho, fondo, grosor } = CAJA;

function rect(cx: number, cz: number, w: number, d: number): P3[] {
  return [
    [cx - w / 2, Y, cz - d / 2],
    [cx + w / 2, Y, cz - d / 2],
    [cx + w / 2, Y, cz + d / 2],
    [cx - w / 2, Y, cz + d / 2],
    [cx - w / 2, Y, cz - d / 2],
  ];
}

function circulo(cx: number, cz: number, r: number, n = 48): P3[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * r, Y, cz + Math.sin(a) * r] as P3;
  });
}

/** Cota con flechas cortas en los extremos. */
function cota(a: P3, b: P3, tick: P3): P3[][] {
  return [
    [a, b],
    [
      [a[0] - tick[0], Y, a[2] - tick[2]],
      [a[0] + tick[0], Y, a[2] + tick[2]],
    ],
    [
      [b[0] - tick[0], Y, b[2] - tick[2]],
      [b[0] + tick[0], Y, b[2] + tick[2]],
    ],
  ];
}

/**
 * Planta técnica de la maqueta, como un plano de Fusion 360:
 * retícula, contorno de la caja, camino, huellas de objetos, cotas y los 5 sistemas numerados.
 */
export function Blueprint() {
  const grupo = useRef<THREE.Group>(null);
  const etiquetas = useRef<HTMLDivElement[]>([]);

  const { principales, secundarias, reticula } = useMemo(() => {
    const principales: P3[][] = [
      rect(0, 0, ancho, fondo),
      rect(0, 0, ancho - grosor * 2, fondo - grosor * 2),
      [
        [-ancho / 2, Y, CAMINO.zAtras],
        [ancho / 2, Y, CAMINO.zAtras],
      ],
      [
        [-ancho / 2, Y, CAMINO.zFrente],
        [ancho / 2, Y, CAMINO.zFrente],
      ],
      ...cota([-ancho / 2, Y, fondo / 2 + 4], [ancho / 2, Y, fondo / 2 + 4], [0, Y, 1]),
      ...cota([-ancho / 2 - 4, Y, -fondo / 2], [-ancho / 2 - 4, Y, fondo / 2], [1, Y, 0]),
    ];
    const o = OBJETOS;
    const manguera: P3[] = Array.from({ length: 30 }, (_, i) => {
      const t = i / 29;
      return [-25 + t * 14, Y, -11 + Math.sin(t * Math.PI * 3) * 1.6];
    });
    const secundarias: P3[][] = [
      rect(o.letrero.pos[0], o.letrero.pos[1], o.letrero.ancho, o.letrero.fondo),
      rect(o.bebedero.pos[0], o.bebedero.pos[1], o.bebedero.lado, o.bebedero.lado),
      rect(o.fuego.pos[0], o.fuego.pos[1], o.fuego.ancho, o.fuego.fondo),
      circulo(o.pozo.pos[0], o.pozo.pos[1], o.pozo.radio),
      circulo(o.disco.pos[0], o.disco.pos[1], o.disco.radio),
      circulo(o.tubo.pos[0], o.tubo.pos[1], o.tubo.radio, 24),
      circulo(o.arbolFlores.pos[0], o.arbolFlores.pos[1], o.arbolFlores.radio),
      ...o.cipreses.map(([x, z]) => circulo(x, z, 2.6)),
      manguera,
      // Rejilla de ventilación al frente (marcada como en el plano)
      ...Array.from({ length: o.rejilla.ranuras }, (_, i) => {
        const x = o.rejilla.x - ((o.rejilla.ranuras - 1) * o.rejilla.separacion) / 2 + i * o.rejilla.separacion;
        return [
          [x, Y, fondo / 2 - 0.05],
          [x, Y, fondo / 2 + 1.2],
        ] as P3[];
      }),
    ];

    // Retícula de 5 cm (líneas finas) que se extiende más allá de la caja
    const pts: number[] = [];
    const ext = 60;
    for (let v = -ext; v <= ext + 0.001; v += 5) {
      pts.push(-ext, 0, v, ext, 0, v, v, 0, -ext, v, 0, ext);
    }
    const reticula = new THREE.BufferGeometry();
    reticula.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return { principales, secundarias, reticula };
  }, []);

  const matReticula = useMemo(
    () => new THREE.LineBasicMaterial({ color: COLORES.verde, transparent: true, opacity: 0.35, depthWrite: false }),
    [],
  );

  const lineas = useRef<{ material: { opacity: number } }[]>([]);

  useFrame(() => {
    const b = scrollState.build;
    // Aparece al cargar (plano) y se desvanece conforme la maqueta se construye
    const vis = smoothstep(0, 1, b.plano) * (1 - smoothstep(0.15, 0.85, b.suelo));
    lineas.current.forEach((l, i) => {
      if (l) l.material.opacity = vis * (i < 100 ? 0.95 : 0.6);
    });
    matReticula.opacity = 0.35 * smoothstep(0, 1, b.plano) * (1 - smoothstep(0, 0.7, b.luz));
    const visEtiquetas = smoothstep(0.3, 1, b.plano) * (1 - smoothstep(0.0, 0.35, b.muros));
    etiquetas.current.forEach((e) => {
      if (e) {
        e.style.opacity = String(visEtiquetas);
        e.style.visibility = visEtiquetas < 0.01 ? "hidden" : "visible";
      }
    });
    if (grupo.current) grupo.current.visible = vis > 0.002 || matReticula.opacity > 0.002;
  });

  const regEtiqueta = (i: number) => (el: HTMLDivElement | null) => {
    if (el) etiquetas.current[i] = el;
  };

  return (
    <group ref={grupo} name="plano-tecnico">
      <lineSegments geometry={reticula} material={matReticula} position-y={0.01} />
      {principales.map((pts, i) => (
        <Line
          key={`p${i}`}
          ref={(el) => {
            lineas.current[i] = el as unknown as { material: { opacity: number } };
          }}
          points={pts} color={COLORES.plano} lineWidth={1.6} transparent depthWrite={false} />
      ))}
      {secundarias.map((pts, i) => (
        <Line
          key={`s${i}`}
          ref={(el) => {
            lineas.current[100 + i] = el as unknown as { material: { opacity: number } };
          }}
          points={pts}
          color={COLORES.plano}
          lineWidth={1}
          transparent
          depthWrite={false}
        />
      ))}

      {/* Cotas */}
      <Html position={[0, Y, fondo / 2 + 6.2]} center zIndexRange={[5, 0]}>
        <div ref={regEtiqueta(0)} className="bp-cota">60 cm</div>
      </Html>
      <Html position={[-ancho / 2 - 6.4, Y, 0]} center zIndexRange={[5, 0]}>
        <div ref={regEtiqueta(1)} className="bp-cota bp-cota--v">45 cm</div>
      </Html>

      {/* Los 5 sistemas numerados */}
      {SISTEMAS.map((s, i) => (
        <Html key={s.id} position={[s.pos[0], Y, s.pos[1]]} center zIndexRange={[5, 0]}>
          <div ref={regEtiqueta(2 + i)} className="bp-marca">
            <span className="bp-marca__num">{s.numero}</span>
            <span className="bp-marca__txt">{s.nombre}</span>
          </div>
        </Html>
      ))}
      <Html position={[-20, Y, (CAMINO.zAtras + CAMINO.zFrente) / 2]} center zIndexRange={[5, 0]}>
        <div ref={regEtiqueta(7)} className="bp-zona">Camino de grava</div>
      </Html>
    </group>
  );
}
