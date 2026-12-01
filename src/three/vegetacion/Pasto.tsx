import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CAJA, OBJETOS } from "../../config/maqueta";
import { scrollState } from "../../scroll/scrollState";
import { smoothstep } from "../../scroll/cameraMath";
import { INTERIOR, azar, esGrava, sequedad } from "../util";

/** Hoja de pasto: tira de 4 segmentos que se adelgaza hacia la punta. uv.y = 0 en la raíz, 1 en la punta. */
function geometriaHoja(): THREE.BufferGeometry {
  const seg = 4;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= seg; j++) {
    const t = j / seg;
    const w = 0.5 * (1 - t * 0.92);
    const curva = t * t * 0.25; // la punta se inclina un poco
    pos.push(-w, t, curva, w, t, curva);
    uv.push(0, t, 1, t);
    if (j < seg) {
      const a = j * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function ocupado(x: number, z: number): boolean {
  const o = OBJETOS;
  if (Math.hypot(x - o.pozo.pos[0], z - o.pozo.pos[1]) < o.pozo.radio + 0.3) return true;
  if (Math.abs(x - o.bebedero.pos[0]) < o.bebedero.lado / 2 && Math.abs(z - o.bebedero.pos[1]) < o.bebedero.lado / 2) return true;
  if (Math.hypot(x - o.disco.pos[0], z - o.disco.pos[1]) < o.disco.radio) return true;
  return false;
}

/**
 * Pasto instanciado (≥ 30,000 hojas en escritorio): gradiente de color de la raíz a la punta
 * y viento suave en el vertex shader. Crece cuando se aplican los materiales.
 */
export function Pasto({ cantidad }: { cantidad: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const uniforms = useMemo(
    () => ({
      uTiempo: { value: 0 },
      uCrecer: { value: 0 },
      uViento: { value: 1 },
      uRaiz: { value: new THREE.Color("#2b2a14") },
    }),
    [],
  );

  const { geometria, material, matrices, colores, total } = useMemo(() => {
    const geometria = geometriaHoja();
    const material = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.85, side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTiempo, uCrecer, uViento;\nvarying float vAltura;")
        .replace(
          "#include <begin_vertex>",
          /* glsl */ `#include <begin_vertex>
vAltura = uv.y;
vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
float w = sin(uTiempo * 1.5 + ip.x * 0.31 + ip.z * 0.17) * 0.6 + sin(uTiempo * 2.6 + ip.x * 0.83 - ip.z * 0.5) * 0.3;
transformed.z += w * 0.22 * uv.y * uv.y * uViento;
transformed.x += w * 0.08 * uv.y * uViento;
transformed *= vec3(1.0, uCrecer, 1.0);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uRaiz;\nvarying float vAltura;")
        .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = mix(uRaiz, diffuseColor.rgb, smoothstep(0.0, 0.85, vAltura));");
    };
    material.customProgramCacheKey = () => "pasto-ecomonitor";

    const r = azar(42);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    const verde = [new THREE.Color("#6f9a3a"), new THREE.Color("#86a845"), new THREE.Color("#5c8a34")];
    const seco = [new THREE.Color("#b49a55"), new THREE.Color("#a08446"), new THREE.Color("#c4ad6b")];
    const matrices: THREE.Matrix4[] = [];
    const colores: THREE.Color[] = [];
    let intentos = 0;
    while (matrices.length < cantidad && intentos < cantidad * 4) {
      intentos++;
      const x = (r() * 2 - 1) * (INTERIOR.x - 0.3);
      const z = (r() * 2 - 1) * (INTERIOR.z - 0.3);
      if (esGrava(x, z) || ocupado(x, z)) continue;
      const sec = sequedad(x, z);
      const alto = (0.55 + r() * 0.8) * (1 - sec * 0.35);
      e.set((r() - 0.5) * 0.5, r() * Math.PI * 2, (r() - 0.5) * 0.5);
      q.setFromEuler(e);
      s.set(0.07 + r() * 0.05, alto, 0.07 + r() * 0.05);
      p.set(x, CAJA.superficieY, z);
      matrices.push(m.compose(p, q, s).clone());
      const pal = r() < sec * 0.9 + 0.12 ? seco : verde;
      c.copy(pal[Math.floor(r() * pal.length)]).multiplyScalar(0.85 + r() * 0.3);
      colores.push(c.clone());
    }
    return { geometria, material, matrices, colores, total: matrices.length };
  }, [cantidad, uniforms]);

  const listo = useRef(false);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    if (!listo.current) {
      matrices.forEach((mm, i) => {
        mesh.setMatrixAt(i, mm);
        mesh.setColorAt(i, colores[i]);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      listo.current = true;
    }
    const crecer = smoothstep(0.15, 0.9, scrollState.build.vegetacion);
    uniforms.uCrecer.value = crecer;
    uniforms.uTiempo.value = clock.elapsedTime;
    uniforms.uViento.value = scrollState.movimientoReducido ? 0 : 1;
    mesh.visible = crecer > 0.001;
  });

  return <instancedMesh ref={ref} args={[geometria, material, total]} receiveShadow frustumCulled={false} />;
}
