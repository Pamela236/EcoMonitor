import { SECCIONES } from "../content/sections";
import { useSceneStore } from "../state/sceneStore";

/** Foto real a pantalla completa con la línea de escaneo (sección "De lo físico a lo digital"). */
export function FotoEscaneo() {
  return (
    <div className="foto-escaneo" data-foto-escaneo aria-hidden="true">
      <img src={import.meta.env.BASE_URL + "fotos/maqueta_frente.jpg"} alt="" />
      <div className="foto-escaneo__linea" data-linea />
    </div>
  );
}

/** Aviso "Arrastra para girar" en las secciones donde se puede girar la maqueta. */
export function AvisoGiro() {
  const activa = useSceneStore((s) => s.seccionActiva);
  const yaGiro = useSceneStore((s) => s.yaGiro);
  const visible = !!SECCIONES[activa]?.girable && !yaGiro;
  return (
    <div className={`aviso-giro ${visible ? "es-visible" : ""}`} aria-hidden={!visible}>
      <span className="aviso-giro__icono" aria-hidden="true">
        ⟲
      </span>
      Arrastra para girar
    </div>
  );
}
