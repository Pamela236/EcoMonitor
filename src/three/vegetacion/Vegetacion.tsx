import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CAJA } from "../../config/maqueta";
import { scrollState } from "../../scroll/scrollState";
import { azar, crecer } from "../util";
import { Arboles, Arbustos } from "./Arboles";
import { Flores } from "./Flores";

const Y = CAJA.superficieY;
const ARRIBA = new THREE.Vector3(0, 1, 0);

/** Material de tarjeta con alpha + customDepthMaterial para que la sombra respete la silueta de la hoja. */
function materialTarjeta(mapa: THREE.Texture, roughness = 0.75) {
  return {
    material: new THREE.MeshStandardMaterial({ map: mapa, alphaTest: 0.5, side: THREE.DoubleSide, roughness }),
    profundidad: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mapa, alphaTest: 0.5 }),
  };
}

/** Llena un InstancedMesh una sola vez. */
function llenar(mats: THREE.Matrix4[], colores?: THREE.Color[]) {
  return (mesh: THREE.InstancedMesh | null) => {
    if (!mesh || mesh.userData.listo) return;
    mats.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      if (colores) mesh.setColorAt(i, colores[i]);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.userData.listo = true;
  };
}

/** Planta que crece con rebote según build.vegetacion y se mece un poco con el viento. */
function Planta({ x, z, retraso, children }: { x: number; z: number; retraso: number; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const fase = useMemo(() => x * 0.37 + z * 0.21, [x, z]);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const s = crecer(scrollState.build.vegetacion, retraso, 0.4);
    g.scale.setScalar(Math.max(0.001, s));
    g.visible = s > 0.01;
    g.rotation.z = scrollState.movimientoReducido ? 0 : Math.sin(clock.elapsedTime * 0.9 + fase) * 0.012;
  });
  return (
    <group ref={ref} position={[x, Y, z]}>
      {children}
    </group>
  );
}

// ---------- Ramitas rosas ----------
const RAMITAS: [number, number][] = [[-23, 6], [-17, 11], [-26, -12], [-12, 13], [26, -2], [-20, 4]];

function Ramitas() {
  const geo = useMemo(() => {
    const r = azar(61);
    const partes = [new THREE.CylinderGeometry(0.05, 0.06, 3, 4).translate(0, 1.5, 0).toNonIndexed()];
    for (let i = 0; i < 14; i++) partes.push(new THREE.IcosahedronGeometry(0.2, 0).translate((r() - 0.5) * 0.5, 1.6 + i * 0.12, (r() - 0.5) * 0.5).toNonIndexed());
    partes.forEach((p) => p.deleteAttribute("uv"));
    // color por vértice: tallo verde, flores rosas
    const g = mergeGeometries(partes)!;
    const n = g.attributes.position.count;
    const tallo = partes[0].attributes.position.count;
    const col = new Float32Array(n * 3);
    const verde = new THREE.Color("#4b6e3a");
    const rosa = new THREE.Color("#d8a4c6");
    for (let i = 0; i < n; i++) (i < tallo ? verde : rosa).toArray(col, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), []);
  return (
    <>
      {RAMITAS.map(([x, z], i) => (
        <Planta key={i} x={x} z={z} retraso={0.5 + i * 0.06}>
          <mesh geometry={geo} material={mat} castShadow />
        </Planta>
      ))}
    </>
  );
}

export function Vegetacion() {
  return (
    <group name="vegetacion">
      <Arboles />
      <Arbustos />
      <Flores />
      <Ramitas />
    </group>
  );
}
