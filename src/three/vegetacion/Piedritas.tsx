import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CAJA } from "../../config/maqueta";
import { scrollState } from "../../scroll/scrollState";
import { smoothstep } from "../../scroll/cameraMath";
import { INTERIOR, azar, esGrava } from "../util";

/** Piedritas instanciadas en relieve sobre la grava. */
export function Piedritas({ cantidad }: { cantidad: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const { geometria, material, matrices, colores } = useMemo(() => {
    const geometria = new THREE.IcosahedronGeometry(1, 2);
    // Deforma un poco los vértices para que no sean esferas perfectas
    const pos = geometria.attributes.position;
    // Deformación suave (no por vértice al azar) para que parezcan piedras de río y no astillas
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const k = 1 + 0.12 * Math.sin(v.x * 2.1 + 0.7) * Math.cos(v.y * 1.7) + 0.08 * Math.sin(v.z * 2.9 + 1.3);
      v.multiplyScalar(k);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geometria.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0, envMapIntensity: 0.6 });

    const r = azar(99);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    const tonos = ["#d9a25c", "#c98d4a", "#e3b878", "#b27a3f", "#9b6a3a", "#e8c79a", "#8a6a55"].map((h) => new THREE.Color(h));
    const matrices: THREE.Matrix4[] = [];
    const colores: THREE.Color[] = [];
    const poner = (x: number, z: number, tam: number, y = CAJA.superficieY + 0.02) => {
      e.set(r() * Math.PI, r() * Math.PI, r() * Math.PI);
      q.setFromEuler(e);
      s.set(tam * (0.9 + r() * 0.4), tam * (0.45 + r() * 0.25), tam * (0.8 + r() * 0.3));
      p.set(x, y + s.y * 0.4, z);
      matrices.push(m.compose(p, q, s).clone());
      c.copy(tonos[Math.floor(r() * tonos.length)]).multiplyScalar(0.8 + r() * 0.35);
      colores.push(c.clone());
    };
    let intentos = 0;
    while (matrices.length < cantidad && intentos < cantidad * 6) {
      intentos++;
      const x = (r() * 2 - 1) * (INTERIOR.x - 0.2);
      const z = (r() * 2 - 1) * (INTERIOR.z - 0.2);
      if (!esGrava(x, z)) continue;
      poner(x, z, 0.11 + r() * 0.1);
    }
    return { geometria, material, matrices, colores };
  }, [cantidad]);

  const listo = useRef(false);
  const base = useRef<THREE.Matrix4[]>([]);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    if (!listo.current) {
      matrices.forEach((mm, i) => {
        mesh.setMatrixAt(i, mm);
        mesh.setColorAt(i, colores[i]);
      });
      base.current = matrices;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      listo.current = true;
    }
    const t = smoothstep(0, 0.6, scrollState.build.materiales);
    mesh.visible = t > 0.001;
    mesh.scale.y = Math.max(0.001, t);
    mesh.position.y = (1 - t) * CAJA.superficieY; // crece desde la superficie
  });

  return <instancedMesh ref={ref} args={[geometria, material, matrices.length]} castShadow receiveShadow frustumCulled={false} />;
}
