import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CAJA } from "../../config/maqueta";
import { scrollState } from "../../scroll/scrollState";
import { azar, crecer } from "../util";
import { texturaCorteza, texturaFloresCerezo, texturaRacimo, texturaRamilleteHojas } from "./texturasArboles";

const Y = CAJA.superficieY;
const ARRIBA = new THREE.Vector3(0, 1, 0);
const movil = typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
/** En celular se dibujan menos hojas y flores. */
const DENSIDAD = movil ? 0.55 : 1;

type Rango = [number, number];
type HSL = { h: Rango; s: Rango; l: Rango };

interface Especie {
  /** Altura aproximada del árbol (cm). */
  alto: number;
  /** Fracción de la altura que es tronco limpio. */
  tronco: number;
  /** Troncos que salen del suelo (el crespón tiene varios). */
  troncos: number;
  niveles: number;
  hijos: Rango;
  /** Ángulo de apertura de las ramas respecto a su madre (rad). */
  apertura: number;
  /** Cuánto buscan las ramas ir hacia arriba (0 = nada, 1 = mucho). */
  subir: number;
  radioTronco: number;
  corteza: [string, string];
  hojas: { porPunta: number; tam: Rango; color: HSL };
  flores?: { tipo: "cerezo" | "colgante" | "panicula"; porPunta: number; tam: Rango; color: HSL };
}

const ESPECIES = {
  /** Cerezo en flor: copa redonda casi toda rosa. */
  cerezo: {
    alto: 21, tronco: 0.36, troncos: 1, niveles: 3, hijos: [3, 4], apertura: 0.78, subir: 0.25, radioTronco: 0.55,
    corteza: ["#4a3a30", "#2a201a"],
    hojas: { porPunta: 8, tam: [2.2, 3.0], color: { h: [0.24, 0.3], s: [0.4, 0.55], l: [0.36, 0.46] } },
    flores: { tipo: "cerezo", porPunta: 26, tam: [2.4, 3.4], color: { h: [0.92, 0.97], s: [0.5, 0.68], l: [0.66, 0.78] } },
  },
  /** Lluvia de oro: follaje verde con racimos amarillos colgantes. */
  lluviaOro: {
    alto: 22, tronco: 0.42, troncos: 1, niveles: 3, hijos: [3, 4], apertura: 0.7, subir: 0.3, radioTronco: 0.5,
    corteza: ["#8a7560", "#5e4c3c"],
    hojas: { porPunta: 22, tam: [2.4, 3.3], color: { h: [0.22, 0.29], s: [0.5, 0.68], l: [0.36, 0.48] } },
    flores: { tipo: "colgante", porPunta: 11, tam: [3, 4.8], color: { h: [0.13, 0.155], s: [0.85, 0.95], l: [0.58, 0.68] } },
  },
  /** Glicina: tronco torcido, hojas verde claro y racimos morados largos. */
  glicina: {
    alto: 18, tronco: 0.45, troncos: 1, niveles: 3, hijos: [2, 3], apertura: 0.95, subir: 0.12, radioTronco: 0.42,
    corteza: ["#6e5a45", "#463626"],
    hojas: { porPunta: 16, tam: [2.2, 3], color: { h: [0.2, 0.26], s: [0.45, 0.6], l: [0.44, 0.56] } },
    flores: { tipo: "colgante", porPunta: 11, tam: [3.4, 6], color: { h: [0.72, 0.78], s: [0.35, 0.5], l: [0.62, 0.72] } },
  },
  /** Crespón: varios troncos claros que se abren y panículas rosas hacia arriba. */
  crespon: {
    alto: 17, tronco: 0.42, troncos: 4, niveles: 2, hijos: [3, 4], apertura: 0.5, subir: 0.55, radioTronco: 0.24,
    corteza: ["#c4ab8c", "#8f7558"],
    hojas: { porPunta: 18, tam: [1.9, 2.6], color: { h: [0.24, 0.3], s: [0.38, 0.52], l: [0.34, 0.44] } },
    flores: { tipo: "panicula", porPunta: 9, tam: [2.2, 3.2], color: { h: [0.9, 0.95], s: [0.4, 0.55], l: [0.6, 0.7] } },
  },
} satisfies Record<string, Especie>;

type NombreEspecie = keyof typeof ESPECIES;

/** Árboles en las esquinas de la maqueta (como los de la maqueta real) y uno chico atrás del camino. */
const ARBOLES: { especie: NombreEspecie; x: number; z: number; escala: number; semilla: number; giro: number }[] = [
  { especie: "cerezo", x: -29, z: -21, escala: 1.05, semilla: 3, giro: 0.4 },
  { especie: "lluviaOro", x: 28.5, z: -20.5, escala: 1, semilla: 7, giro: 1.3 },
  { especie: "glicina", x: -30.5, z: 20, escala: 1, semilla: 11, giro: 2.2 },
  { especie: "crespon", x: 30.5, z: 17.5, escala: 1.05, semilla: 13, giro: 0.9 },
  { especie: "cerezo", x: -2, z: -15, escala: 0.72, semilla: 17, giro: 2.8 },
];

interface Punta {
  pos: THREE.Vector3;
  dir: THREE.Vector3;
}

const color = (c: HSL, R: (a: number, b: number) => number) => new THREE.Color().setHSL(R(...c.h), R(...c.s), R(...c.l));

/** Construye ramas (una sola geometría), y las matrices y colores de hojas y flores. */
function generarArbol(e: Especie, semilla: number) {
  const r = azar(semilla);
  const R = (a: number, b: number) => a + r() * (b - a);
  const segmentos: THREE.BufferGeometry[] = [];
  const puntas: Punta[] = [];
  const largoTronco = e.alto * e.tronco;
  // El largo de cada nivel se calcula para que el árbol llegue más o menos a su altura
  const largoNivel = (n: number) => (e.alto - largoTronco) * (n === 1 ? 0.5 : 0.34) * (e.niveles === 2 && n === 2 ? 1.3 : 1);

  const tubo = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) => {
    const d = b.clone().sub(a);
    const L = d.length();
    const g = new THREE.CylinderGeometry(r1, r0, L, 7, 1, true);
    g.translate(0, L / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(ARRIBA, d.normalize()));
    g.translate(a.x, a.y, a.z);
    // uv.y a lo largo de la rama para que la corteza se repita parejo
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * L * 0.25);
    segmentos.push(g);
  };

  const rama = (desde: THREE.Vector3, dir: THREE.Vector3, largo: number, radio: number, nivel: number) => {
    const pts = [desde.clone()];
    const d = dir.clone();
    const tramos = 3;
    for (let k = 0; k < tramos; k++) {
      // curva natural: un poco de azar y algo de "buscar la luz"
      d.add(new THREE.Vector3(R(-1, 1), R(-0.4, 0.6), R(-1, 1)).multiplyScalar(nivel === 0 ? 0.08 : 0.22));
      d.y += e.subir * 0.12;
      d.normalize();
      const sig = pts[k].clone().addScaledVector(d, largo / tramos);
      const r0 = radio * (1 - (k / tramos) * 0.4);
      const r1 = radio * (1 - ((k + 1) / tramos) * 0.4);
      tubo(pts[k], sig, r0, r1);
      pts.push(sig);
    }
    if (nivel >= e.niveles) {
      puntas.push({ pos: pts[tramos], dir: d.clone() });
      puntas.push({ pos: pts[2].clone().lerp(pts[3], 0.3), dir: d.clone() });
      return;
    }
    const nh = Math.round(R(e.hijos[0], e.hijos[1]));
    const az0 = R(0, Math.PI * 2);
    for (let i = 0; i < nh; i++) {
      const t = nivel === 0 ? R(0.82, 1) : R(0.45, 1);
      const seg = Math.min(tramos - 1, Math.floor(t * tramos));
      const inicio = pts[seg].clone().lerp(pts[seg + 1], t * tramos - seg);
      // gira la dirección de la madre alrededor de un eje perpendicular, repartiendo los hijos en círculo
      const az = az0 + (i / nh) * Math.PI * 2 + R(-0.4, 0.4);
      const perp = new THREE.Vector3(1, 0, 0).applyAxisAngle(ARRIBA, az);
      if (Math.abs(perp.dot(d)) > 0.9) perp.set(0, 0, 1);
      perp.cross(d).normalize();
      const nd = d.clone().applyAxisAngle(perp, e.apertura * R(0.75, 1.2));
      nd.y += e.subir * 0.5;
      nd.normalize();
      rama(inicio, nd, largoNivel(nivel + 1) * R(0.8, 1.15), radio * 0.58, nivel + 1);
    }
  };

  for (let t = 0; t < e.troncos; t++) {
    if (e.troncos === 1) {
      rama(new THREE.Vector3(0, 0, 0), new THREE.Vector3(R(-0.05, 0.05), 1, R(-0.05, 0.05)), largoTronco, e.radioTronco, 0);
    } else {
      const a = (t / e.troncos) * Math.PI * 2 + R(-0.3, 0.3);
      const base = new THREE.Vector3(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4);
      rama(base, new THREE.Vector3(Math.cos(a) * 0.32, 1, Math.sin(a) * 0.32), largoTronco * R(0.9, 1.15), e.radioTronco, 0);
    }
  }

  const escalaCopa = e.alto / 20;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const hojas: THREE.Matrix4[] = [];
  const colHojas: THREE.Color[] = [];
  const flores: THREE.Matrix4[] = [];
  const colFlores: THREE.Color[] = [];
  const nHojas = Math.round(e.hojas.porPunta * DENSIDAD);
  const nFlores = e.flores ? Math.max(1, Math.round(e.flores.porPunta * DENSIDAD)) : 0;
  for (const p of puntas) {
    for (let i = 0; i < nHojas; i++) {
      const pos = p.pos.clone().add(new THREE.Vector3(R(-1, 1), R(-0.8, 1), R(-1, 1)).multiplyScalar(2.3 * escalaCopa)).addScaledVector(p.dir, R(0, 1.2));
      q.setFromEuler(new THREE.Euler(R(-1.2, 1.2), R(0, Math.PI * 2), R(-1.2, 1.2)));
      const k = R(...e.hojas.tam);
      hojas.push(m.compose(pos, q, s.set(k, k, k)).clone());
      colHojas.push(color(e.hojas.color, R));
    }
    if (!e.flores) continue;
    for (let i = 0; i < nFlores; i++) {
      const k = R(...e.flores.tam);
      if (e.flores.tipo === "cerezo") {
        const pos = p.pos.clone().add(new THREE.Vector3(R(-1, 1), R(-0.7, 1), R(-1, 1)).multiplyScalar(2.6 * escalaCopa));
        q.setFromEuler(new THREE.Euler(R(-1.3, 1.3), R(0, Math.PI * 2), R(-1.3, 1.3)));
        flores.push(m.compose(pos, q, s.set(k, k, k)).clone());
      } else if (e.flores.tipo === "colgante") {
        // cuelga hacia abajo desde las ramitas, con un leve balanceo
        const pos = p.pos.clone().add(new THREE.Vector3(R(-1, 1), R(-1, 0.4), R(-1, 1)).multiplyScalar(1.6 * escalaCopa));
        q.setFromEuler(new THREE.Euler(R(-0.15, 0.15), R(0, Math.PI * 2), R(-0.15, 0.15)));
        flores.push(m.compose(pos, q, s.set(k * 0.45, k, k * 0.45)).clone());
      } else {
        // panícula: apunta hacia arriba en las puntas
        const pos = p.pos.clone().add(new THREE.Vector3(R(-1, 1), R(0, 0.8), R(-1, 1)).multiplyScalar(1.3 * escalaCopa));
        q.setFromEuler(new THREE.Euler(R(-0.35, 0.35), R(0, Math.PI * 2), R(-0.35, 0.35)));
        flores.push(m.compose(pos, q, s.set(k * 0.6, k, k * 0.6)).clone());
      }
      colFlores.push(color(e.flores.color, R));
    }
  }
  return { ramas: mergeGeometries(segmentos)!, hojas, colHojas, flores, colFlores };
}

/** Material de tarjeta recortada (alphaTest) con sombra que respeta la silueta. */
function tarjeta(mapa: THREE.Texture) {
  return {
    material: new THREE.MeshStandardMaterial({ map: mapa, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.7 }),
    profundidad: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mapa, alphaTest: 0.45 }),
  };
}

export function llenar(mats: THREE.Matrix4[], colores: THREE.Color[]) {
  return (mesh: THREE.InstancedMesh | null) => {
    if (!mesh || mesh.userData.listo) return;
    mats.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, colores[i]);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.userData.listo = true;
  };
}

/** Geometrías y materiales compartidos por todos los árboles (se crean una sola vez). */
let recursos: ReturnType<typeof crearRecursos> | undefined;
export function useRecursos() {
  recursos ??= crearRecursos();
  return recursos;
}
function crearRecursos() {
  return (() => {
    const hojas = tarjeta(texturaRamilleteHojas());
    const cerezo = tarjeta(texturaFloresCerezo());
    const racimo = tarjeta(texturaRacimo());
    const geo = {
      hoja: new THREE.PlaneGeometry(1, 1),
      cerezo: new THREE.PlaneGeometry(1, 1),
      // la textura tiene la punta abajo: colgante cuelga desde su origen
      colgante: new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0),
      // panícula: la misma textura volteada, crece hacia arriba
      panicula: new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0).rotateZ(Math.PI),
    };
    return { hojas, cerezo, racimo, geo };
  })();
}

/** Se mece despacio con el viento (la copa más que el tronco no se nota a esta escala). */
function Mecer({ x, z, giro, children }: { x: number; z: number; giro: number; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const fase = x * 0.37 + z * 0.21;
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const s = crecer(scrollState.build.vegetacion, 0.1, 0.4);
    g.scale.setScalar(Math.max(0.001, s));
    g.visible = s > 0.01;
    if (!scrollState.movimientoReducido) {
      g.rotation.z = Math.sin(clock.elapsedTime * 0.7 + fase) * 0.01;
      g.rotation.x = Math.sin(clock.elapsedTime * 0.55 + fase * 1.7) * 0.008;
    }
  });
  return (
    <group position={[x, Y, z]}>
      <group ref={ref} rotation-y={giro}>
        {children}
      </group>
    </group>
  );
}

function Arbol({ especie, semilla, escala }: { especie: NombreEspecie; semilla: number; escala: number }) {
  const rec = useRecursos();
  const e: Especie = ESPECIES[especie];
  const datos = useMemo(() => generarArbol(e, semilla), [e, semilla]);
  const corteza = useMemo(() => {
    const t = texturaCorteza(e.corteza[0], e.corteza[1], semilla);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 });
  }, [e, semilla]);
  const f = e.flores;
  const recFlor = f?.tipo === "cerezo" ? rec.cerezo : rec.racimo;
  const geoFlor = f ? rec.geo[f.tipo === "cerezo" ? "cerezo" : f.tipo] : undefined;
  return (
    <group scale={escala}>
      <mesh geometry={datos.ramas} material={corteza} castShadow receiveShadow />
      <instancedMesh
        args={[rec.geo.hoja, rec.hojas.material, datos.hojas.length]}
        customDepthMaterial={rec.hojas.profundidad}
        castShadow
        receiveShadow
        ref={llenar(datos.hojas, datos.colHojas)}
      />
      {f && geoFlor && datos.flores.length > 0 && (
        <instancedMesh
          args={[geoFlor, recFlor.material, datos.flores.length]}
          customDepthMaterial={recFlor.profundidad}
          castShadow
          receiveShadow
          ref={llenar(datos.flores, datos.colFlores)}
        />
      )}
    </group>
  );
}

/** Árboles con flores al estilo de las referencias: cerezo, lluvia de oro, glicina y crespón. */
export function Arboles() {
  return (
    <group name="arboles">
      {ARBOLES.map((a, i) => (
        <Mecer key={i} x={a.x} z={a.z} giro={a.giro}>
          <Arbol especie={a.especie} semilla={a.semilla} escala={a.escala} />
        </Mecer>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- arbustos

const ARBUSTOS: { x: number; z: number; radio: number; alto: number; flores: boolean; semilla: number }[] = [
  { x: -1, z: 14, radio: 4.4, alto: 7, flores: false, semilla: 101 },
  { x: 14, z: 12.5, radio: 3.4, alto: 5.5, flores: true, semilla: 103 },
  { x: 22, z: 15.5, radio: 3.6, alto: 7.5, flores: false, semilla: 107 },
  { x: 25, z: -14, radio: 3, alto: 9, flores: true, semilla: 109 },
  { x: -8, z: -13.5, radio: 2.2, alto: 3.8, flores: false, semilla: 113 },
  { x: 21, z: -12.5, radio: 2, alto: 3.6, flores: true, semilla: 127 },
];

/**
 * Arbustos tipo fotinia: domo de ramilletes, verdes abajo y con brotes rojizos arriba;
 * algunos con flores rojas.
 */
export function Arbustos() {
  const rec = useRecursos();
  const tallo = useMemo(() => new THREE.MeshStandardMaterial({ color: "#4a3626", roughness: 0.9 }), []);
  const arbustos = useMemo(
    () =>
      ARBUSTOS.map((a) => {
        const r = azar(a.semilla);
        const R = (x: number, y: number) => x + r() * (y - x);
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const s = new THREE.Vector3();
        const hojas: THREE.Matrix4[] = [];
        const colHojas: THREE.Color[] = [];
        const flores: THREE.Matrix4[] = [];
        const colFlores: THREE.Color[] = [];
        const n = Math.round(a.radio * a.alto * 20 * DENSIDAD);
        for (let i = 0; i < n; i++) {
          // punto dentro de un elipsoide achatado abajo (forma de domo)
          const u = R(0, Math.PI * 2);
          const v = Math.acos(R(-0.2, 1));
          const rr = Math.cbrt(r()) * 0.35 + 0.65;
          const p = new THREE.Vector3(Math.sin(v) * Math.cos(u) * a.radio * rr, a.alto * 0.45 + Math.cos(v) * a.alto * 0.55 * rr, Math.sin(v) * Math.sin(u) * a.radio * rr);
          const t = p.y / a.alto;
          q.setFromEuler(new THREE.Euler(R(-1.3, 1.3), R(0, Math.PI * 2), R(-1.3, 1.3)));
          const k = R(1.8, 2.6);
          hojas.push(m.compose(p, q, s.set(k, k, k)).clone());
          // brotes nuevos rojizos arriba, hojas maduras verdes abajo
          const rojo = r() < Math.pow(t, 1.4) * 0.85;
          colHojas.push(rojo ? new THREE.Color().setHSL(R(0.0, 0.05), R(0.6, 0.8), R(0.46, 0.58)) : new THREE.Color().setHSL(R(0.22, 0.3), R(0.4, 0.58), R(0.32, 0.44)));
          if (a.flores && r() < 0.16) {
            const kf = R(0.9, 1.4);
            flores.push(m.compose(p.clone().multiplyScalar(1.04), q, s.set(kf, kf, kf)).clone());
            colFlores.push(new THREE.Color().setHSL(R(0.97, 1), R(0.6, 0.75), R(0.5, 0.6)));
          }
        }
        const tallos = mergeGeometries(
          Array.from({ length: 5 }, () => {
            const h = a.alto * R(0.5, 0.75);
            return new THREE.CylinderGeometry(0.07, 0.12, h, 5)
              .translate(0, h / 2, 0)
              .applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(R(-0.3, 0.3), 0, R(-0.3, 0.3))))
              .translate(R(-0.5, 0.5), 0, R(-0.5, 0.5));
          }),
        )!;
        return { ...a, hojas, colHojas, flores, colFlores, tallos };
      }),
    [],
  );
  return (
    <group name="arbustos">
      {arbustos.map((a, i) => (
        <Mecer key={i} x={a.x} z={a.z} giro={i}>
          <mesh geometry={a.tallos} material={tallo} castShadow />
          <instancedMesh args={[rec.geo.hoja, rec.hojas.material, a.hojas.length]} customDepthMaterial={rec.hojas.profundidad} castShadow receiveShadow ref={llenar(a.hojas, a.colHojas)} />
          {a.flores.length > 0 && (
            <instancedMesh args={[rec.geo.cerezo, rec.cerezo.material, a.flores.length]} customDepthMaterial={rec.cerezo.profundidad} castShadow ref={llenar(a.flores, a.colFlores)} />
          )}
        </Mecer>
      ))}
    </group>
  );
}
