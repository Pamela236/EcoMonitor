import { useEffect, useRef, useState } from "react";
import { Experience } from "./three/Experience";
import { Sections } from "./components/Sections";
import { ProgressNav } from "./components/ProgressNav";
import { Loader } from "./components/Loader";
import { AvisoGiro, FotoEscaneo } from "./components/Superposiciones";
import { BotonExplorar, ExplorarUI } from "./components/ExplorarUI";
import { FotoRespaldo, LimiteError, soportaWebGL } from "./components/WebGLFallback";
import { useScrollTimeline } from "./scroll/useScrollTimeline";
import { useSceneStore } from "./state/sceneStore";

export default function App() {
  const contenedor = useRef<HTMLElement>(null);
  const [webgl, setWebgl] = useState(soportaWebGL);
  const [escenaLista, setEscenaLista] = useState(!webgl);
  const reducido = useSceneStore((s) => s.movimientoReducido);
  const setReducido = useSceneStore((s) => s.setMovimientoReducido);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducido(mq.matches);
    const cambio = () => setReducido(mq.matches);
    mq.addEventListener("change", cambio);
    return () => mq.removeEventListener("change", cambio);
  }, [setReducido]);

  useScrollTimeline(contenedor, reducido);

  // Enlaces como /#datos (desde la página de tablas): el navegador no encuentra el ancla porque React
  // pinta después de cargar, así que bajamos a mano cuando la escena ya está lista.
  useEffect(() => {
    if (!escenaLista) return;
    const id = decodeURIComponent(window.location.hash.slice(1));
    const el = id ? document.getElementById(id) : null;
    if (!el) return;
    const raf = requestAnimationFrame(() => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY }));
    return () => cancelAnimationFrame(raf);
  }, [escenaLista]);

  return (
    <>
      <Loader escenaLista={escenaLista} />
      <div className="lienzo">
        {webgl ? (
          <LimiteError>
            <Experience
              onListo={() => setEscenaLista(true)}
              onPerdido={() => {
                setWebgl(false);
                setEscenaLista(true);
              }}
            />
          </LimiteError>
        ) : (
          <FotoRespaldo />
        )}
      </div>
      <a className="marca-fija" href="#portada" aria-label="EcoMonitor, volver al inicio">
        <img src={import.meta.env.BASE_URL + "marca/logo.png"} alt="" width={120} height={37} />
      </a>
      <FotoEscaneo />
      <AvisoGiro />
      <BotonExplorar />
      <ExplorarUI />
      <ProgressNav />
      <Sections ref={contenedor} />
    </>
  );
}
