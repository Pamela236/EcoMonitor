import { Component, type ReactNode } from "react";

export function soportaWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Si WebGL no está disponible o la escena falla, se muestra la foto real y el resto de la página sigue funcionando. */
export function FotoRespaldo() {
  return (
    <div className="respaldo" aria-hidden="true">
      <img src={import.meta.env.BASE_URL + "fotos/maqueta_frente.jpg"} alt="" />
    </div>
  );
}

export class LimiteError extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  componentDidCatch(e: unknown) {
    console.warn("[EcoMonitor] La escena 3D falló; se muestra la foto.", e);
  }
  render() {
    return this.state.error ? <FotoRespaldo /> : this.props.children;
  }
}
