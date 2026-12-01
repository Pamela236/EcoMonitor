import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { easing } from "maath";
import * as THREE from "three";
import { SECCIONES, TOTAL_SECCIONES, tomasDeCamara } from "../content/sections";
import { scrollState } from "../scroll/scrollState";
import { camaraReducida, uDeTiempos } from "../scroll/cameraMath";
import { useSceneStore } from "../state/sceneStore";

const ES_MOVIL = (w: number) => w < 768;
/** ?captura en la URL: la cámara llega sin amortiguar (solo para capturas automáticas). */
const CAPTURA = typeof location !== "undefined" && new URLSearchParams(location.search).has("captura");
const FOV_BASE = 38;
const ALTURA_MINIMA = 10.9; // superficie (9.2 cm) + ojos de un visitante a escala
const LIMITE_AZIMUT = 1.2; // radianes a cada lado
const LIMITE_POLAR = 0.45;

/** Desplazamiento del encuadre (fracción del ancho/alto) según de qué lado está la tarjeta. */
function offsetDeSeccion(i: number, movil: boolean): [number, number] {
  const s = SECCIONES[Math.min(SECCIONES.length - 1, Math.max(0, i))];
  if (s.id === "portada") return [0, movil ? -0.12 : -0.08]; // la maqueta baja un poco para dejar espacio al título
  if (s.id === "recorrido") return [0, 0]; // a nivel de visitante el encuadre va centrado
  if (movil) return [0, s.lado === "centro" ? 0 : s.sistema ? 0.2 : 0.14]; // modelo arriba, tarjeta abajo
  if (s.lado === "izquierda") return [-0.13, 0]; // tarjeta a la izquierda → modelo a la derecha
  if (s.lado === "derecha") return [0.13, 0];
  return [0, 0];
}

/**
 * Cámara sobre rieles: la posición y el punto al que mira recorren dos CatmullRomCurve3
 * según el scroll, amortiguadas con maath/easing.damp3. Encima se suman el parallax del mouse
 * y el giro por arrastre, que regresa solo a la toma cuando cambia la sección.
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const reducido = useSceneStore((s) => s.movimientoReducido);
  const seccionActiva = useSceneStore((s) => s.seccionActiva);
  const reloj = useRef(0);

  // Pantallas angostas (celular vertical): las tomas se alejan y el campo de visión se abre,
  // para que quepa lo mismo a lo ancho; los sistemas usan su toma propia de celular.
  const aspecto = size.width / size.height;
  const angosto = 1.45 / aspecto;
  const alejar = Math.min(1.45, Math.max(1, Math.pow(angosto, 0.35)));
  const movilCam = ES_MOVIL(size.width) && aspecto < 1;
  const { curvaPos, curvaMira, tiempos } = useMemo(() => {
    const tomas = tomasDeCamara(movilCam, alejar);
    return {
      curvaPos: new THREE.CatmullRomCurve3(tomas.map((t) => new THREE.Vector3(...t.pos)), false, "centripetal"),
      curvaMira: new THREE.CatmullRomCurve3(tomas.map((t) => new THREE.Vector3(...t.mira)), false, "centripetal"),
      tiempos: tomas.map((t) => t.t),
    };
  }, [movilCam, alejar]);

  const mira = useRef(new THREE.Vector3(...SECCIONES[0].camara.mira));
  const objPos = useRef(new THREE.Vector3());
  const objMira = useRef(new THREE.Vector3());
  const puntero = useRef({ x: 0, y: 0 });
  const offset = useRef({ x: 0, y: 0 });
  const giro = useRef({ azimut: 0, polar: 0 }); // giro aplicado (amortiguado)
  const inicial = useRef(true);
  const tmp = useMemo(() => ({ v: new THREE.Vector3(), eje: new THREE.Vector3(), q: new THREE.Quaternion() }), []);

  // Parallax con el mouse
  useEffect(() => {
    const mover = (e: PointerEvent) => {
      puntero.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      puntero.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", mover, { passive: true });
    return () => {
      window.removeEventListener("pointermove", mover);
      camera.clearViewOffset();
    };
  }, [camera]);

  // Giro por arrastre sobre el canvas (sin zoom con la rueda, para no romper el scroll)
  useEffect(() => {
    const el = gl.domElement;
    let arrastrando = false;
    let x0 = 0;
    let y0 = 0;
    const abajo = (e: PointerEvent) => {
      if (useSceneStore.getState().explorar) return;
      if (!SECCIONES[useSceneStore.getState().seccionActiva]?.girable) return;
      arrastrando = true;
      x0 = e.clientX;
      y0 = e.clientY;
      scrollState.giro.activo = true;
    };
    const mueve = (e: PointerEvent) => {
      if (!arrastrando) return;
      const g = scrollState.giro;
      g.azimut = THREE.MathUtils.clamp(g.azimut - (e.clientX - x0) * 0.006, -LIMITE_AZIMUT, LIMITE_AZIMUT);
      if (e.pointerType === "mouse") g.polar = THREE.MathUtils.clamp(g.polar - (e.clientY - y0) * 0.004, -LIMITE_POLAR, LIMITE_POLAR);
      x0 = e.clientX;
      y0 = e.clientY;
      useSceneStore.getState().marcarGiro();
    };
    const arriba = () => {
      arrastrando = false;
    };
    el.addEventListener("pointerdown", abajo);
    window.addEventListener("pointermove", mueve);
    window.addEventListener("pointerup", arriba);
    window.addEventListener("pointercancel", arriba);
    return () => {
      el.removeEventListener("pointerdown", abajo);
      window.removeEventListener("pointermove", mueve);
      window.removeEventListener("pointerup", arriba);
      window.removeEventListener("pointercancel", arriba);
    };
  }, [gl]);

  // Al cambiar de sección, la cámara regresa a su toma
  useEffect(() => {
    scrollState.giro.azimut = 0;
    scrollState.giro.polar = 0;
    scrollState.giro.activo = false;
  }, [seccionActiva]);

  useFrame((_, delta) => {
    // En el modo explorar manda OrbitControls; al salir, la cámara regresa amortiguada a su toma
    if (useSceneStore.getState().explorar) {
      if (camera.view?.enabled) {
        camera.clearViewOffset();
        offset.current = { x: 0, y: 0 };
      }
      return;
    }
    const dt = Math.min(delta, 0.1);
    const c = reducido ? camaraReducida(scrollState.seccion, TOTAL_SECCIONES) : scrollState.camara;
    const u = uDeTiempos(c, tiempos);
    curvaPos.getPoint(u, objPos.current);
    curvaMira.getPoint(u, objMira.current);

    // La curva puede "hundirse" un poco entre una toma alta y una a ras de suelo: nunca bajo la superficie
    objPos.current.y = Math.max(objPos.current.y, ALTURA_MINIMA);

    const enRecorrido = SECCIONES[Math.round(c)]?.id === "recorrido";
    const fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan((Math.tan(THREE.MathUtils.degToRad(FOV_BASE / 2)) * Math.max(1, angosto)) / alejar)), FOV_BASE, movilCam ? 66 : 72);
    if (Math.abs(camera.fov - fov) > 0.01) camera.fov = fov;

    // Portada: la maqueta gira despacio de un lado a otro mientras no se ha hecho scroll
    if (!reducido && !CAPTURA) {
      const peso = 1 - Math.min(1, Math.max(0, scrollState.seccion / 0.6));
      if (peso > 0) {
        const v = tmp.v.copy(objPos.current).sub(objMira.current);
        v.applyAxisAngle(THREE.Object3D.DEFAULT_UP, Math.sin(reloj.current * 0.12) * 0.45 * peso);
        objPos.current.copy(objMira.current).add(v);
      }
    }
    reloj.current += dt;

    // Giro por arrastre: rota la posición alrededor del punto al que se mira
    const g = giro.current;
    g.azimut += (scrollState.giro.azimut - g.azimut) * Math.min(1, dt * 6);
    g.polar += (scrollState.giro.polar - g.polar) * Math.min(1, dt * 6);
    if (Math.abs(g.azimut) > 1e-4 || Math.abs(g.polar) > 1e-4) {
      const v = tmp.v.copy(objPos.current).sub(objMira.current);
      v.applyAxisAngle(THREE.Object3D.DEFAULT_UP, g.azimut);
      tmp.eje.set(0, 1, 0).cross(v).normalize();
      v.applyAxisAngle(tmp.eje, g.polar);
      if (v.y < 3) v.y = 3; // nunca por debajo del suelo
      objPos.current.copy(objMira.current).add(v);
    }

    // Parallax sutil con el mouse (desactivado con movimiento reducido)
    if (!reducido) {
      const dist = objPos.current.distanceTo(objMira.current);
      const k = dist * 0.025;
      objPos.current.x += puntero.current.x * k;
      objPos.current.y += -puntero.current.y * k * 0.6;
    }

    if (inicial.current || CAPTURA) {
      camera.position.copy(objPos.current);
      mira.current.copy(objMira.current);
      inicial.current = false;
    } else {
      const suavizado = reducido ? 0.08 : enRecorrido ? 0.22 : 0.35;
      easing.damp3(camera.position, objPos.current, suavizado, dt);
      easing.damp3(mira.current, objMira.current, suavizado, dt);
    }
    camera.lookAt(mira.current);

    // Encuadre: interpola el desplazamiento entre la sección actual y la siguiente
    const movil = ES_MOVIL(size.width);
    const i = Math.floor(c);
    const f = c - i;
    const [ax, ay] = offsetDeSeccion(i, movil);
    const [bx, by] = offsetDeSeccion(i + 1, movil);
    const tx = ax + (bx - ax) * f;
    const ty = ay + (by - ay) * f;
    const k = CAPTURA ? 1 : Math.min(1, dt * 4);
    offset.current.x += (tx - offset.current.x) * k;
    offset.current.y += (ty - offset.current.y) * k;
    const w = size.width;
    const h = size.height;
    // setViewOffset: mover la ventana a la izquierda (x negativo) desplaza el modelo a la derecha
    camera.setViewOffset(w, h, offset.current.x * w, offset.current.y * h, w, h);
    camera.updateProjectionMatrix();
  });

  return null;
}
