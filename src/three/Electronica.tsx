import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { CAJA, SISTEMAS } from "../config/maqueta";
import { scrollState } from "../scroll/scrollState";
import { smoothstep } from "../scroll/cameraMath";
import { MAT } from "./materials/pla";

const Y0 = CAJA.grosor; // piso del nivel inferior

/** Posiciones de las placas en el nivel inferior (debajo de su zona). */
const PLACAS = SISTEMAS.map((s) => ({
  ...s,
  x: Math.max(-24, Math.min(24, s.pos[0])),
  z: Math.max(-16, Math.min(16, s.pos[1] * 0.6)),
}));

/** NodeMCU ESP8266: placa azul de 4.9 × 2.6 cm con chip metálico, micro-USB y LED azul. */
function NodeMCU({ x, z, rot, ledRef }: { x: number; z: number; rot: number; ledRef: (m: THREE.Mesh | null) => void }) {
  return (
    <group position={[x, Y0 + 0.5, z]} rotation-y={rot}>
      <mesh material={MAT.pcbAzul} castShadow receiveShadow>
        <boxGeometry args={[4.9, 0.16, 2.6]} />
      </mesh>
      <mesh position={[1.2, 0.2, 0]} material={MAT.metal}>
        <boxGeometry args={[1.6, 0.25, 1.2]} />
      </mesh>
      <mesh position={[-2.3, 0.18, 0]} material={MAT.metal}>
        <boxGeometry args={[0.5, 0.22, 0.75]} />
      </mesh>
      {/* pines */}
      {[-1.15, 1.15].map((pz) => (
        <mesh key={pz} position={[0, -0.35, pz]} material={MAT.negro}>
          <boxGeometry args={[4.2, 0.5, 0.22]} />
        </mesh>
      ))}
      <mesh ref={ledRef} position={[0.2, 0.15, 0.85]}>
        <boxGeometry args={[0.22, 0.12, 0.16]} />
        <meshBasicMaterial color={new THREE.Color(0.4, 0.8, 4)} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Nivel inferior: 5 NodeMCU con LED azul, cables, tanque y bomba. Etiquetas con zona e IP en la vista explotada. */
export function Electronica() {
  const leds = useRef<(THREE.Mesh | null)[]>([]);
  const etiquetas = useRef<(HTMLDivElement | null)[]>([]);
  const grupo = useRef<THREE.Group>(null);
  const tanque = { x: -19, z: -13 };
  const bomba = { x: -12.5, z: -13 };

  const cables = useMemo(() => {
    const colores = ["#e23b3b", "#2b2b2b", "#f2c230", "#3b8fe2", "#4cc36b"];
    return PLACAS.map((p, i) => {
      const a = new THREE.Vector3(p.x, Y0 + 0.4, p.z);
      const b = new THREE.Vector3(0, Y0 + 0.3, 0);
      const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 1.6, 0));
      return { curva: new THREE.CatmullRomCurve3([a, mid, b]), color: colores[i % colores.length] };
    });
  }, []);

  useFrame(({ clock }) => {
    const e = scrollState.build.explotar;
    if (grupo.current) grupo.current.visible = e > 0.01;
    const t = clock.elapsedTime;
    leds.current.forEach((l, i) => {
      if (l) l.visible = Math.sin(t * 3 + i * 1.7) > -0.3;
    });
    const vis = smoothstep(0.55, 0.9, e);
    etiquetas.current.forEach((el) => {
      if (!el) return;
      el.style.opacity = String(vis);
      el.style.visibility = vis < 0.01 ? "hidden" : "visible";
    });
  });

  return (
    <group ref={grupo} name="electronica">
      {PLACAS.map((p, i) => (
        <group key={p.id}>
          <NodeMCU
            x={p.x}
            z={p.z}
            rot={i * 0.4}
            ledRef={(m) => {
              leds.current[i] = m;
            }}
          />
          <Html position={[p.x, Y0 + 2.2, p.z]} center zIndexRange={[6, 0]}>
            <div
              ref={(el) => {
                etiquetas.current[i] = el;
              }}
              className="etiqueta-placa"
            >
              <strong>NodeMCU {p.nodeMcu}</strong>
              <span>{p.zona}</span>
              <span className="etiqueta-placa__ip">{p.ip}</span>
            </div>
          </Html>
        </group>
      ))}
      {cables.map((c, i) => (
        <mesh key={i}>
          <tubeGeometry args={[c.curva, 32, 0.09, 6, false]} />
          <meshStandardMaterial color={c.color} roughness={0.5} />
        </mesh>
      ))}
      {/* protoboard central */}
      <RoundedBox args={[6, 0.5, 3]} radius={0.15} position={[0, Y0 + 0.25, 0]}>
        <meshStandardMaterial color="#f1f1ea" roughness={0.7} />
      </RoundedBox>
      {/* tanque de agua */}
      <group position={[tanque.x, Y0, tanque.z]}>
        <mesh position={[0, 2.6, 0]}>
          <cylinderGeometry args={[3.2, 3.2, 5.2, 40, 1, true]} />
          <meshPhysicalMaterial color="#dff1ff" roughness={0.08} transparent opacity={0.3} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        <mesh position={[0, 1.6, 0]}>
          <cylinderGeometry args={[3.05, 3.05, 3.2, 40]} />
          <meshStandardMaterial color="#3d9be0" transparent opacity={0.55} roughness={0.05} />
        </mesh>
      </group>
      {/* bomba */}
      <mesh position={[bomba.x, Y0 + 0.9, bomba.z]} rotation-z={Math.PI / 2} material={MAT.negro} castShadow>
        <cylinderGeometry args={[0.9, 0.9, 2.4, 24]} />
      </mesh>
      <mesh>
        <tubeGeometry
          args={[
            new THREE.CatmullRomCurve3([
              new THREE.Vector3(bomba.x - 1.2, Y0 + 0.9, bomba.z),
              new THREE.Vector3(tanque.x + 2, Y0 + 1.2, tanque.z + 0.5),
            ]),
            12,
            0.25,
            8,
            false,
          ]}
        />
        <meshPhysicalMaterial color="#e8f4ff" transparent opacity={0.5} roughness={0.1} />
      </mesh>
    </group>
  );
}
