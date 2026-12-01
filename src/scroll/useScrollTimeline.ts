import { useLayoutEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { RETENCIONES, SECCIONES, TOTAL_SECCIONES, indiceDe } from "../content/sections";
import { useSceneStore } from "../state/sceneStore";
import { scrollState } from "./scrollState";
import { camaraDesdeSeccion } from "./cameraMath";

gsap.registerPlugin(ScrollTrigger);

/**
 * Conecta el scroll con la escena:
 *  1. Un ScrollTrigger global calcula en qué sección vamos (scrollState.seccion / camara).
 *  2. Líneas de tiempo con scrub: foto real → 3D, vista explotada y modo noche.
 *  3. El progreso local de cada sistema alimenta sus micro-animaciones.
 *  4. Cada tarjeta entra y sale con fade + desplazamiento, coordinada con su sección.
 */
export function useScrollTimeline(contenedor: React.RefObject<HTMLElement | null>, reducido: boolean) {
  useLayoutEffect(() => {
    const root = contenedor.current;
    if (!root) return;
    scrollState.movimientoReducido = reducido;
    const secciones = Array.from(root.querySelectorAll<HTMLElement>("[data-seccion]"));
    const sec = (id: string) => secciones[indiceDe(id)];
    const b = scrollState.build;
    const scrub = reducido ? true : 1;

    const ctx = gsap.context(() => {
      // 1. Progreso global → sección continua
      ScrollTrigger.create({
        trigger: root,
        start: "top top",
        end: "bottom bottom",
        onUpdate: () => {
          const y = window.scrollY;
          let s = 0;
          for (let i = 0; i < secciones.length; i++) {
            const el = secciones[i];
            if (y >= el.offsetTop) s = i + Math.min(1, (y - el.offsetTop) / el.offsetHeight);
          }
          scrollState.seccion = s;
          scrollState.camara = camaraDesdeSeccion(s, TOTAL_SECCIONES, RETENCIONES);
          const store = useSceneStore.getState();
          store.setSeccionActiva(Math.min(TOTAL_SECCIONES - 1, Math.floor(s + 0.35)));
          store.setProgreso(Math.round((s / (TOTAL_SECCIONES - 1)) * 100) / 100);
        },
      });

      // 2b. Foto real a pantalla completa → línea de escaneo que revela el 3D
      const foto = document.querySelector<HTMLElement>("[data-foto-escaneo]");
      const imagen = foto?.querySelector<HTMLElement>("img");
      const linea = foto?.querySelector<HTMLElement>("[data-linea]");
      if (foto && imagen && linea) {
        gsap
          .timeline({ scrollTrigger: { trigger: sec("fisico-digital"), start: "top 60%", end: "75% top", scrub } })
          .fromTo(foto, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.18, ease: "power1.out" })
          .to({}, { duration: 0.12 })
          .fromTo(imagen, { clipPath: "inset(0% 0 0 0)" }, { clipPath: "inset(100% 0 0 0)", duration: 0.55, ease: "none" }, ">")
          .fromTo(linea, { top: "0%", autoAlpha: 1 }, { top: "100%", duration: 0.55, ease: "none" }, "<")
          .to(foto, { autoAlpha: 0, duration: 0.08 });
      }

      // 2d. Vista explotada y regreso; modo noche
      gsap
        .timeline({ defaults: { ease: "power2.inOut" }, scrollTrigger: { trigger: sec("explotada"), start: "top 60%", endTrigger: sec("noche"), end: "40% top", scrub } })
        .fromTo(b, { explotar: 0 }, { explotar: 1, duration: 0.35, immediateRender: false }, 0)
        .to(b, { explotar: 0, duration: 0.25 }, 0.62)
        .fromTo(b, { noche: 0 }, { noche: 1, duration: 0.3, ease: "sine.inOut", immediateRender: false }, 0.7);

      // 3. Progreso local de cada sistema
      SECCIONES.forEach((s, i) => {
        if (!s.sistema) return;
        const id = s.sistema;
        ScrollTrigger.create({
          trigger: secciones[i],
          start: "top 40%",
          end: "bottom 40%",
          onUpdate: (st) => {
            scrollState.sistemas[id] = st.progress;
          },
          onLeave: () => {
            scrollState.sistemas[id] = 0;
          },
          onLeaveBack: () => {
            scrollState.sistemas[id] = 0;
          },
        });
      });

      // 4. Tarjetas
      secciones.forEach((el, i) => {
        const tarjeta = el.querySelector<HTMLElement>("[data-tarjeta]");
        if (!tarjeta) return;
        if (i === 0) {
          gsap.to(tarjeta, { autoAlpha: 0, y: reducido ? 0 : -40, ease: "none", scrollTrigger: { trigger: el, start: "top top", end: "35% top", scrub: true } });
          const pista = el.querySelector<HTMLElement>("[data-pista]");
          if (pista) gsap.to(pista, { autoAlpha: 0, ease: "none", scrollTrigger: { trigger: el, start: "top top", end: "12% top", scrub: true } });
          return;
        }
        if (SECCIONES[i].especial) return; // dashboard y equipo son contenido normal
        gsap
          .timeline({ scrollTrigger: { trigger: el, start: "top 85%", end: "bottom 15%", scrub: reducido ? true : 0.6 } })
          .fromTo(tarjeta, { autoAlpha: 0, y: reducido ? 0 : 60 }, { autoAlpha: 1, y: 0, duration: 0.2, ease: "power2.out" })
          .to(tarjeta, { autoAlpha: 1, duration: 0.5 })
          .to(tarjeta, { autoAlpha: 0, y: reducido ? 0 : -40, duration: 0.2, ease: "power2.in" });
      });
    }, root);

    return () => ctx.revert();
  }, [contenedor, reducido]);
}
