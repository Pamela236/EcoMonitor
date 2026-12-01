import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { CAJA, CAMINO, LDR, OBJETOS, type SistemaId } from "../config/maqueta";
import { scrollState } from "../scroll/scrollState";
import { useSceneStore } from "../state/sceneStore";

const Y = CAJA.superficieY;

export interface Pieza {
  id: string;
  nombre: string;
  detalle?: string;
  sistema: SistemaId;
  pos: [number, number, number];
  /** Altura de la línea que une el punto con la etiqueta (px), para que no se encimen. */
  linea: number;
}

/** Posición en el mundo de un punto local del bebedero (que está girado hacia el camino). */
function enBebedero(lx: number, ly: number, lz: number): [number, number, number] {
  const { pos, rot } = OBJETOS.bebedero;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return [pos[0] + lx * c + lz * s, Y + ly, pos[1] - lx * s + lz * c];
}

const [lx, lz] = OBJETOS.letrero.pos;
const [fx, fz] = OBJETOS.fuego.pos;

/** Sensores y actuadores de la maqueta, con el sistema al que pertenecen. */
export const PIEZAS: Pieza[] = [
  { id: "lcd", nombre: "Letrero de calidad del aire", detalle: "Pantalla LCD 16×2", sistema: "aire", pos: [lx, Y + 9.4, lz + 0.8], linea: 70 },
  { id: "mq135", nombre: "Sensor de gas MQ-135", sistema: "aire", pos: [lx - 6.5, Y + 5.6, lz + 1.6], linea: 30 },
  { id: "ldr", nombre: "Sensor de luz (LDR)", sistema: "luz", pos: [LDR.pos[0], Y + 0.8, LDR.pos[1]], linea: 56 },
  { id: "tiras", nombre: "Tiras LED del camino", detalle: "Se encienden de noche", sistema: "luz", pos: [4, Y + 0.3, CAMINO.zFrente], linea: 22 },
  { id: "humedad", nombre: "Sensor de humedad del suelo", sistema: "riego", pos: [-15.4, Y + 1.2, -10.4], linea: 48 },
  { id: "bebedero", nombre: "Bebedero automático", detalle: "Servomotor abre el agua", sistema: "bebedero", pos: [OBJETOS.bebedero.pos[0], Y + 8.4, OBJETOS.bebedero.pos[1]], linea: 140 },
  { id: "infrarrojo", nombre: "Sensor infrarrojo", detalle: "Detecta el vaso", sistema: "bebedero", pos: enBebedero(2.3, 1.7, 4.4), linea: 16 },
  { id: "flama", nombre: "Sensor de flama", sistema: "fuego", pos: [fx + 1.6, Y + 3.9, fz + 0.3], linea: 92 },
  { id: "buzzer", nombre: "Buzzer", detalle: "Suena si hay fuego", sistema: "fuego", pos: [fx - 1.8, Y + 3.2, fz - 0.2], linea: 18 },
];

/** Etiquetas flotantes de cada sensor. Viven dentro del nivel superior para seguirlo en la vista abierta. */
export function Etiquetas() {
  const activo = useSceneStore((s) => s.explorar && s.explorarEtiquetas);
  const pieza = useSceneStore((s) => s.pieza);
  const setPieza = useSceneStore((s) => s.setPieza);
  if (!activo) return null;
  return (
    <>
      {PIEZAS.map((p, i) => (
        <Html key={p.id} position={p.pos} zIndexRange={[20, 10]} style={{ pointerEvents: "none" }}>
          <div className={`etiqueta3d ${pieza === p.id ? "es-activa" : ""}`} style={{ ["--linea" as string]: `${p.linea}px` }}>
            <button type="button" className="etiqueta3d__tarjeta" onClick={() => setPieza(pieza === p.id ? null : p.id)} aria-pressed={pieza === p.id}>
              <em className="etiqueta3d__num" aria-hidden="true">{i + 1}</em>
              <strong>{p.nombre}</strong>
              {p.detalle && <span>{p.detalle}</span>}
            </button>
            <span className="etiqueta3d__linea" aria-hidden="true" />
            <span className="etiqueta3d__punto" aria-hidden="true" />
          </div>
        </Html>
      ))}
    </>
  );
}

/**
 * Cámara libre del modo explorar: arrastrar gira, rueda o pellizco hace zoom y clic derecho
 * (o dos dedos) mueve. También lleva la escena a noche o abre la caja cuando se pide.
 */
export function ControlesExplorar() {
  const explorar = useSceneStore((s) => s.explorar);
  const controles = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera);
  const guardado = useRef<{ noche: number; explotar: number } | null>(null);

  // Al entrar se guarda el estado del recorrido; al salir se regresa tal cual
  useEffect(() => {
    const b = scrollState.build;
    if (explorar) {
      guardado.current = { noche: b.noche, explotar: b.explotar };
      controles.current?.target.set(0, 8, 0);
      // En celular la toma de la portada queda muy lejos: se acerca para que la maqueta llene la pantalla
      if (window.matchMedia("(max-width: 767px)").matches) camera.position.sub(new THREE.Vector3(0, 8, 0)).setLength(122).add(new THREE.Vector3(0, 8, 0));
      camera.lookAt(0, 8, 0);
    } else if (guardado.current) {
      b.noche = guardado.current.noche;
      b.explotar = guardado.current.explotar;
      guardado.current = null;
    }
  }, [explorar, camera]);

  useFrame((_, delta) => {
    if (!useSceneStore.getState().explorar) return;
    const { explorarNoche, explorarAbierta } = useSceneStore.getState();
    const b = scrollState.build;
    const k = Math.min(1, delta * 2.5);
    b.noche = THREE.MathUtils.lerp(b.noche, explorarNoche ? 1 : 0, k);
    b.explotar = THREE.MathUtils.lerp(b.explotar, explorarAbierta ? 1 : 0, k);
  });

  if (!explorar) return null;
  return (
    <OrbitControls
      ref={controles}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={14}
      maxDistance={170}
      maxPolarAngle={Math.PI * 0.49}
      target={[0, 8, 0]}
      screenSpacePanning
    />
  );
}
