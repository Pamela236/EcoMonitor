import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CAJA, CAMINO, COLORES } from "../config/maqueta";
import { scrollState } from "../scroll/scrollState";
import { smoothstep } from "../scroll/cameraMath";
import { crearMaterialSuelo } from "./materials/suelo";
import { cargarTextura, clamp01, oscuridad } from "./util";
import { texturaTiraLED } from "./vegetacion/texturasHojas";

const movil = typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
/** Luces puntuales que bañan la grava de noche (solo escritorio). */
const LUCES_CAMINO = [-20, 0, 20];

const { ancho, fondo, grosor, nivelSuperiorY, superficieY } = CAJA;
const interiorX = ancho - grosor * 2;
const interiorZ = fondo - grosor * 2;
export const LEDS_POR_TIRA = 36; // 60 LED/m en 60 cm

/**
 * Superficie del parque: tierra, suelo con texturas reales (pasto y grava) y las dos tiras LED.
 * El pasto y las piedritas instanciados viven en sus propios componentes.
 */
export function Surface() {
  const tierraRef = useRef<THREE.Mesh>(null);
  const sueloRef = useRef<THREE.Mesh>(null);
  const tirasRef = useRef<THREE.Group>(null);
  const ledsRef = useRef<THREE.InstancedMesh>(null);
  const lucesRef = useRef<(THREE.PointLight | null)[]>([]);
  const mapaTira = useMemo(() => texturaTiraLED(), []);

  const espesorTierra = superficieY - nivelSuperiorY - grosor;
  const geoTierra = useMemo(() => new THREE.BoxGeometry(interiorX, espesorTierra, interiorZ).translate(0, espesorTierra / 2, 0), [espesorTierra]);

  const { material: matSuelo, uniforms } = useMemo(
    () =>
      crearMaterialSuelo({
        grava: cargarTextura(import.meta.env.BASE_URL + "texturas/textura_grava.jpg"),
        pastoA: cargarTextura(import.meta.env.BASE_URL + "texturas/textura_pasto_a.jpg"),
        pastoB: cargarTextura(import.meta.env.BASE_URL + "texturas/textura_pasto_b.jpg"),
      }),
    [],
  );

  // LEDs: MeshBasic sin tone mapping; el color por instancia pasa de 1 para que el Bloom los haga brillar
  const matLed = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }), []);
  const matrices = useMemo(() => {
    const m = new THREE.Matrix4();
    const out: THREE.Matrix4[] = [];
    for (const z of [CAMINO.zAtras, CAMINO.zFrente]) {
      for (let i = 0; i < LEDS_POR_TIRA; i++) {
        const x = -interiorX / 2 + 0.8 + (i * (interiorX - 1.6)) / (LEDS_POR_TIRA - 1);
        m.makeTranslation(x, superficieY + 0.2, z);
        out.push(m.clone());
      }
    }
    return out;
  }, []);
  const colorLed = useMemo(() => new THREE.Color(), []);
  const oculta = useMemo(() => new THREE.Matrix4().makeScale(0, 0, 0), []);

  useFrame(() => {
    const b = scrollState.build;
    const tSuelo = smoothstep(0, 1, b.suelo);
    if (tierraRef.current) {
      tierraRef.current.scale.y = Math.max(0.0001, tSuelo);
      tierraRef.current.visible = tSuelo > 0.001;
    }
    if (sueloRef.current) sueloRef.current.visible = tSuelo > 0.98;
    uniforms.uCamino.value = smoothstep(0, 1, b.camino);
    uniforms.uMateriales.value = smoothstep(0, 1, b.materiales);
    if (tirasRef.current) tirasRef.current.visible = b.camino > 0.6;

    const led = ledsRef.current;
    if (!led) return;
    // Construcción: aparecen uno por uno. Después se apagan, salvo en el sistema de iluminación o de noche.
    const n = Math.round(smoothstep(0, 1, b.leds) * LEDS_POR_TIRA);
    const encendidoBuild = smoothstep(0.5, 1, b.leds) * (1 - smoothstep(0, 0.5, b.materiales));
    const pLuz = scrollState.sistemas.luz ?? 0;
    const nLuz = smoothstep(0.12, 0.6, pLuz) * LEDS_POR_TIRA; // se encienden LED por LED
    const salidaLuz = 1 - smoothstep(0.85, 1, pLuz);
    const noche = smoothstep(0, 1, b.noche);
    const oscuro = oscuridad(b.noche, pLuz);
    const encendidas = Math.max(noche, smoothstep(0.3, 0.6, pLuz) * salidaLuz);
    lucesRef.current.forEach((l) => {
      if (l) l.intensity = oscuro * encendidas * 14;
    });
    for (let i = 0; i < LEDS_POR_TIRA * 2; i++) {
      const k = i % LEDS_POR_TIRA;
      led.setMatrixAt(i, k < n ? matrices[i] : oculta);
      const luz = clamp01(nLuz - k) * salidaLuz;
      const on = Math.max(encendidoBuild, luz, noche);
      // apagado: chip blanco tenue; encendido: blanco cálido HDR
      colorLed.setRGB(0.22 + on * 3.2, 0.22 + on * 3.0, 0.2 + on * 2.6);
      led.setColorAt(i, colorLed);
    }
    led.instanceMatrix.needsUpdate = true;
    if (led.instanceColor) led.instanceColor.needsUpdate = true;
  });

  return (
    <group name="superficie">
      <mesh ref={tierraRef} geometry={geoTierra} position={[0, nivelSuperiorY + grosor / 2, 0]} receiveShadow castShadow>
        <meshStandardMaterial color={COLORES.tierra} roughness={1} />
      </mesh>

      <mesh ref={sueloRef} rotation-x={-Math.PI / 2} position={[0, superficieY + 0.01, 0]} receiveShadow material={matSuelo}>
        <planeGeometry args={[interiorX, interiorZ, 1, 1]} />
      </mesh>

      {/* Tiras LED negras (con contactos naranjas) en cada orilla del camino */}
      <group ref={tirasRef}>
        {[CAMINO.zAtras, CAMINO.zFrente].map((z) => (
          <group key={z}>
            <mesh position={[0, superficieY + 0.08, z]} castShadow receiveShadow>
              <boxGeometry args={[interiorX - 0.6, 0.16, 1.0]} />
              <meshStandardMaterial color="#ffffff" map={mapaTira} roughness={0.4} metalness={0.1} />
            </mesh>
            {Array.from({ length: 12 }, (_, i) => (
              <mesh key={i} position={[-interiorX / 2 + 2.5 + i * ((interiorX - 5) / 11), superficieY + 0.17, z + 0.32]}>
                <boxGeometry args={[0.35, 0.03, 0.22]} />
                <meshStandardMaterial color="#e2873a" metalness={0.7} roughness={0.35} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
      {!movil &&
        [CAMINO.zAtras, CAMINO.zFrente].flatMap((z, j) =>
          LUCES_CAMINO.map((x, i) => (
            <pointLight
              key={`${z}-${x}`}
              ref={(el) => {
                lucesRef.current[j * LUCES_CAMINO.length + i] = el;
              }}
              position={[x, superficieY + 2.5, z]}
              color="#ffd59a"
              intensity={0}
              distance={22}
              decay={1.6}
            />
          )),
        )}
      <instancedMesh ref={ledsRef} args={[undefined, undefined, LEDS_POR_TIRA * 2]} material={matLed}>
        <boxGeometry args={[0.5, 0.14, 0.5]} />
      </instancedMesh>
    </group>
  );
}
