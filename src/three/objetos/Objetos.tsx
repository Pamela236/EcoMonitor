import { useMemo, useRef } from "react";
import { useFrame, type ThreeElements } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { useEstado } from "../../data/hooks";
import { CAJA, LDR, OBJETOS } from "../../config/maqueta";
import { categoriaAQI } from "../../data/muestra";
import { scrollState } from "../../scroll/scrollState";
import { smoothstep } from "../../scroll/cameraMath";
import { MAT } from "../materials/pla";
import { azar, crecer } from "../util";
import { crearLCD } from "./LCD";

const Y = CAJA.superficieY;

/** Un objeto que "crece" desde la base con rebote cuando build.objetos avanza. */
function Crece({ retraso, children, ...props }: { retraso: number; children: React.ReactNode } & ThreeElements["group"]) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!ref.current) return;
    const s = crecer(scrollState.build.objetos, retraso);
    ref.current.scale.set(Math.max(0.001, 0.6 + 0.4 * s), Math.max(0.001, s), Math.max(0.001, 0.6 + 0.4 * s));
    ref.current.visible = s > 0.01;
  });
  return (
    <group ref={ref} {...props}>
      {children}
    </group>
  );
}

const sombra = { castShadow: true, receiveShadow: true } as const;

/** Enredadera: tallos rojizos que suben en espiral por el poste y se extienden bajo el techo, con hojas de corazón. */
function Enredadera({ x }: { x: number }) {
  const datos = useMemo(() => {
    const r = azar(29);
    const R = (a: number, b: number) => a + r() * (b - a);
    const tallos: THREE.CatmullRomCurve3[] = [];
    const hojas: THREE.Matrix4[] = [];
    const colores: THREE.Color[] = [];
    const m = new THREE.Matrix4();
    const hoja = (p: THREE.Vector3, fuera: THREE.Vector3, k: number) => {
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), fuera.clone().add(new THREE.Vector3(R(-0.4, 0.4), R(-0.6, 0.2), R(-0.4, 0.4))).normalize());
      q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), R(-0.6, 0.6) + Math.PI));
      hojas.push(m.compose(p.clone().addScaledVector(fuera, 0.25), q, new THREE.Vector3(k, k, k)).clone());
      colores.push(new THREE.Color().setHSL(R(0.2, 0.27), R(0.55, 0.7), R(0.38, 0.52)));
    };
    // tres tallos en espiral alrededor del poste (2.2 cm de ancho)
    for (let t = 0; t < 3; t++) {
      const pts: THREE.Vector3[] = [];
      const fase = (t / 3) * Math.PI * 2;
      const vueltas = R(2.2, 3);
      const alto = R(10.5, 12.2);
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        const a = fase + u * vueltas * Math.PI * 2;
        const rad = 1.3 + Math.sin(u * 17 + t) * 0.08;
        pts.push(new THREE.Vector3(x + Math.cos(a) * rad, u * alto, Math.sin(a) * rad));
      }
      tallos.push(new THREE.CatmullRomCurve3(pts));
      for (let i = 0; i < 46; i++) {
        const u = R(0.03, 1);
        const p = tallos[tallos.length - 1].getPoint(u);
        const fuera = new THREE.Vector3(p.x - x, 0, p.z).normalize();
        hoja(p, fuera, R(0.6, 1.1));
      }
    }
    // guías que se extienden bajo el techo y cuelgan un poco
    for (let t = 0; t < 4; t++) {
      const lado = t % 2 === 0 ? -1 : 1;
      const pts = [new THREE.Vector3(x + R(-0.8, 0.8), 11.6, R(-1.2, 1.2))];
      const largo = R(3, 6);
      for (let i = 1; i <= 6; i++) {
        const u = i / 6;
        pts.push(new THREE.Vector3(x + lado * u * largo, 11.7 - Math.sin(u * Math.PI) * R(0.3, 1.4) - (t > 1 ? u * u * 3 : 0), R(-1.5, 1.5)));
      }
      const c = new THREE.CatmullRomCurve3(pts);
      tallos.push(c);
      for (let i = 0; i < 16; i++) {
        const p = c.getPoint(R(0.1, 1));
        hoja(p, new THREE.Vector3(R(-1, 1), R(-0.5, 0.5), R(-0.2, 1)).normalize(), R(0.55, 0.95));
      }
    }
    // hoja de corazón
    const forma = new THREE.Shape();
    forma.moveTo(0, -0.6);
    forma.bezierCurveTo(0.55, -0.15, 0.6, 0.45, 0.25, 0.55);
    forma.bezierCurveTo(0.08, 0.6, 0, 0.45, 0, 0.35);
    forma.bezierCurveTo(0, 0.45, -0.08, 0.6, -0.25, 0.55);
    forma.bezierCurveTo(-0.6, 0.45, -0.55, -0.15, 0, -0.6);
    return { tallos, hojas, colores, geoHoja: new THREE.ShapeGeometry(forma, 5) };
  }, [x]);
  return (
    <group>
      {datos.tallos.map((c, i) => (
        <mesh key={i} castShadow>
          <tubeGeometry args={[c, 80, 0.07, 4, false]} />
          <meshStandardMaterial color="#8a4a36" roughness={0.6} />
        </mesh>
      ))}
      <instancedMesh
        args={[datos.geoHoja, undefined, datos.hojas.length]}
        castShadow
        ref={(mesh) => {
          if (!mesh || mesh.userData.listo) return;
          datos.hojas.forEach((h, i) => {
            mesh.setMatrixAt(i, h);
            mesh.setColorAt(i, datos.colores[i]);
          });
          mesh.instanceMatrix.needsUpdate = true;
          mesh.computeBoundingSphere();
          mesh.userData.listo = true;
        }}
      >
        <meshStandardMaterial side={THREE.DoubleSide} roughness={0.55} />
      </instancedMesh>
    </group>
  );
}

/**
 * Letrero de calidad del aire: dos postes terracota con esquinas redondeadas, techo con moldura,
 * barra verde, marco con la LCD 16×2 (8.6 cm, como el módulo real), MQ-135 en el poste izquierdo y una enredadera en el derecho.
 */
function Letrero({ aqiRef }: { aqiRef: React.MutableRefObject<number> }) {
  const lcd = useMemo(() => crearLCD(), []);
  const matLCD = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#0a1430", emissive: "#ffffff", emissiveMap: lcd.textura, emissiveIntensity: 1.5, roughness: 0.25, toneMapped: false }),
    [lcd],
  );
  useFrame(() => {
    const aqi = Math.round(aqiRef.current);
    lcd.escribir(`Calidad:${categoriaAQI(aqi).nombre}`, `AQI: ${aqi}`);
  });
  const [x, z] = OBJETOS.letrero.pos;
  return (
    <group position={[x, Y, z]}>
      {[-6.5, 6.5].map((px) => (
        <RoundedBox key={px} args={[2.2, 12, 2.2]} radius={0.25} smoothness={3} position={[px, 6, 0]} material={MAT.terracota} {...sombra} />
      ))}
      <RoundedBox args={[19.5, 1.1, 4.4]} radius={0.3} smoothness={3} position={[0, 12.4, 0]} material={MAT.terracota} {...sombra} />
      <RoundedBox args={[18.4, 0.5, 3.6]} radius={0.2} smoothness={3} position={[0, 13.15, 0]} material={MAT.terracotaClara} {...sombra} />
      <mesh position={[0, 8.1, 0]} material={MAT.terracota} {...sombra}>
        <boxGeometry args={[10.8, 3.9, 1.4]} />
      </mesh>
      <mesh position={[0, 10.6, 0]} {...sombra}>
        <boxGeometry args={[9.8, 0.5, 1]} />
        <meshStandardMaterial color="#2f6b3f" roughness={0.7} />
      </mesh>
      <mesh position={[0, 8.1, 0.72]} material={matLCD}>
        <planeGeometry args={[8.6, 2.2]} />
      </mesh>
      {/* sensor de gas MQ-135 en el poste izquierdo: placa azul con la malla metálica */}
      <group position={[-6.5, 5.2, 1.2]}>
        <mesh material={MAT.pcbAzul} castShadow>
          <boxGeometry args={[1.6, 2.2, 0.12]} />
        </mesh>
        <mesh position={[0, 0.25, 0.32]} rotation-x={Math.PI / 2} castShadow>
          <cylinderGeometry args={[0.55, 0.55, 0.55, 20]} />
          <meshStandardMaterial color="#b9bcc0" metalness={0.8} roughness={0.45} />
        </mesh>
      </group>
      {/* enredadera que sube por el poste derecho */}
      <Enredadera x={6.5} />
    </group>
  );
}

/** Bebedero: cubo blanco impreso con esquinas redondeadas, orificio arriba, abertura al frente, servo y boquilla. */
function Bebedero({ servoRef }: { servoRef: React.RefObject<THREE.Group | null> }) {
  const { lado, pos } = OBJETOS.bebedero;
  return (
    <group position={[pos[0], Y, pos[1]]} rotation-y={OBJETOS.bebedero.rot}>
      <RoundedBox args={[lado, 8.2, lado]} radius={1.2} smoothness={5} position={[0, 4.1, 0]} material={MAT.blanco} {...sombra} />
      <mesh position={[1.5, 8.21, -1.2]} rotation-x={-Math.PI / 2} material={MAT.negro}>
        <circleGeometry args={[0.95, 24]} />
      </mesh>
      {/* abertura al frente */}
      <mesh position={[-0.5, 1.3, 4.2]} material={MAT.negro}>
        <boxGeometry args={[2.8, 2.6, 0.2]} />
      </mesh>
      {/* sensor infrarrojo que detecta el vaso */}
      <group position={[2.3, 1.7, 4.3]}>
        <mesh material={MAT.negro}>
          <boxGeometry args={[1.6, 0.6, 0.25]} />
        </mesh>
        {[-0.4, 0.4].map((px) => (
          <mesh key={px} position={[px, 0, 0.16]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.18, 0.18, 0.12, 12]} />
            <meshStandardMaterial color={px < 0 ? "#2a2a3a" : "#e8e8f0"} roughness={0.3} />
          </mesh>
        ))}
      </group>
      {/* servomotor con su brazo */}
      <mesh position={[2.3, 3.4, 4.6]} material={MAT.servo} castShadow>
        <boxGeometry args={[2.3, 1.2, 1.1]} />
      </mesh>
      <group ref={servoRef} position={[-0.5, 1.8, 4.45]}>
        <mesh position={[0, 0.9, 0]} castShadow>
          <boxGeometry args={[0.4, 2.2, 0.3]} />
          <meshStandardMaterial color="#f2f2f2" roughness={0.5} />
        </mesh>
      </group>
      {/* boquilla */}
      <mesh position={[-0.5, 3.2, 4.6]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.25, 0.25, 1.2, 10]} />
        <meshStandardMaterial color="#cfd3d6" metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  );
}

/** Alerta de fuego: postes terracota, buzzer en un poste, placa azul del sensor de flama con su LED IR y cables. */
function AlertaFuego() {
  const [x, z] = OBJETOS.fuego.pos;
  const cables = useMemo(
    () =>
      (
        [
          ["#d33", 0],
          ["#e8c21c", 0.3],
          ["#2a62d8", 0.6],
        ] as const
      ).map(([color, o]) => ({
        color,
        curva: new THREE.CatmullRomCurve3([new THREE.Vector3(-0.4, 3.6, 0.8 + o), new THREE.Vector3(-1.4, 2, 1.8 + o), new THREE.Vector3(-1.2, 0.2, 2 + o)]),
      })),
    [],
  );
  return (
    <group position={[x, Y, z]}>
      <RoundedBox args={[1.6, 3.2, 1.2]} radius={0.15} smoothness={2} position={[-1.8, 1.6, -0.6]} material={MAT.terracota} {...sombra} />
      <mesh position={[-1.8, 3.0, -0.2]} rotation-x={Math.PI / 2 - 0.3} material={MAT.negro} castShadow>
        <cylinderGeometry args={[0.75, 0.75, 0.9, 20]} />
      </mesh>
      <RoundedBox args={[1.3, 3.6, 1.2]} radius={0.15} smoothness={2} position={[1.4, 1.8, 1.4]} material={MAT.terracota} {...sombra} />
      <mesh position={[1.6, 3.7, 0.2]} rotation={[0, 0.55, 0.28]} material={MAT.pcbAzul} castShadow>
        <boxGeometry args={[4.4, 0.25, 1.45]} />
      </mesh>
      <mesh position={[3.9, 4.35, -1.1]} rotation-z={Math.PI / 2} material={MAT.negro}>
        <cylinderGeometry args={[0.28, 0.28, 1.1, 12]} />
      </mesh>
      <mesh position={[1.2, 3.95, 0.4]}>
        <boxGeometry args={[0.7, 0.5, 0.5]} />
        <meshStandardMaterial color="#1e7cf0" roughness={0.5} />
      </mesh>
      {cables.map((c) => (
        <mesh key={c.color}>
          <tubeGeometry args={[c.curva, 12, 0.1, 5, false]} />
          <meshStandardMaterial color={c.color} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

/** Riego: cable amarillo en arco sobre el pasto y manguera transparente. */
function Riego() {
  const { cable, manguera } = useMemo(
    () => ({
      cable: new THREE.CatmullRomCurve3([new THREE.Vector3(-4, 0.2, -2), new THREE.Vector3(-2.5, 1.4, -1.8), new THREE.Vector3(0, 1.1, -0.4), new THREE.Vector3(2.4, 0.2, 0.6)]),
      manguera: new THREE.CatmullRomCurve3([new THREE.Vector3(-3.5, 0.3, 0), new THREE.Vector3(-1, 0.4, 0.4), new THREE.Vector3(1.6, 0.35, 1.2)]),
    }),
    [],
  );
  return (
    <group position={[-18, Y, -11]}>
      {/* sensor de humedad: enterrado; solo asoman las patitas de la horquilla y su cabeza negra */}
      <group position={[2.6, 0, 0.6]} rotation-y={-0.4}>
        {[-0.32, 0.32].map((px) => (
          <mesh key={px} position={[px, 0.35, 0]} castShadow>
            <boxGeometry args={[0.26, 0.7, 0.05]} />
            <meshStandardMaterial color="#b7a94e" metalness={0.5} roughness={0.4} />
          </mesh>
        ))}
        <mesh position={[0, 0.85, 0]} material={MAT.negro} castShadow>
          <boxGeometry args={[1.05, 0.4, 0.08]} />
        </mesh>
        <mesh position={[0, 1.15, 0.02]} material={MAT.negro}>
          <boxGeometry args={[0.35, 0.3, 0.25]} />
        </mesh>
      </group>
      <mesh castShadow>
        <tubeGeometry args={[cable, 30, 0.12, 6, false]} />
        <meshStandardMaterial color="#f0b21e" roughness={0.4} />
      </mesh>
      <mesh>
        <tubeGeometry args={[manguera, 20, 0.32, 10, false]} />
        <meshPhysicalMaterial color="#e8f4f6" roughness={0.15} transmission={0.5} thickness={0.3} transparent opacity={0.7} />
      </mesh>
    </group>
  );
}

/** Pozo circular: base oscura y tres hileras de piedras grandes. */
function Pozo() {
  const { piedras, colores } = useMemo(() => {
    const r = azar(71);
    const tonos = ["#c99b5e", "#b5844a", "#d8b07a", "#a87c47", "#8f6a3f"].map((h) => new THREE.Color(h));
    const m = new THREE.Matrix4();
    const piedras: THREE.Matrix4[] = [];
    const colores: THREE.Color[] = [];
    for (let l = 0; l < 3; l++)
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + l * 0.2;
        const s = 0.55 + r() * 0.25;
        m.compose(
          new THREE.Vector3(Math.cos(a) * 2.7, 0.45 + l * 0.85, Math.sin(a) * 2.7),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 3, r() * 3, 0)),
          new THREE.Vector3(1.2 * s, 0.8 * s, s),
        );
        piedras.push(m.clone());
        colores.push(tonos[Math.floor(r() * tonos.length)].clone());
      }
    return { piedras, colores };
  }, []);
  const [x, z] = OBJETOS.pozo.pos;
  return (
    <group position={[x, Y, z]}>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[2.3, 2.3, 0.4, 20]} />
        <meshStandardMaterial color="#2e2118" roughness={1} />
      </mesh>
      {/* leña cruzada dentro de la fogata */}
      {[0, 1.05, 2.1].map((a) => (
        <mesh key={a} position={[0, 0.85, 0]} rotation={[0.25, a, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.22, 0.26, 3.2, 8]} />
          <meshStandardMaterial color="#3b2416" roughness={0.95} />
        </mesh>
      ))}
      <instancedMesh
        args={[undefined, undefined, piedras.length]}
        castShadow
        receiveShadow
        ref={(mesh) => {
          if (mesh && !mesh.userData.listo) {
            piedras.forEach((p, i) => {
              mesh.setMatrixAt(i, p);
              mesh.setColorAt(i, colores[i]);
            });
            mesh.instanceMatrix.needsUpdate = true;
            mesh.computeBoundingSphere();
            mesh.userData.listo = true;
          }
        }}
      >
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.6} />
      </instancedMesh>
    </group>
  );
}

/** Sensor LDR junto al camino (sistema de iluminación). */
function SensorLDR() {
  return (
    <group position={[LDR.pos[0], Y, LDR.pos[1]]}>
      <mesh position={[0, 0.5, 0]} material={MAT.pcbAzul} castShadow>
        <boxGeometry args={[1.4, 0.12, 0.9]} />
      </mesh>
      <mesh position={[0.3, 0.68, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.22, 0.18, 16]} />
        <meshStandardMaterial color="#d24a3a" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.25, 0]} material={MAT.negro}>
        <boxGeometry args={[0.2, 0.5, 0.2]} />
      </mesh>
    </group>
  );
}

export interface RefsObjetos {
  aqi: React.MutableRefObject<number>;
  servo: React.RefObject<THREE.Group | null>;
}

/** Todos los objetos impresos en 3D y la electrónica visible sobre el parque. */
export function Objetos({ refs }: { refs: RefsObjetos }) {
  const o = OBJETOS;
  return (
    <group name="objetos">
      <Crece retraso={0}>
        <Letrero aqiRef={refs.aqi} />
      </Crece>
      <Crece retraso={0.25}>
        <Bebedero servoRef={refs.servo} />
      </Crece>
      <Crece retraso={0.45}>
        <AlertaFuego />
      </Crece>
      <Crece retraso={0.55}>
        <Riego />
        <SensorLDR />
        <Pozo />
      </Crece>
      <Crece retraso={0.7} position={[o.disco.pos[0], Y, o.disco.pos[1]]}>
        <mesh position={[0, 0.25, 0]} material={MAT.terracota} castShadow receiveShadow>
          <cylinderGeometry args={[o.disco.radio, o.disco.radio, 0.5, 28]} />
        </mesh>
      </Crece>
      <Crece retraso={0.8} position={[o.tubo.pos[0], Y, o.tubo.pos[1]]}>
        <mesh position={[0, 1.3, 0]} castShadow>
          <cylinderGeometry args={[o.tubo.radio, o.tubo.radio, 2.8, 20, 1, true]} />
          <meshPhysicalMaterial color="#c9773f" roughness={0.45} clearcoat={0.25} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 2.4, 0]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.85, 20]} />
          <meshStandardMaterial color="#3b2012" roughness={1} />
        </mesh>
      </Crece>
    </group>
  );
}

/** Valor del AQI en la LCD: el dato real (muestra por ahora) y, en la sección del aire, sube hasta "Mala". */
export function useAQIAnimado(aqiInicial: number) {
  const ref = useRef(aqiInicial);
  const { data } = useEstado();
  const objetivo = data?.aire.aqi ?? aqiInicial;
  // La pantalla muestra la última lectura real del MQ-135; cuando cambia, el número "cuenta" hasta el nuevo valor
  useFrame((_, dt) => {
    ref.current += (objetivo - ref.current) * Math.min(1, dt * 2.5);
  });
  return ref;
}
