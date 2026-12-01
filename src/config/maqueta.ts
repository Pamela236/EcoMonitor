/**
 * Medidas y posiciones de la maqueta física.
 * Unidades: centímetros. x de izquierda a derecha, z de atrás (−) hacia el frente (+),
 * y hacia arriba. El centro de la caja está en (0, 0).
 */
export const CAJA = {
  ancho: 60, // x
  fondo: 45, // z
  alto: 10, // y
  grosor: 0.3, // MDF de 3 mm
  /** Altura del nivel superior (la charola que sostiene la tierra). */
  nivelSuperiorY: 6.5,
  /** Altura de la superficie de pasto y grava. */
  superficieY: 9.2,
  /** Número de dedos de las uniones de caja en cada esquina vertical. */
  dedos: 5,
} as const;

export const CAMINO = { zAtras: -6.6, zFrente: 3.0 } as const;

/** Franja de grava del borde frontal (aprox., según las fotos). */
export const GRAVA_FRENTE = { zAtras: 20.6, zFrente: CAJA.fondo / 2 - CAJA.grosor } as const;

export type SistemaId = "riego" | "luz" | "aire" | "fuego" | "bebedero";

export interface Sistema {
  id: SistemaId;
  numero: number;
  nombre: string;
  zona: string;
  sensor: string;
  actuador: string;
  nodeMcu: number;
  ip: string;
  foto: string;
  /** Posición del marcador en el plano (x, z). */
  pos: [number, number];
}

export const SISTEMAS: Sistema[] = [
  { id: "riego", ip: "192.168.100.12", foto: import.meta.env.BASE_URL + "fotos/riego", numero: 1, nombre: "Riego", zona: "Llano de pasto", sensor: "Sensor de humedad del suelo", actuador: "Bomba de agua", nodeMcu: 3, pos: [-18, -11] },
  { id: "luz", ip: "192.168.100.11", foto: import.meta.env.BASE_URL + "fotos/luz", numero: 2, nombre: "Iluminación", zona: "Iluminación", sensor: "Sensor LDR", actuador: "Tira LED", nodeMcu: 2, pos: [-8, 3] },
  { id: "aire", ip: "192.168.100.14", foto: import.meta.env.BASE_URL + "fotos/aire", numero: 3, nombre: "Calidad del aire", zona: "Letrero", sensor: "MQ-135", actuador: "Pantalla LCD", nodeMcu: 5, pos: [13.5, -19.4] },
  { id: "fuego", ip: "192.168.100.13", foto: import.meta.env.BASE_URL + "fotos/fuego", numero: 4, nombre: "Alerta de fuego", zona: "Hojas secas", sensor: "Sensor de flama", actuador: "Buzzer", nodeMcu: 4, pos: [-22.5, 16.5] },
  { id: "bebedero", ip: "192.168.100.6", foto: import.meta.env.BASE_URL + "fotos/bebedero", numero: 5, nombre: "Bebedero", zona: "Camino principal", sensor: "Sensor infrarrojo", actuador: "Servomotor", nodeMcu: 1, pos: [24, 9.3] },
];

/** Huellas de los objetos para el plano técnico. */
export const OBJETOS = {
  letrero: { pos: [13.5, -19.4] as const, ancho: 15.2, fondo: 2.2 },
  /** rot: la boquilla mira hacia el camino (−z). */
  bebedero: { pos: [24, 9.3] as const, lado: 8.4, rot: Math.PI - 0.12 },
  fuego: { pos: [-22.5, 16.5] as const, ancho: 3.2, fondo: 2 },
  pozo: { pos: [-15, 8] as const, radio: 2.7 },
  disco: { pos: [3.6, 6.2] as const, radio: 1.6 },
  tubo: { pos: [15, 4.6] as const, radio: 1 },
  arbolFlores: { pos: [-2, -15] as const, radio: 4 },
  cipreses: [
    [-26, -18.5],
    [26, -18.5],
    [-26, 18.5],
    [26, 18.5],
  ] as const,
  rejilla: { x: 8, y: 3, ranuras: 9, ancho: 0.4, alto: 3, separacion: 0.9 },
  orificioCable: { x: -20, y: 3, radio: 0.8 },
};

/** Sensor LDR del sistema de iluminación (posición supuesta, junto al camino). */
export const LDR = { pos: [-8, 3.9] as const };

export const COLORES = {
  fondo: "#050d08",
  lima: "#8fd14f",
  verde: "#2f7a3b",
  terracota: "#e08a4f",
  plano: "#a8e88a",
  mdf: "#3a2519",
  pasto: "#4f7a32",
  tierra: "#3b2a1c",
  grava: "#c89a5a",
  pla: "#c8693a",
  plaBlanco: "#ecebe4",
} as const;
