/**
 * Estado mutable que GSAP escribe y la escena 3D lee en cada cuadro.
 * No es estado de React a propósito: cambia 60 veces por segundo y no debe provocar renders.
 */
export const scrollState = {
  /** Posición en "secciones": 2.5 = a la mitad de la sección 2. */
  seccion: 0,
  /** Posición de la cámara en secciones, ya con la retención (la cámara se queda quieta mientras se lee la tarjeta). */
  camara: 0,
  /** Estado de la maqueta (0 a 1). Empieza terminada, como en la portada; el scroll solo mueve foto, explotada y noche. */
  build: {
    plano: 1, // aparición inicial del plano técnico
    muros: 1, // los muros suben
    niveles: 1, // el nivel superior sube a su altura
    suelo: 1, // capa de tierra y pasto
    camino: 1, // el camino de grava cruza de izquierda a derecha
    leds: 1, // los LEDs de las tiras aparecen uno a uno
    luz: 1, // 0 = luz de plano técnico, 1 = luz de producto
    objetos: 1, // los objetos impresos en 3D crecen desde la base
    foto: 0, // foto real a pantalla completa (sección "físico a digital")
    escaneo: 0, // línea de escaneo que revela el 3D
    materiales: 1, // de colores planos a texturas reales
    vegetacion: 1, // la vegetación crece con rebote
    explotar: 0, // el nivel superior sube y revela la electrónica
    noche: 0, // modo noche
  },
  /** Progreso local (0 a 1) de cada sistema mientras su sección está en pantalla. */
  sistemas: { riego: 0, luz: 0, aire: 0, fuego: 0, bebedero: 0 } as Record<string, number>,
  /** Arrastre del usuario (radianes), se amortigua de regreso a 0 al cambiar de sección. */
  giro: { azimut: 0, polar: 0, activo: false },
  /** Copia de prefers-reduced-motion para leerla dentro de useFrame. */
  movimientoReducido: false,
};

export type BuildState = typeof scrollState.build;
