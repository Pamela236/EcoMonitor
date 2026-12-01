import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CAJA, COLORES, OBJETOS } from "../config/maqueta";
import { geometriaMuro, orificio, ranurasRejilla } from "./geometry/fingerJoints";
import { crearTexturaMDF } from "./materials/mdfTexture";
import { scrollState } from "../scroll/scrollState";
import { smoothstep } from "../scroll/cameraMath";

const { ancho, fondo, alto, grosor, dedos, nivelSuperiorY } = CAJA;
/** Cuánto sube el nivel superior en la vista explotada (cm). */
export const ELEVACION = 17;

interface MuroDef {
  key: string;
  geo: THREE.ExtrudeGeometry;
  pos: [number, number, number];
  rotY: number;
  /** Retraso dentro de build.muros para que los muros suban escalonados. */
  retraso: number;
}

/** Caja de MDF procedural con uniones de caja, rejilla de ventilación, orificio para cable y dos niveles. */
export function MdfBox() {
  const { mapa } = useMemo(() => crearTexturaMDF(), []);

  const materialMDF = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      map: mapa,
      roughness: 0.88,
      metalness: 0,
    });
    mapa.repeat.set(0.05, 0.05);
    return m;
  }, [mapa]);

  const materialCanto = useMemo(
    () => new THREE.LineBasicMaterial({ color: COLORES.plano, transparent: true, opacity: 1, depthWrite: false }),
    [],
  );

  const muros = useMemo<MuroDef[]>(() => {
    const r = OBJETOS.rejilla;
    const c = OBJETOS.orificioCable;
    const frente = geometriaMuro({
      largo: ancho,
      alto,
      grosor,
      dedos,
      empiezaFuera: true,
      agujeros: ranurasRejilla(r.x, r.y, r.ranuras, r.ancho, r.alto, r.separacion),
    });
    const atras = geometriaMuro({
      largo: ancho,
      alto,
      grosor,
      dedos,
      empiezaFuera: true,
      // El muro trasero está girado 180°, así que x local = −x del mundo
      agujeros: [orificio(-c.x, c.y, c.radio)],
    });
    const lado = geometriaMuro({ largo: fondo, alto, grosor, dedos, empiezaFuera: false });
    const lado2 = lado.clone();
    return [
      { key: "atras", geo: atras, pos: [0, 0, -fondo / 2 + grosor / 2], rotY: Math.PI, retraso: 0 },
      { key: "izq", geo: lado, pos: [-ancho / 2 + grosor / 2, 0, 0], rotY: -Math.PI / 2, retraso: 0.12 },
      { key: "der", geo: lado2, pos: [ancho / 2 - grosor / 2, 0, 0], rotY: Math.PI / 2, retraso: 0.12 },
      { key: "frente", geo: frente, pos: [0, 0, fondo / 2 - grosor / 2], rotY: 0, retraso: 0.24 },
    ];
  }, []);

  const cantos = useMemo(() => muros.map((m) => new THREE.EdgesGeometry(m.geo, 30)), [muros]);

  const murosRef = useRef<(THREE.Group | null)[]>([]);
  const nivelRef = useRef<THREE.Mesh>(null);
  const baseRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const b = scrollState.build;
    muros.forEach((m, i) => {
      const g = murosRef.current[i];
      if (!g) return;
      const t = smoothstep(m.retraso, m.retraso + 0.76, b.muros);
      g.scale.y = Math.max(0.0001, t);
      g.visible = t > 0.001;
    });
    if (nivelRef.current) {
      const t = smoothstep(0, 1, b.niveles);
      nivelRef.current.position.y = 0.3 + (nivelSuperiorY - 0.3) * t + ELEVACION * smoothstep(0, 1, b.explotar);
      nivelRef.current.visible = b.muros > 0.05;
    }
    if (baseRef.current) baseRef.current.visible = b.muros > 0.001;
    // Los cantos verdes del plano se desvanecen al pasar a la luz de producto
    materialCanto.opacity = 1 - smoothstep(0.2, 0.9, b.luz);
  });

  const interiorX = ancho - grosor * 2;
  const interiorZ = fondo - grosor * 2;

  return (
    <group name="caja-mdf">
      {muros.map((m, i) => (
        <group
          key={m.key}
          ref={(el) => {
            murosRef.current[i] = el;
          }}
          position={m.pos}
          rotation-y={m.rotY}
        >
          <mesh geometry={m.geo} material={materialMDF} castShadow receiveShadow />
          <lineSegments geometry={cantos[i]} material={materialCanto} />
        </group>
      ))}

      {/* Nivel inferior: piso de la caja (electrónica) */}
      <mesh ref={baseRef} position={[0, grosor / 2, 0]} material={materialMDF} receiveShadow castShadow>
        <boxGeometry args={[interiorX, grosor, interiorZ]} />
      </mesh>

      {/* Nivel superior: charola que sostiene la tierra */}
      <mesh ref={nivelRef} material={materialMDF} receiveShadow castShadow>
        <boxGeometry args={[interiorX, grosor, interiorZ]} />
      </mesh>
    </group>
  );
}
