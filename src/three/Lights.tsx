import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { scrollState } from "../scroll/scrollState";
import { COLORES } from "../config/maqueta";
import { smoothstep } from "../scroll/cameraMath";

const movil = typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
import { oscuridad } from "./util";

/**
 * Iluminación que pasa de "plano técnico" (luz plana y fría) a "producto" (foco cálido,
 * contraluz azul y entorno suave), según build.luz.
 */
export function Lights() {
  const foco = useRef<THREE.SpotLight>(null);
  const contra = useRef<THREE.DirectionalLight>(null);
  const ambiente = useRef<THREE.HemisphereLight>(null);
  const tecnica = useRef<THREE.DirectionalLight>(null);
  const relleno = useRef<THREE.DirectionalLight>(null);
  const luna = useRef<THREE.DirectionalLight>(null);

  const fondoDia = new THREE.Color("#0d1c14");
  const fondoNoche = new THREE.Color("#01040a");
  useFrame(({ scene }) => {
    const t = smoothstep(0, 1, scrollState.build.luz);
    const n = oscuridad(scrollState.build.noche, scrollState.sistemas.luz ?? 0);
    if (foco.current) foco.current.intensity = 5 * t * (1 - 0.88 * n);
    if (contra.current) contra.current.intensity = (0.2 + 2.2 * t) * (1 - 0.3 * n);
    if (tecnica.current) tecnica.current.intensity = 1.2 * (1 - t);
    if (ambiente.current) ambiente.current.intensity = (0.9 - 0.2 * t) * (1 - 0.75 * n);
    if (relleno.current) relleno.current.intensity = 1.3 * t * (1 - 0.9 * n);
    if (luna.current) luna.current.intensity = 0.8 * n;
    scene.environmentIntensity = (0.15 + 0.7 * t) * (1 - 0.7 * n);
    if (scene.background instanceof THREE.Color) scene.background.copy(fondoDia).lerp(fondoNoche, n);
    if (scene.fog) scene.fog.color.copy(fondoDia).lerp(fondoNoche, n);
  });

  return (
    <>
      {/* Foco principal cálido con sombras suaves */}
      <spotLight
        ref={foco}
        position={[38, 72, 42]}
        angle={0.42}
        penumbra={0.85}
        decay={0}
        color="#ffd9ae"
        castShadow
        shadow-mapSize={movil ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-radius={6}
        shadow-camera-near={30}
        shadow-camera-far={180}
      />
      {/* Contraluz azul fría desde atrás */}
      <directionalLight ref={contra} position={[-30, 26, -60]} color="#7fa6ff" />
      {/* Relleno cálido bajo desde el frente izquierdo, para que se lean los muros de MDF */}
      <directionalLight ref={relleno} position={[-45, 18, 60]} color="#ffcf9e" />
      {/* Luz de luna para el modo noche */}
      <directionalLight ref={luna} position={[20, 60, -40]} color="#8fb0ff" intensity={0} />
      {/* Luz plana del modo plano técnico */}
      <directionalLight ref={tecnica} position={[0, 100, 10]} color="#dff5e6" />
      <hemisphereLight ref={ambiente} args={["#cfe8d6", "#050d08", 0.9]} />

      {/* Entorno HDRI suave hecho con Lightformers: no depende de descargar un .hdr */}
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.2} color="#ffe3c2" position={[3, 5, 4]} scale={[6, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.4} color="#9cc0ff" position={[-5, 3, -5]} scale={[8, 2, 1]} target={[0, 0, 0]} />
        <Lightformer form="ring" intensity={0.8} color="#8fd14f" position={[0, 8, 0]} scale={4} target={[0, 0, 0]} />
      </Environment>

      {/* Piso del escenario: recibe la sombra del foco y ancla la maqueta */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.05, 0]} receiveShadow>
        <circleGeometry args={[260, 64]} />
        <meshStandardMaterial color="#0d1a12" roughness={0.95} metalness={0} />
      </mesh>

      {/* Sombra de contacto bajo la caja */}
      <ContactShadows position={[0, -0.02, 0]} scale={110} far={14} blur={2.6} opacity={0.75} resolution={1024} color="#000000" />
    </>
  );
}
