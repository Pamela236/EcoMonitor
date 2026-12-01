import { create } from "zustand";
import type { SistemaId } from "../config/maqueta";

interface SceneState {
  /** Índice de la sección activa (la que ocupa el centro de la pantalla). */
  seccionActiva: number;
  /** Progreso global del scroll, 0 a 1 (se actualiza con poca frecuencia; la escena lee scrollState). */
  progreso: number;
  modoNoche: boolean;
  sistemaSeleccionado: SistemaId | null;
  movimientoReducido: boolean;
  /** true después del primer arrastre: oculta el aviso "Arrastra para girar". */
  yaGiro: boolean;
  marcarGiro: () => void;
  setSeccionActiva: (i: number) => void;
  setProgreso: (p: number) => void;
  setModoNoche: (v: boolean) => void;
  setSistemaSeleccionado: (id: SistemaId | null) => void;
  setMovimientoReducido: (v: boolean) => void;
  /** Modo libre "Explorar la maqueta": se pausa el recorrido por scroll y se usa la cámara orbital. */
  explorar: boolean;
  setExplorar: (v: boolean) => void;
  /** Opciones dentro del modo explorar. */
  explorarNoche: boolean;
  explorarEtiquetas: boolean;
  explorarAbierta: boolean;
  setExplorarOpcion: (k: "explorarNoche" | "explorarEtiquetas" | "explorarAbierta", v: boolean) => void;
  /** Etiqueta seleccionada en el modo explorar. */
  pieza: string | null;
  setPieza: (id: string | null) => void;
}

export const useSceneStore = create<SceneState>((set) => ({
  seccionActiva: 0,
  progreso: 0,
  modoNoche: false,
  sistemaSeleccionado: null,
  movimientoReducido: false,
  yaGiro: false,
  marcarGiro: () => set((s) => (s.yaGiro ? s : { yaGiro: true })),
  setSeccionActiva: (i) => set((s) => (s.seccionActiva === i ? s : { seccionActiva: i })),
  setProgreso: (p) => set({ progreso: p }),
  setModoNoche: (v) => set({ modoNoche: v }),
  setSistemaSeleccionado: (id) => set({ sistemaSeleccionado: id }),
  setMovimientoReducido: (v) => set({ movimientoReducido: v }),
  explorar: false,
  setExplorar: (v) => set(v ? { explorar: true } : { explorar: false, pieza: null, explorarNoche: false, explorarAbierta: false }),
  explorarNoche: false,
  explorarEtiquetas: true,
  explorarAbierta: false,
  setExplorarOpcion: (k, v) => set({ [k]: v } as Partial<SceneState>),
  pieza: null,
  setPieza: (id) => set({ pieza: id }),
}));
