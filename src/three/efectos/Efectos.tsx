import { useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Billboard, Html } from "@react-three/drei";
import * as THREE from "three";
import { CAJA, CAMINO, OBJETOS } from "../../config/maqueta";
import { scrollState } from "../../scroll/scrollState";
import { smoothstep } from "../../scroll/cameraMath";
import { azar } from "../util";
import { useSceneStore } from "../../state/sceneStore";

const Y = CAJA.superficieY;
/** Cuánto está "activo" un sistema: sube al entrar a su sección y baja al salir. */
const activo = (p: number) => smoothstep(0.02, 0.15, p) * (1 - smoothstep(0.88, 1, p));

/** Riego: partículas de agua que salen del extremo de la manguera. */
function AguaRiego() {
  const N = 160;
  const ref = useRef<THREE.Points>(null);
  const { geo, semillas } = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
    const r = azar(5);
    const semillas = Array.from({ length: N }, () => ({ fase: r(), ang: r() * Math.PI * 2, vel: 0.7 + r() * 0.6 }));
    return { geo, semillas };
  }, []);
  const origen = new THREE.Vector3(-16.4, Y + 0.5, -9.8); // extremo de la manguera
  useFrame(({ clock }) => {
    const pts = ref.current;
    if (!pts) return;
    const a = activo(scrollState.sistemas.riego ?? 0);
    pts.visible = a > 0.01;
    if (!pts.visible) return;
    (pts.material as THREE.PointsMaterial).opacity = 0.85 * a;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    semillas.forEach((s, i) => {
      const t = (clock.elapsedTime * 0.8 * s.vel + s.fase) % 1;
      const d = t * 5 * s.vel;
      pos.setXYZ(i, origen.x + Math.cos(s.ang) * d * 0.5 + d * 0.4, origen.y + t * 3.2 - t * t * 4.2, origen.z + Math.sin(s.ang) * d * 0.5);
    });
    pos.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial color="#9fd8ff" size={0.32} sizeAttenuation transparent opacity={0} depthWrite={false} />
    </points>
  );
}

/** Textura de flama: gota con degradado de amarillo a naranja, sobre fondo transparente. */
function texturaFlama(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d")!;
  const dibujar = (escala: number, color0: string, color1: string) => {
    g.save();
    g.translate(64, 240);
    g.scale(escala, escala);
    const gr = g.createLinearGradient(0, 0, 0, -220);
    gr.addColorStop(0, color0);
    gr.addColorStop(1, color1);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-60, -10, -55, -110, 0, -225);
    g.bezierCurveTo(55, -110, 60, -10, 0, 0);
    g.fill();
    g.restore();
  };
  g.filter = "blur(6px)";
  dibujar(1, "rgba(255,90,20,0.9)", "rgba(255,60,0,0)");
  dibujar(0.62, "rgba(255,200,80,1)", "rgba(255,140,30,0)");
  dibujar(0.32, "rgba(255,250,210,1)", "rgba(255,220,120,0)");
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Alerta de fuego: flama, ondas sonoras del buzzer y destello naranja. */
function Fuego() {
  const [fx, fz] = OBJETOS.fuego.pos;
  // La flama vive dentro de la fogata (el pozo de piedras)
  const [px, pz] = OBJETOS.pozo.pos;
  const flama = useRef<THREE.Mesh>(null);
  const nucleo = useRef<THREE.Mesh>(null);
  const brasas = useRef<THREE.MeshBasicMaterial>(null);
  const ondas = useRef<(THREE.Mesh | null)[]>([]);
  const luz = useRef<THREE.PointLight>(null);
  const matFlama = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: texturaFlama(),
        color: new THREE.Color(2.6, 1.8, 1.2),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        side: THREE.DoubleSide,
      }),
    [],
  );
  useFrame(({ clock }) => {
    const p = scrollState.sistemas.fuego ?? 0;
    const a = activo(p);
    const fuerza = smoothstep(0.12, 0.3, p) * a;
    matFlama.opacity = fuerza;
    if (flama.current) {
      flama.current.visible = fuerza > 0.01;
      const t = clock.elapsedTime;
      // parpadeo de la flama
      flama.current.scale.set(0.9 + Math.sin(t * 17) * 0.06, 0.85 + Math.sin(t * 11.3) * 0.12 + Math.sin(t * 23) * 0.05, 1);
      if (nucleo.current) {
        nucleo.current.visible = fuerza > 0.01;
        nucleo.current.scale.set(0.85 + Math.sin(t * 19 + 1) * 0.08, 0.8 + Math.sin(t * 13.7 + 2) * 0.15, 1);
      }
    }
    if (brasas.current) brasas.current.color.setRGB(0.25 + fuerza * 3, 0.06 + fuerza * 0.9, 0.02 + fuerza * 0.2);
    const alarma = smoothstep(0.3, 0.4, p) * a;
    ondas.current.forEach((o, i) => {
      if (!o) return;
      const t = (clock.elapsedTime * 0.9 + i / 3) % 1;
      o.scale.setScalar(0.4 + t * 3.2);
      (o.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.8 * alarma;
      o.visible = alarma > 0.01;
    });
    if (luz.current) luz.current.intensity = alarma * (10 + Math.sin(clock.elapsedTime * 22) * 4) + fuerza * (14 + Math.sin(clock.elapsedTime * 15) * 3);
  });
  return (
    <group>
      {/* brasas en el fondo de la fogata */}
      <mesh position={[px, Y + 0.62, pz]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[1.9, 24]} />
        <meshBasicMaterial ref={brasas} color="#401008" toneMapped={false} />
      </mesh>
      <Billboard position={[px, Y + 0.5, pz]}>
        <mesh ref={flama} position={[0, 3.4, 0]} material={matFlama} renderOrder={2}>
          <planeGeometry args={[3.6, 7]} onUpdate={(g) => g.computeBoundingSphere()} />
        </mesh>
        <mesh ref={nucleo} position={[0, 2.2, 0.05]} material={matFlama} renderOrder={3}>
          <planeGeometry args={[2, 4]} onUpdate={(g) => g.computeBoundingSphere()} />
        </mesh>
      </Billboard>
      <Billboard position={[fx - 1.8, Y + 3, fz + 0.3]}>
        {[0, 1, 2].map((i) => (
          <mesh
            key={i}
            ref={(el) => {
              ondas.current[i] = el;
            }}
          >
            <ringGeometry args={[0.92, 1, 48]} />
            <meshBasicMaterial color="#ffb070" transparent opacity={0} depthWrite={false} toneMapped={false} />
          </mesh>
        ))}
      </Billboard>
      <pointLight ref={luz} position={[px, Y + 4, pz]} color="#ff7a2a" distance={34} decay={1.2} intensity={0} />
    </group>
  );
}

/**
 * Bebedero interactivo: el agua sale solo cuando el vaso está frente al sensor infrarrojo.
 * El vaso espera en el camino; se arrastra hacia el bebedero (o se toca para acercarlo/alejarlo).
 */
function AguaBebedero({ servo }: { servo: React.RefObject<THREE.Group | null> }) {
  const { pos, rot } = OBJETOS.bebedero;
  const vaso = useRef<THREE.Group>(null);
  const chorro = useRef<THREE.Mesh>(null);
  const nivel = useRef<THREE.Mesh>(null);
  const pista = useRef<HTMLDivElement>(null);
  const controls = useThree((s) => s.controls) as { enabled: boolean } | null;
  const estado = useRef({ t: 1, objetivo: 1, lleno: 0, giro: 0, arrastre: false, inicio: { x: 0, y: 0 }, movio: false });
  const plano = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -Y), []);
  const golpe = useMemo(() => new THREE.Vector3(), []);
  const geos = useMemo(
    () => ({
      nivel: new THREE.CylinderGeometry(0.85, 0.74, 1.9, 24).translate(0, 0.95, 0),
      chorro: new THREE.CylinderGeometry(0.12, 0.08, 3, 8).translate(0, -1.5, 0),
    }),
    [],
  );
  // punta de la boquilla: local (−0.5, 5.2) girada con el bebedero, que mira hacia el camino
  const xBoca = pos[0] + (-0.5 * Math.cos(rot) + 5.2 * Math.sin(rot));
  const zBoca = pos[1] + (0.5 * Math.sin(rot) + 5.2 * Math.cos(rot));
  const RECORRIDO = 9; // cm entre el camino y la boquilla

  useFrame((_, delta) => {
    const e = estado.current;
    const explorando = useSceneStore.getState().explorar;
    const a = explorando ? 1 : activo(scrollState.sistemas.bebedero ?? 0);
    const visible = a > 0.01;
    // fuera de la sección, el vaso regresa al camino y se vacía
    if (!visible) {
      e.t = e.objetivo = 1;
      e.lleno = 0;
    }
    if (!e.arrastre) {
      const k = scrollState.movimientoReducido ? 1 : Math.min(1, delta * 4);
      e.t += (e.objetivo - e.t) * k;
    }
    const cerca = e.t < 0.08;
    // el sensor infrarrojo detecta el vaso → el servo abre → sale agua mientras siga ahí
    e.giro += ((cerca ? 1 : 0) - e.giro) * Math.min(1, delta * 6);
    if (cerca && e.giro > 0.7) e.lleno = Math.min(1, e.lleno + delta * 0.3);
    if (e.t > 0.6) e.lleno = 0;
    if (vaso.current) {
      vaso.current.position.set(xBoca, Y, zBoca - e.t * RECORRIDO);
      vaso.current.visible = visible;
    }
    if (servo.current) servo.current.rotation.z = -e.giro * Math.PI * 0.5;
    const cae = cerca && e.lleno < 1 ? smoothstep(0.6, 0.9, e.giro) : 0;
    if (chorro.current) {
      chorro.current.visible = cae > 0.01 && visible;
      chorro.current.scale.set(1, Math.max(0.001, cae), 1);
    }
    if (nivel.current) {
      nivel.current.scale.y = Math.max(0.001, e.lleno);
      nivel.current.visible = e.lleno > 0.01;
    }
    if (pista.current) {
      pista.current.style.opacity = visible ? "1" : "0";
      pista.current.textContent = e.lleno >= 1 ? "¡Listo! Una botella de plástico menos" : cerca ? "El sensor detectó el vaso…" : "Arrastra el vaso hacia el bebedero";
    }
  });

  const mover = (ev: ThreeEvent<PointerEvent>) => {
    const e = estado.current;
    if (!e.arrastre) return;
    ev.stopPropagation();
    if (Math.hypot(ev.clientX - e.inicio.x, ev.clientY - e.inicio.y) > 6) e.movio = true;
    if (ev.ray.intersectPlane(plano, golpe)) e.t = THREE.MathUtils.clamp((zBoca - golpe.z) / RECORRIDO, 0, 1);
  };
  const soltar = (ev: ThreeEvent<PointerEvent>) => {
    const e = estado.current;
    if (!e.arrastre) return;
    ev.stopPropagation();
    e.arrastre = false;
    (ev.target as Element | null)?.releasePointerCapture?.(ev.pointerId);
    if (controls) controls.enabled = true;
    // un toque sin arrastrar acerca o aleja el vaso; al soltar cerca, se acomoda solo frente al sensor
    if (!e.movio) e.objetivo = e.t > 0.5 ? 0 : 1;
    else e.objetivo = e.t < 0.2 ? 0 : e.t;
  };

  return (
    <group>
      <group
        ref={vaso}
        onPointerDown={(ev) => {
          ev.stopPropagation();
          const e = estado.current;
          e.arrastre = true;
          e.movio = false;
          e.inicio = { x: ev.clientX, y: ev.clientY };
          (ev.target as Element | null)?.setPointerCapture?.(ev.pointerId);
          if (controls) controls.enabled = false;
        }}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onPointerOver={() => (document.body.style.cursor = "grab")}
        onPointerOut={() => (document.body.style.cursor = "")}
      >
        <mesh position={[0, 1.2, 0]}>
          <cylinderGeometry args={[0.95, 0.75, 2.4, 32, 1, true]} />
          <meshPhysicalMaterial color="#ffffff" roughness={0.1} transparent opacity={0.35} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        {/* zona de agarre más grande que el vaso, invisible */}
        <mesh position={[0, 1.4, 0]}>
          <cylinderGeometry args={[1.8, 1.8, 3.2, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
        <mesh ref={nivel} position={[0, 0.05, 0]}>
          <primitive object={geos.nivel} attach="geometry" />
          <meshStandardMaterial color="#5fb8ff" transparent opacity={0.6} roughness={0.05} />
        </mesh>
        <Html position={[0, 3.4, 0]} center zIndexRange={[6, 0]} style={{ pointerEvents: "none" }}>
          <div ref={pista} className="pista-vaso" />
        </Html>
      </group>
      <mesh ref={chorro} position={[xBoca, Y + 3.15, zBoca]}>
        <primitive object={geos.chorro} attach="geometry" />
        <meshStandardMaterial color="#8fd3ff" transparent opacity={0.7} roughness={0.05} emissive="#2a6fa0" emissiveIntensity={0.4} />
      </mesh>
    </group>
  );
}

/** Modo noche: luciérnagas y el resplandor del camino. */
function Noche() {
  const N = 140;
  const ref = useRef<THREE.Points>(null);
  const resplandor = useRef<THREE.Mesh>(null);
  const { geo, semillas } = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
    const r = azar(17);
    const semillas = Array.from({ length: N }, () => ({ x: (r() * 2 - 1) * 32, z: (r() * 2 - 1) * 25, y: 10.5 + r() * 16, f: r() * 10, v: 0.3 + r() * 0.6 }));
    return { geo, semillas };
  }, []);
  const mat = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: new THREE.Color(2.2, 2.6, 0.9),
        size: 0.55,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        map: (() => {
          const c = document.createElement("canvas");
          c.width = c.height = 64;
          const g = c.getContext("2d")!;
          const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
          gr.addColorStop(0, "rgba(255,255,255,1)");
          gr.addColorStop(0.3, "rgba(255,255,255,0.5)");
          gr.addColorStop(1, "rgba(255,255,255,0)");
          g.fillStyle = gr;
          g.fillRect(0, 0, 64, 64);
          return new THREE.CanvasTexture(c);
        })(),
      }),
    [],
  );
  useFrame(({ clock }) => {
    const n = smoothstep(0, 1, scrollState.build.noche);
    if (ref.current) ref.current.visible = n > 0.01;
    if (resplandor.current) {
      resplandor.current.visible = n > 0.01;
      (resplandor.current.material as THREE.MeshBasicMaterial).opacity = 0.35 * n;
    }
    if (n <= 0.01) return;
    const t = clock.elapsedTime;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    semillas.forEach((s, i) => {
      pos.setXYZ(i, s.x + Math.sin(t * s.v + s.f) * 2, s.y + Math.sin(t * s.v * 1.3 + s.f * 2) * 1.2, s.z + Math.cos(t * s.v * 0.8 + s.f) * 2);
    });
    pos.needsUpdate = true;
    // parpadeo global suave
    mat.opacity = n * (0.65 + Math.sin(t * 3.1) * 0.15);
  });
  return (
    <group>
      <points ref={ref} geometry={geo} material={mat} frustumCulled={false} />
      <mesh ref={resplandor} rotation-x={-Math.PI / 2} position={[0, Y + 0.3, (CAMINO.zAtras + CAMINO.zFrente) / 2]}>
        <planeGeometry args={[CAJA.ancho - 1, CAMINO.zFrente - CAMINO.zAtras + 3]} />
        <meshBasicMaterial color="#ffe2a8" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function Efectos({ servo }: { servo: React.RefObject<THREE.Group | null> }) {
  return (
    <>
      <AguaRiego />
      <Fuego />
      <AguaBebedero servo={servo} />
      <Noche />
    </>
  );
}
