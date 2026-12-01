import { useId, useState, type ReactNode } from "react";

interface Props {
  titulo: string;
  subtitulo?: string;
  icono?: string;
  cargando?: boolean;
  error?: boolean;
  vacio?: boolean;
  alReintentar?: () => void;
  /** Vista de tabla accesible de la misma información. */
  tabla?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Caja del dashboard con estados de carga, error y vacío, y un botón para ver la tabla. */
export function Panel({ titulo, subtitulo, icono, cargando, error, vacio, alReintentar, tabla, children, className = "" }: Props) {
  const [verTabla, setVerTabla] = useState(false);
  const id = useId();
  return (
    <section className={`panel ${className}`} aria-labelledby={id}>
      <header className="panel__cabeza">
        <div>
          <h3 id={id} className="panel__titulo">
            {icono && (
              <span className="panel__icono" aria-hidden="true">
                {icono}
              </span>
            )}
            {titulo}
          </h3>
          {subtitulo && <p className="panel__subtitulo">{subtitulo}</p>}
        </div>
        {tabla && !error && !vacio && (
          <button type="button" className="panel__boton" aria-pressed={verTabla} onClick={() => setVerTabla((v) => !v)}>
            {verTabla ? "Ver gráfica" : "Ver tabla"}
          </button>
        )}
      </header>
      <div className="panel__cuerpo" aria-busy={cargando}>
        {error ? (
          <div className="panel__estado panel__estado--error" role="alert">
            <p>No pudimos leer estos datos.</p>
            {alReintentar && (
              <button type="button" className="panel__boton" onClick={alReintentar}>
                Reintentar
              </button>
            )}
          </div>
        ) : cargando ? (
          <div className="panel__esqueleto" aria-label="Cargando" />
        ) : vacio ? (
          <div className="panel__estado">
            <p>No hay lecturas en este periodo.</p>
          </div>
        ) : verTabla && tabla ? (
          <div className="panel__tabla">{tabla}</div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}
