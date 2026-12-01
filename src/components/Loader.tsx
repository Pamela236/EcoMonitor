import { useEffect, useState } from "react";
import { useProgress } from "@react-three/drei";

/** Pantalla de carga con el logo y una barra de progreso real de useProgress. */
export function Loader({ escenaLista }: { escenaLista: boolean }) {
  const { progress, active } = useProgress();
  const [oculto, setOculto] = useState(false);
  const listo = escenaLista && !active;
  const pct = listo ? 100 : Math.max(8, Math.round(progress * 0.9));

  useEffect(() => {
    if (!listo) return;
    const t = setTimeout(() => setOculto(true), 700);
    return () => clearTimeout(t);
  }, [listo]);

  if (oculto) return null;
  return (
    <div className={`carga ${listo ? "carga--fuera" : ""}`} role="status" aria-live="polite">
      <div className="carga__logo">
        <img src={import.meta.env.BASE_URL + "marca/logo.png"} alt="EcoMonitor" width={320} height={99} />
      </div>
      <div className="carga__barra" aria-label={`Cargando ${pct}%`}>
        <div className="carga__relleno" style={{ transform: `scaleX(${pct / 100})` }} />
      </div>
      <p className="carga__texto">Preparando el parque… {pct}%</p>
    </div>
  );
}
