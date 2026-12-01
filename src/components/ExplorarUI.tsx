import { useEffect } from "react";
import gsap from "gsap";
import { SISTEMAS } from "../config/maqueta";
import { indiceDe } from "../content/sections";
import { useEstado } from "../data/hooks";
import { categoriaAQI, haceCuanto } from "../data/transform";
import { useSceneStore } from "../state/sceneStore";
import { PIEZAS } from "../three/Explorar";

/** Botón fijo para entrar al modo libre. Se oculta en el dashboard y el cierre. */
export function BotonExplorar() {
  const explorar = useSceneStore((s) => s.explorar);
  const setExplorar = useSceneStore((s) => s.setExplorar);
  const activa = useSceneStore((s) => s.seccionActiva);
  const visible = !explorar && activa < indiceDe("dashboard");
  // En el tablero el logo fijo se esconde en celular (el tablero trae el suyo)
  useEffect(() => {
    document.documentElement.classList.toggle("en-tablero", activa >= indiceDe("dashboard"));
  }, [activa]);
  return (
    <button type="button" className={`boton-explorar ${visible ? "es-visible" : ""}`} onClick={() => setExplorar(true)} tabIndex={visible ? 0 : -1} aria-hidden={!visible}>
      <span aria-hidden="true">⟲</span> <span className="boton-explorar__largo">Explorar la maqueta en 3D</span><span className="boton-explorar__corto">Explorar 3D</span>
    </button>
  );
}

/** Lectura en vivo (o de muestra) del sistema de una pieza. */
function useLectura(sistema: string): string | null {
  const { data: e } = useEstado();
  if (!e) return null;
  switch (sistema) {
    case "riego":
      return e.riego.humedad_pct != null ? `${Math.round(e.riego.humedad_pct)} % de humedad · ${haceCuanto(e.riego.lectura)}` : null;
    case "luz":
      return e.luz.valor_adc != null ? `Luz ${e.luz.valor_adc} / 1023 · ${haceCuanto(e.luz.lectura)}` : null;
    case "aire":
      return e.aire.aqi != null ? `AQI ${e.aire.aqi} · ${e.aire.calidad ?? categoriaAQI(e.aire.aqi).nombre} · ${haceCuanto(e.aire.lectura)}` : null;
    case "fuego":
      return `${e.fuego.flama ? "Flama detectada" : "Sin flama"} · ${haceCuanto(e.fuego.lectura)}`;
    case "bebedero":
      return `${e.bebedero.vaso ? "Vaso detectado" : "Esperando vaso"} · ${haceCuanto(e.bebedero.lectura)}`;
  }
  return null;
}

function irASeccion(id: string) {
  useSceneStore.getState().setExplorar(false);
  // espera a que se libere el scroll
  requestAnimationFrame(() => {
    const el = document.querySelectorAll<HTMLElement>("[data-seccion]")[indiceDe(id)];
    if (!el) return;
    const destino = el.offsetTop + el.offsetHeight * 0.3;
    if (useSceneStore.getState().movimientoReducido) window.scrollTo({ top: destino });
    else gsap.to(window, { scrollTo: destino, duration: 1.4, ease: "power2.inOut" });
  });
}

function Detalle({ id }: { id: string }) {
  const p = PIEZAS.find((x) => x.id === id);
  const s = SISTEMAS.find((x) => x.id === p?.sistema);
  const lectura = useLectura(p?.sistema ?? "");
  const setPieza = useSceneStore((st) => st.setPieza);
  if (!p || !s) return null;
  return (
    <aside className="explorar__detalle" aria-live="polite">
      <button type="button" className="explorar__cerrar-detalle" onClick={() => setPieza(null)} aria-label="Cerrar">
        ×
      </button>
      <p className="tarjeta__kicker">
        Sistema {s.numero} de 5 · {s.nombre}
      </p>
      <h2>{p.nombre}</h2>
      <p className="explorar__cadena">
        {s.sensor} → NodeMCU {s.nodeMcu} → {s.actuador}
      </p>
      {lectura && <p className="explorar__lectura">{lectura}</p>}
      <button type="button" className="panel__boton" onClick={() => irASeccion(s.id)}>
        Ver cómo funciona →
      </button>
    </aside>
  );
}

/** Interfaz del modo libre: instrucciones, interruptores (noche, etiquetas, abrir la caja) y detalle de la pieza. */
export function ExplorarUI() {
  const explorar = useSceneStore((s) => s.explorar);
  const noche = useSceneStore((s) => s.explorarNoche);
  const etiquetas = useSceneStore((s) => s.explorarEtiquetas);
  const abierta = useSceneStore((s) => s.explorarAbierta);
  const pieza = useSceneStore((s) => s.pieza);
  const setExplorar = useSceneStore((s) => s.setExplorar);
  const set = useSceneStore((s) => s.setExplorarOpcion);

  // Bloquea el scroll de la página mientras se explora; Esc para salir
  useEffect(() => {
    if (!explorar) return;
    const html = document.documentElement;
    const y = window.scrollY;
    html.classList.add("explorando");
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExplorar(false);
    };
    window.addEventListener("keydown", tecla);
    return () => {
      html.classList.remove("explorando");
      window.scrollTo(0, y);
      window.removeEventListener("keydown", tecla);
    };
  }, [explorar, setExplorar]);

  if (!explorar) return null;
  return (
    <div className="explorar" role="region" aria-label="Explorar la maqueta en 3D">
      <header className="explorar__cabeza">
        <div>
          <p className="explorar__marca">
            ECO<span className="lima">MONITOR</span>
          </p>
          <p className="explorar__sub">Maqueta 60 × 45 cm · toca una etiqueta para ver su sistema</p>
        </div>
        <p className="explorar__ayuda">
          Arrastra para girar · Rueda o pellizco para zoom
          <br />
          Clic derecho (o dos dedos) para mover
        </p>
      </header>
      {pieza && <Detalle id={pieza} />}
      <nav className="explorar__barra" aria-label="Opciones de la vista">
        <button type="button" className={`interruptor ${noche ? "es-activo" : ""}`} aria-pressed={noche} onClick={() => set("explorarNoche", !noche)}>
          {noche ? "☾ Noche" : "☀ Día"}
        </button>
        <button type="button" className={`interruptor ${etiquetas ? "es-activo" : ""}`} aria-pressed={etiquetas} onClick={() => set("explorarEtiquetas", !etiquetas)}>
          Etiquetas
        </button>
        <button type="button" className={`interruptor ${abierta ? "es-activo" : ""}`} aria-pressed={abierta} onClick={() => set("explorarAbierta", !abierta)}>
          Ver electrónica
        </button>
        <button type="button" className="interruptor interruptor--salir" onClick={() => setExplorar(false)}>
          Salir ✕
        </button>
      </nav>
    </div>
  );
}
