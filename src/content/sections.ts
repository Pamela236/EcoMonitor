import type { SistemaId } from "../config/maqueta";

export type Lado = "izquierda" | "derecha" | "centro";
type V3 = [number, number, number];

export interface Seccion {
  id: string;
  /** Capítulo de la narrativa (los 5 sistemas comparten el capítulo 6). Se usa para los puntos del indicador. */
  capitulo: number;
  etiqueta: string; // texto corto del indicador lateral
  titulo: string;
  texto: string;
  lado: Lado; // dónde va la tarjeta en escritorio; el modelo se desplaza al lado contrario
  sistema?: SistemaId;
  /** Toma de cámara: posición y punto al que mira (cm). */
  camara: { pos: V3; mira: V3 };
  /** Toma intermedia dentro de la sección (recorrido): la cámara viaja de `camara` a `camaraFin` mientras se lee. */
  camaraFin?: { pos: V3; mira: V3 };
  /** Toma propia para celular vertical (la tarjeta tapa la mitad de abajo); si falta, se aleja la de escritorio. */
  camaraMovil?: { pos: V3; mira: V3 };
  /** Fracción de la sección en la que la cámara se queda quieta (por defecto 0.5). */
  retencion?: number;
  /** Se puede girar la maqueta arrastrando en esta sección. */
  girable?: boolean;
  /** Sección con contenido HTML propio (no una tarjeta simple). */
  especial?: "dashboard" | "equipo";
  /** Cifras cortas bajo el texto de la tarjeta. */
  specs?: { valor: string; texto: string }[];
}

export const SECCIONES: Seccion[] = [
  {
    id: "portada",
    capitulo: 1,
    etiqueta: "Inicio",
    titulo: "EcoMonitor",
    texto: "Un parque inteligente a escala. Cinco sensores, cinco NodeMCU y un solo objetivo: cuidar mejor nuestras áreas verdes.",
    lado: "centro",
    retencion: 0.35,
    camara: { pos: [18, 50, 86], mira: [0, 6, 0] },
  },
  {
    id: "fisico-digital",
    capitulo: 2,
    etiqueta: "Del mundo físico al digital",
    titulo: "Primero la construimos con las manos",
    texto: "Pasto, grava, flores y piezas impresas en 3D sobre una base cortada en láser. Sigue bajando y mira cómo se vuelve su gemelo digital.",
    lado: "izquierda",
    retencion: 0.8,
    camara: { pos: [0, 55, 80], mira: [0, 6, 6] },
  },
  {
    id: "prototipo",
    capitulo: 3,
    etiqueta: "El prototipo",
    titulo: "Un parque completo en 60 × 45 cm",
    texto: "Cada sistema sigue la misma receta: un sensor detecta, un NodeMCU ESP8266 decide y un actuador responde. Todo viaja por Wi-Fi a nuestra API en Flask y se guarda en MySQL.",
    lado: "derecha",
    retencion: 0.6,
    girable: true,
    camara: { pos: [-58, 71, 64], mira: [6, 7, 0] },
    specs: [
      { valor: "5", texto: "sistemas inteligentes" },
      { valor: "5", texto: "NodeMCU ESP8266" },
      { valor: "2", texto: "niveles" },
      { valor: "24/7", texto: "monitoreo por Wi-Fi" },
    ],
  },
  {
    id: "recorrido",
    capitulo: 5,
    etiqueta: "Recorrido",
    titulo: "Entra al parque",
    texto: "A la altura de los ojos de un visitante a escala, unos 2 cm sobre el camino de grava.",
    lado: "izquierda",
    retencion: 0,
    camara: { pos: [-33, 11.2, -1.8], mira: [-10, 11, -1.8] },
    camaraFin: { pos: [14, 11.4, -1.8], mira: [34, 11.2, 1] },
  },
  {
    id: "riego",
    capitulo: 6,
    etiqueta: "Los 5 sistemas",
    titulo: "Agua solo cuando el pasto la necesita",
    texto: "El sensor de humedad vive enterrado en el llano. Cuando el suelo se seca, la bomba se enciende y riega.",
    lado: "izquierda",
    sistema: "riego",
    retencion: 0.6,
    camara: { pos: [-4, 22, 6], mira: [-16, 9.5, -10.5] },
    camaraMovil: { pos: [-5, 36, 13], mira: [-15, 9.5, -9.5] },
  },
  {
    id: "luz",
    capitulo: 6,
    etiqueta: "Los 5 sistemas",
    titulo: "El camino se enciende solo al anochecer",
    texto: "Un sensor LDR mide la luz ambiental. Cuando oscurece, las tiras LED iluminan el sendero de grava, LED por LED.",
    lado: "derecha",
    sistema: "luz",
    retencion: 0.6,
    camara: { pos: [-28, 18.5, 3], mira: [-4, 10, -3] },
    camaraMovil: { pos: [-34, 29, 9], mira: [-8, 9.5, 0] },
  },
  {
    id: "aire",
    capitulo: 6,
    etiqueta: "Los 5 sistemas",
    titulo: "Un letrero que te dice cómo está el aire",
    texto: "El sensor MQ-135 mide el aire y la pantalla LCD del letrero muestra la categoría a los visitantes.",
    lado: "izquierda",
    sistema: "aire",
    retencion: 0.6,
    camara: { pos: [25, 21, 9], mira: [13.5, 15.5, -19] },
    camaraMovil: { pos: [11, 26, 19], mira: [12.5, 14, -18] },
  },
  {
    id: "fuego",
    capitulo: 6,
    etiqueta: "Los 5 sistemas",
    titulo: "Escucha el peligro antes de verlo",
    texto: "En la zona de hojas secas, un sensor de flama vigila. Si detecta fuego, el buzzer suena de inmediato.",
    lado: "derecha",
    sistema: "fuego",
    retencion: 0.6,
    camara: { pos: [1, 22, 31], mira: [-14, 10, 10] },
    camaraMovil: { pos: [-3, 34, 36], mira: [-14.5, 9.5, 9] },
  },
  {
    id: "bebedero",
    capitulo: 6,
    etiqueta: "Los 5 sistemas",
    titulo: "Acerca tu vaso y el agua sale sola",
    texto: "Acerca tu vaso: el sensor lo detecta, el servo gira y sale agua. Cada vaso es una botella de plástico menos.",
    lado: "izquierda",
    sistema: "bebedero",
    retencion: 0.6,
    camara: { pos: [45, 23, -20], mira: [23, 10.5, 1.5] },
    camaraMovil: { pos: [14, 34, -24], mira: [23, 10, 1] },
  },
  {
    id: "explotada",
    capitulo: 7,
    etiqueta: "Vista explotada",
    titulo: "Dos niveles: la tierra arriba, la electrónica abajo",
    texto: "Bajo el parque viven 5 NodeMCU ESP8266, los cables, el tanque de agua y la bomba. Cada placa envía sus lecturas por Wi-Fi.",
    specs: [
      { valor: "Fusion 360", texto: "modelado 3D" },
      { valor: "Láser", texto: "corte de la base" },
      { valor: "Impresión 3D", texto: "letrero, bebedero y soportes" },
      { valor: "Arduino IDE", texto: "programación" },
    ],
    lado: "derecha",
    retencion: 0.7,
    girable: true,
    camara: { pos: [-70, 46, 70], mira: [0, 10, 0] },
  },
  {
    id: "noche",
    capitulo: 8,
    etiqueta: "Modo noche",
    titulo: "Cuando se va el sol, el parque sigue trabajando",
    texto: "Las luces guían a los visitantes y los sensores siguen enviando datos cada pocos segundos.",
    lado: "izquierda",
    retencion: 0.7,
    girable: true,
    camara: { pos: [46, 26, 64], mira: [0, 8, 0] },
    camaraMovil: { pos: [52, 40, 80], mira: [1, 6, 0] },
  },
  {
    id: "dashboard",
    capitulo: 9,
    etiqueta: "Datos",
    titulo: "Los datos del parque",
    texto: "Lecturas reales desde MySQL en Aiven. El dashboard completo llega en el checkpoint 3.",
    lado: "centro",
    especial: "dashboard",
    camara: { pos: [0, 70, 85], mira: [0, 0, 0] },
  },
  {
    id: "equipo",
    capitulo: 10,
    etiqueta: "Equipo",
    titulo: "Equipo y ODS",
    texto: "Implementación de Internet de las Cosas · Tecnológico de Monterrey, Campus Monterrey.",
    lado: "centro",
    especial: "equipo",
    camara: { pos: [0, 105, 45], mira: [0, 0, 0] },
  },
];

export const TOTAL_SECCIONES = SECCIONES.length;
export const RETENCIONES = SECCIONES.map((s) => s.retencion ?? 0.5);
export const indiceDe = (id: string) => SECCIONES.findIndex((s) => s.id === id);

/** Un punto por capítulo en el indicador lateral; apunta a la primera sección del capítulo. */
export const CAPITULOS = SECCIONES.reduce<{ capitulo: number; etiqueta: string; primera: number }[]>((acc, s, i) => {
  if (!acc.some((c) => c.capitulo === s.capitulo)) acc.push({ capitulo: s.capitulo, etiqueta: s.etiqueta, primera: i });
  return acc;
}, []);

/**
 * Tomas de cámara en orden, con su "tiempo" en secciones. Las secciones con camaraFin aportan dos tomas:
 * la de entrada (en i) y la de salida (en i + 0.6).
 */
export function tomasDeCamara(movil = false, alejar = 1) {
  const out: { t: number; pos: V3; mira: V3 }[] = [];
  SECCIONES.forEach((s, i) => {
    if (movil && s.camaraMovil) out.push({ t: i, pos: s.camaraMovil.pos, mira: s.camaraMovil.mira });
    else {
      // Pantallas angostas: la toma se aleja sobre su propia línea de vista (el recorrido va a ras de suelo y no se aleja)
      const k = s.id === "recorrido" ? 1 : alejar;
      const [px, py, pz] = s.camara.pos;
      const [mx, my, mz] = s.camara.mira;
      out.push({ t: i, pos: [mx + (px - mx) * k, my + (py - my) * k, mz + (pz - mz) * k], mira: s.camara.mira });
    }
    if (s.camaraFin) out.push({ t: i + 0.6, pos: s.camaraFin.pos, mira: s.camaraFin.mira });
  });
  return out;
}
