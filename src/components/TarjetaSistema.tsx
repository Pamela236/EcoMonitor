import { SISTEMAS, type SistemaId } from "../config/maqueta";
import { HAY_API, type Kpis } from "../data/api";
import { useKpis, usePeriodo } from "../data/hooks";
import { categoriaAQI } from "../data/transform";

/** Dato de cada sistema: promedio del periodo elegido en el dashboard (o los datos de muestra si no hay API). */
function datoDe(id: SistemaId, k: Kpis | undefined): { etiqueta: string; valor: string; unidad?: string; color?: string } {
  const n = (v: number | null | undefined, d = 0) => (v == null ? "—" : v.toFixed(d));
  switch (id) {
    case "riego":
      return { etiqueta: "Humedad del suelo", valor: n(k?.humedad_pct), unidad: "% promedio" };
    case "luz":
      return { etiqueta: "Luz ambiental", valor: n(k?.luz_adc), unidad: `/ ${k?.luz_max ?? 1023}` };
    case "aire": {
      const c = k?.aqi != null ? categoriaAQI(k.aqi) : undefined;
      return { etiqueta: "Calidad del aire", valor: n(k?.aqi), unidad: c ? `AQI · ${c.nombre}` : "AQI", color: c?.color };
    }
    case "fuego":
      return { etiqueta: "Alertas de incendio", valor: k ? String(k.alertas) : "—", unidad: "en el periodo" };
    case "bebedero":
      return { etiqueta: "Vasos detectados", valor: k ? String(k.vasos) : "—", unidad: "botellas ahorradas" };
  }
}

export function TarjetaSistema({ id, indice, titulo, texto }: { id: SistemaId; indice: number; titulo: string; texto: string }) {
  const s = SISTEMAS.find((x) => x.id === id)!;
  const { fechas } = usePeriodo();
  const { data: kpis } = useKpis(fechas);
  const d = datoDe(id, kpis);
  return (
    <article data-tarjeta className="tarjeta tarjeta--sistema">
      <p className="tarjeta__kicker">
        Sistema {s.numero} de 5 · {s.nombre}
      </p>
      <h2 className="tarjeta__titulo">{titulo}</h2>
      <p className="tarjeta__texto">{texto}</p>
      <ol className="cadena" aria-label="Cómo funciona">
        <li>
          <span className="cadena__rol">Sensor</span>
          {s.sensor}
        </li>
        <li>
          <span className="cadena__rol">NodeMCU {s.nodeMcu}</span>
          ESP8266 · Wi-Fi
        </li>
        <li>
          <span className="cadena__rol">Actuador</span>
          {s.actuador}
        </li>
      </ol>
      <div className="tarjeta__pie">
        <div className="dato">
          <span className="dato__etiqueta">
            {d.etiqueta} <span className={HAY_API ? "dato__vivo" : "dato__muestra"}>· {HAY_API ? "en vivo" : "datos de muestra"}</span>
          </span>
          <span className="dato__valor" style={d.color ? { color: d.color } : undefined}>
            {d.valor} <small>{d.unidad}</small>
          </span>
        </div>
        <figure className="polaroid">
          <img src={`${s.foto}_mini.jpg`} alt={`Foto real del sistema de ${s.nombre.toLowerCase()} en la maqueta`} loading="lazy" width={96} height={96} />
          <figcaption>Así se ve en la maqueta real.</figcaption>
        </figure>
      </div>
      <span className="sr-only">Sección {indice}</span>
    </article>
  );
}
