import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CAJA, OBJETOS } from "../../config/maqueta";
import { azar } from "../util";
import { llenar, useRecursos } from "./Arboles";

const Y = CAJA.superficieY;
const movil = typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
type R = (a: number, b: number) => number;

/** Pinta una geometría de un color (atributo color por vértice) para fusionarla con otras. */
function pintar(g: THREE.BufferGeometry, c: THREE.Color | string, abajo?: THREE.Color | string) {
  const a = new THREE.Color(c);
  const b = abajo ? new THREE.Color(abajo) : a;
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = bb.max.y > bb.min.y ? (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y) : 1;
    tmp.copy(b).lerp(a, t).toArray(col, i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

const girar = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ")));

/** Hoja angosta tipo pasto (para el crocus y la lavanda). */
function hojita(r: R, alto: number, ancho = 0.08) {
  const g = new THREE.PlaneGeometry(ancho, alto, 1, 3).translate(0, alto / 2, 0);
  // se curva hacia afuera
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / alto;
    p.setZ(i, t * t * alto * 0.35);
    p.setX(i, p.getX(i) * (1 - t * 0.85));
  }
  g.computeVertexNormals();
  return girar(g, 0, r(0, Math.PI * 2), r(-0.15, 0.15));
}

/** Crocus: macizo de copas de 6 pétalos sobre tallos cortos, con hojas angostas. */
function crocus(r: R, color: string) {
  const partes: THREE.BufferGeometry[] = [];
  const n = Math.round(r(8, 12));
  const perfil = [0, 0.12, 0.3, 0.45, 0.62, 0.75].map((y, i) => new THREE.Vector2([0.04, 0.14, 0.26, 0.32, 0.33, 0.28][i], y));
  for (let i = 0; i < n; i++) {
    const a = r(0, Math.PI * 2);
    const d = Math.sqrt(r(0, 1)) * 1.1;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const h = r(0.9, 1.5);
    partes.push(pintar(new THREE.CylinderGeometry(0.035, 0.045, h, 5).translate(x, h / 2, z), "#9fb38a"));
    const copa = new THREE.LatheGeometry(perfil, 12);
    // seis pétalos: el borde superior se recorta en picos
    const p = copa.attributes.position;
    for (let k = 0; k < p.count; k++) {
      if (p.getY(k) > 0.6) {
        const ang = Math.atan2(p.getZ(k), p.getX(k));
        p.setY(k, p.getY(k) - (1 - Math.abs(Math.cos(ang * 3))) * 0.16);
      }
    }
    copa.computeVertexNormals();
    partes.push(pintar(copa.scale(1.15, 1.15, 1.15).translate(x, h - 0.05, z), color, new THREE.Color(color).multiplyScalar(0.55)));
    partes.push(pintar(new THREE.SphereGeometry(0.09, 6, 4).translate(x, h + 0.25, z), "#f29a1f"));
  }
  for (let i = 0; i < n * 2; i++) {
    const a = r(0, Math.PI * 2);
    const d = r(0, 1);
    partes.push(pintar(hojita(r, r(1.2, 1.9), 0.09).translate(Math.cos(a) * d, 0, Math.sin(a) * d), "#4d7a37", "#2e4f24"));
  }
  return partes;
}

/** Prímula: roseta de hojas anchas y un tallo con una bola de florecitas. */
function primula(r: R, color: string) {
  const partes: THREE.BufferGeometry[] = [];
  const hoja = new THREE.Shape();
  hoja.moveTo(0, 0);
  hoja.bezierCurveTo(0.6, 0.3, 0.65, 1.3, 0, 1.9);
  hoja.bezierCurveTo(-0.65, 1.3, -0.6, 0.3, 0, 0);
  for (let i = 0; i < 7; i++) {
    const g = new THREE.ShapeGeometry(hoja, 6);
    girar(g, -Math.PI / 2 + r(0.35, 0.7), (i / 7) * Math.PI * 2 + r(-0.2, 0.2), 0);
    partes.push(pintar(g.translate(0, 0.08, 0), "#5f9a3d", "#3f6e2a"));
  }
  const h = r(2, 2.6);
  partes.push(pintar(new THREE.CylinderGeometry(0.05, 0.07, h, 5).translate(0, h / 2, 0), "#6f8f4e"));
  const centro = new THREE.Vector3(0, h + 0.35, 0);
  for (let i = 0; i < 22; i++) {
    const d = new THREE.Vector3(r(-1, 1), r(-0.3, 1), r(-1, 1)).normalize();
    const flor = new THREE.CircleGeometry(0.2, 5);
    flor.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d));
    partes.push(pintar(flor.translate(centro.x + d.x * 0.5, centro.y + d.y * 0.5, centro.z + d.z * 0.5), color));
  }
  return partes;
}

/** Lavanda: abanico de tallos delgados con espigas moradas en la punta. */
function lavanda(r: R, color: string) {
  const partes: THREE.BufferGeometry[] = [];
  const n = movil ? 26 : 42;
  for (let i = 0; i < n; i++) {
    const inclina = r(0, 0.55);
    const az = r(0, Math.PI * 2);
    const h = r(2.4, 3.6);
    const tallo = new THREE.CylinderGeometry(0.02, 0.03, h, 3).translate(0, h / 2, 0);
    const espiga = new THREE.CapsuleGeometry(0.11, 0.8, 2, 5).translate(0, h + 0.45, 0);
    girar(tallo, inclina, az, 0);
    girar(espiga, inclina, az, 0);
    partes.push(pintar(tallo, "#7f9c6b", "#5a7a4a"));
    partes.push(pintar(espiga, color, new THREE.Color(color).multiplyScalar(0.7)));
  }
  for (let i = 0; i < 20; i++) partes.push(pintar(hojita(r, r(0.8, 1.3), 0.06).translate(r(-0.4, 0.4), 0, r(-0.4, 0.4)), "#7f9c6b", "#4f6b40"));
  return partes;
}

type Tipo = "lavanda" | "crocus" | "berberis" | "verde" | "primula";
interface Planta {
  x: number;
  z: number;
  tipo: Tipo;
  color?: string;
  radio?: number;
  alto?: number;
}

/** Donde estaban los cardos: una mezcla de plantas como las referencias. */
const PLANTAS: Planta[] = [
  { x: -21, z: -15, tipo: "lavanda", color: "#8a5fd6" },
  { x: -14, z: -10, tipo: "crocus", color: "#b56be0" },
  { x: 8, z: 9, tipo: "berberis" },
  { x: 10, z: 15, tipo: "verde" },
  { x: -24, z: 19, tipo: "primula", color: "#6e4fd8" },
  { x: -27, z: -19, tipo: "berberis" },
  { x: -27, z: -9, tipo: "lavanda", color: "#9a6be0" },
  { x: -5, z: 16, tipo: "crocus", color: "#f4f0f8" },
  { x: 4, z: 18, tipo: "primula", color: "#e86aa8" },
  { x: 17, z: -14, tipo: "verde" },
  { x: -9, z: -18, tipo: "crocus", color: "#f2c94c" },
  { x: 11, z: 5.5, tipo: "lavanda", color: "#7d5ad0" },
  { x: -25, z: 15, tipo: "berberis" },
  { x: 6, z: 13, tipo: "primula", color: "#f0d04a" },
];

/** Matorral de hojas (tarjetas instanciadas): verde frondoso o berberis rojizo. */
function matorral(r: R, radio: number, alto: number, tipo: "verde" | "berberis") {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const mats: THREE.Matrix4[] = [];
  const cols: THREE.Color[] = [];
  const n = Math.round(radio * alto * (movil ? 14 : 24));
  for (let i = 0; i < n; i++) {
    const u = r(0, Math.PI * 2);
    const v = Math.acos(r(-0.15, 1));
    const rr = Math.cbrt(r(0, 1)) * 0.4 + 0.6;
    const p = new THREE.Vector3(Math.sin(v) * Math.cos(u) * radio * rr, alto * 0.4 + Math.cos(v) * alto * 0.6 * rr, Math.sin(v) * Math.sin(u) * radio * rr);
    q.setFromEuler(new THREE.Euler(r(-1.2, 1.2), r(0, Math.PI * 2), r(-1.2, 1.2)));
    const k = r(1.1, 1.7) * (tipo === "berberis" ? 1.1 : 1);
    mats.push(m.compose(p, q, s.set(k, k, k)).clone());
    const fuera = rr > 0.8 && p.y > alto * 0.3;
    cols.push(
      tipo === "berberis"
        ? fuera || r(0, 1) < 0.6
          ? new THREE.Color().setHSL(r(0.94, 0.99), r(0.45, 0.6), r(0.34, 0.46))
          : new THREE.Color().setHSL(r(0.2, 0.26), r(0.4, 0.55), r(0.34, 0.44))
        : new THREE.Color().setHSL(r(0.2, 0.27), r(0.35, 0.55), r(0.3, 0.44)),
    );
  }
  return { mats, cols };
}

/** Plantas de jardín que reemplazan a los cardos morados, más las plantitas que tapan el buzzer. */
export function Flores() {
  const rec = useRecursos();
  const matFlores = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), []);
  const plantas = useMemo(() => {
    const [fx, fz] = OBJETOS.fuego.pos;
    // Dos matas verdes alrededor del buzzer (local −1.8, −0.2 de la alerta de fuego) para que no se vea el sensor
    const extra: Planta[] = [
      { x: fx - 2.8, z: fz + 0.4, tipo: "verde", radio: 1.7, alto: 4.2 },
      { x: fx - 1.4, z: fz + 1.7, tipo: "verde", radio: 1.8, alto: 4.4 },
      { x: fx - 0.2, z: fz + 1.2, tipo: "berberis", radio: 1.3, alto: 3.4 },
      { x: fx - 2.4, z: fz - 1.3, tipo: "verde", radio: 1.4, alto: 4 },
    ];
    return [...PLANTAS, ...extra].map((pl: Planta, i) => {
      const rnd = azar(200 + i);
      const r: R = (a, b) => a + rnd() * (b - a);
      if (pl.tipo === "verde" || pl.tipo === "berberis") {
        const radio = pl.radio ?? (pl.tipo === "berberis" ? r(1.8, 2.3) : r(1.9, 2.5));
        const alto = pl.alto ?? (pl.tipo === "berberis" ? r(2.4, 3) : r(3, 4));
        return { ...pl, hojas: matorral(r, radio, alto, pl.tipo), geo: undefined };
      }
      const partes = pl.tipo === "crocus" ? crocus(r, pl.color ?? "#b56be0") : pl.tipo === "primula" ? primula(r, pl.color ?? "#6e4fd8") : lavanda(r, pl.color ?? "#8a5fd6");
      return { ...pl, hojas: undefined, geo: mergeGeometries(partes)! };
    });
  }, []);
  return (
    <group name="flores">
      {plantas.map((p, i) => (
        <group key={i} position={[p.x, Y, p.z]} rotation-y={i * 1.3}>
          {p.geo && <mesh geometry={p.geo} material={matFlores} castShadow receiveShadow />}
          {p.hojas && (
            <instancedMesh
              args={[rec.geo.hoja, rec.hojas.material, p.hojas.mats.length]}
              customDepthMaterial={rec.hojas.profundidad}
              castShadow
              receiveShadow
              ref={llenar(p.hojas.mats, p.hojas.cols)}
            />
          )}
        </group>
      ))}
    </group>
  );
}
