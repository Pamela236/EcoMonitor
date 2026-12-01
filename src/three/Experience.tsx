import { Suspense, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { AdaptiveDpr, PerformanceMonitor } from "@react-three/drei";
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { COLORES } from "../config/maqueta";
import { SECCIONES } from "../content/sections";
import { MUESTRA } from "../data/muestra";
import { scrollState } from "../scroll/scrollState";
import { smoothstep } from "../scroll/cameraMath";
import { CameraRig } from "./CameraRig";
import { ControlesExplorar, Etiquetas } from "./Explorar";
import { Electronica } from "./Electronica";
import { Lights } from "./Lights";
import { ELEVACION, MdfBox } from "./MdfBox";
import { Surface } from "./Surface";
import { Efectos } from "./efectos/Efectos";
import { Objetos, useAQIAnimado } from "./objetos/Objetos";
import { Pasto } from "./vegetacion/Pasto";
import { Piedritas } from "./vegetacion/Piedritas";
import { Vegetacion } from "./vegetacion/Vegetacion";

const movil = typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;

/** Todo lo que está sobre el nivel superior: sube junto en la vista explotada. */
function NivelSuperior() {
  const ref = useRef<THREE.Group>(null);
  const servo = useRef<THREE.Group>(null);
  const aqi = useAQIAnimado(MUESTRA.kpi.aqi);
  useFrame(() => {
    if (ref.current) ref.current.position.y = ELEVACION * smoothstep(0, 1, scrollState.build.explotar);
  });
  return (
    <group ref={ref}>
      <Surface />
      <Piedritas cantidad={movil ? 2800 : 3400} />
      <Pasto cantidad={movil ? 24000 : 32000} />
      <Objetos refs={{ aqi, servo }} />
      <Vegetacion />
      <Efectos servo={servo} />
      <Etiquetas />
    </group>
  );
}

export function Experience({ onListo }: { onListo?: () => void }) {
  // Celular: empieza en calidad alta (pantalla nítida, sombreado ambiental, suavizado de bordes) y,
  // si el teléfono no aguanta, baja sola a media para que no se trabe.
  const [calidad, setCalidad] = useState<"alta" | "media">("alta");
  const altaMovil = movil && calidad === "alta";
  return (
    <Canvas
      className="escena"
      shadows="soft"
      dpr={movil ? [1, altaMovil ? 2.5 : 1.6] : [1, 2]}
      gl={{ antialias: false, powerPreference: "high-performance", toneMapping: THREE.NoToneMapping }}
      camera={{ fov: 38, near: 0.1, far: 600, position: SECCIONES[0].camara.pos }}
      onCreated={({ gl }) => {
        gl.setClearColor(COLORES.fondo);
        onListo?.();
      }}
      // Recibe el arrastre para girar; el scroll vertical en celular sigue funcionando
      style={{ pointerEvents: "auto", touchAction: "pan-y" }}
    >
      <color attach="background" args={[COLORES.fondo]} />
      <fog attach="fog" args={[COLORES.fondo, 150, 340]} />
      <Suspense fallback={null}>
        <Lights />
        <MdfBox />
        <Electronica />
        <NivelSuperior />
      </Suspense>
      <CameraRig />
      <ControlesExplorar />
      <AdaptiveDpr pixelated={false} />
      {movil && <PerformanceMonitor flipflops={2} onDecline={() => setCalidad("media")} />}
      <EffectComposer multisampling={movil ? 0 : 4}>
        {/* La oclusión ambiental es lo más caro: en celular va en modo rápido y se apaga si el teléfono no aguanta */}
        <>{(!movil || altaMovil) && <N8AO aoRadius={2.5} distanceFalloff={1.2} intensity={2} halfRes quality={movil ? "performance" : undefined} />}</>
        <Bloom mipmapBlur luminanceThreshold={1.05} luminanceSmoothing={0.2} intensity={1.1} />
        <Vignette offset={0.25} darkness={0.75} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        {/* Sin MSAA en celular: SMAA suaviza los bordes dentados por mucho menos costo */}
        <>{movil && <SMAA />}</>
      </EffectComposer>
    </Canvas>
  );
}
