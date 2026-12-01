const EQUIPO = [
  "Isabella Freeman Cortes",
  "Sofía Montserrat García Lozano",
  "Pamela Hernández Camacho",
  "Carlos Gael Hernández Parrilla",
  "Regina Mugica Limón",
];
const ASESORAS = ["Claudia Marcela Solís Garza", "Xóchitl Zapata García"];
const ODS = [
  { n: 11, nombre: "Ciudades y comunidades sostenibles", principal: true },
  { n: 6, nombre: "Agua limpia y saneamiento" },
  { n: 12, nombre: "Producción y consumo responsables" },
];
const GALERIA = [
  { src: import.meta.env.BASE_URL + "fotos/maqueta_frente", alt: "La maqueta completa vista de frente" },
  { src: import.meta.env.BASE_URL + "fotos/galeria_vista", alt: "La maqueta terminada en la expo, con árboles, letrero y bebedero" },
  { src: import.meta.env.BASE_URL + "fotos/galeria_cenital_1", alt: "Vista de la maqueta desde arriba con el letrero y el bebedero" },
  { src: import.meta.env.BASE_URL + "fotos/galeria_cenital_2", alt: "La maqueta de frente con el letrero Parque Inteligente" },
  { src: import.meta.env.BASE_URL + "fotos/galeria_cenital_3", alt: "Nuestro stand de EcoMonitor en la expo" },
  { src: import.meta.env.BASE_URL + "fotos/aire", alt: "Letrero con la pantalla LCD de calidad del aire" },
];

/** Equipo, ODS y galería de fotos reales. Cierre con el logo. */
export function Equipo() {
  return (
    <div className="equipo" data-tarjeta-especial>
      <header className="equipo__cabeza">
        <p className="tarjeta__kicker">Implementación de Internet de las Cosas · Tecnológico de Monterrey, Campus Monterrey</p>
        <h2 className="equipo__titulo">Quiénes lo hicimos</h2>
      </header>
      <div className="equipo__rejilla">
        <section>
          <h3>Equipo</h3>
          <ul className="lista-nombres">
            {EQUIPO.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          <h3>Asesoras</h3>
          <ul className="lista-nombres">
            {ASESORAS.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
        <section>
          <h3>Objetivos de Desarrollo Sostenible</h3>
          <ul className="ods">
            {ODS.map((o) => (
              <li key={o.n} className={o.principal ? "ods__item ods__item--principal" : "ods__item"}>
                <span className="ods__num">{o.n}</span>
                <span>
                  {o.nombre}
                  <small>{o.principal ? "Objetivo principal" : "Contribución potencial"}</small>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <h3 className="equipo__galeria-titulo">La maqueta real</h3>
      <ul className="galeria">
        {GALERIA.map((g) => (
          <li key={g.src}>
            <a href={`${g.src}.jpg`} target="_blank" rel="noreferrer">
              <img src={`${g.src}_mini.jpg`} alt={g.alt} loading="lazy" />
            </a>
          </li>
        ))}
      </ul>
      <footer className="cierre">
        <img src={import.meta.env.BASE_URL + "marca/logo.png"} alt="EcoMonitor" className="cierre__logo" width={400} height={124} />
        <p>Un parque que se cuida solo.</p>
      </footer>
    </div>
  );
}
