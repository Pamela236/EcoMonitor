import gsap from "gsap";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { CAPITULOS, SECCIONES } from "../content/sections";
import { useSceneStore } from "../state/sceneStore";

gsap.registerPlugin(ScrollToPlugin);

/** Indicador lateral: un punto por capítulo, clicable. */
export function ProgressNav() {
  const activa = useSceneStore((s) => s.seccionActiva);
  const reducido = useSceneStore((s) => s.movimientoReducido);
  const capActivo = SECCIONES[activa]?.capitulo;

  const ir = (indice: number) => {
    const el = document.querySelector<HTMLElement>(`[data-seccion="${indice}"]`);
    if (!el) return;
    if (reducido) window.scrollTo({ top: el.offsetTop });
    else gsap.to(window, { scrollTo: el.offsetTop, duration: 1.6, ease: "power2.inOut" });
  };

  return (
    <nav className="progreso" aria-label="Secciones">
      <ol>
        {CAPITULOS.map((c) => (
          <li key={c.capitulo}>
            <button
              type="button"
              className={`progreso__punto ${c.capitulo === capActivo ? "es-activo" : ""}`}
              aria-current={c.capitulo === capActivo ? "step" : undefined}
              onClick={() => ir(c.primera)}
            >
              <span className="progreso__etiqueta">{c.etiqueta}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
