import { useMemo } from "react";
import { create } from "zustand";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { HAY_API, obtener, type Alarmas, type Estado, type Kpis, type Lecturas, type TablaLectura, type PuntoBebedero, type PuntoHoraAire, type PuntoHoraHumedad, type PuntoOscurece, type Rango } from "./api";
import {
  muestraAire,
  muestraAlarmas,
  muestraBebedero,
  muestraEstado,
  muestraHumedad,
  muestraKpis,
  muestraLecturas,
  muestraOscurece,
  periodoAURL,
  periodoDesdeURL,
  rangoDePeriodo,
  type Periodo,
} from "./transform";

/** Cada minuto se vuelven a pedir los datos (el backend los guarda 30 s en caché). */
export const REFRESCO_MS = 60_000;
const comun = { refetchInterval: REFRESCO_MS, refetchIntervalInBackground: false, staleTime: 30_000, placeholderData: keepPreviousData, retry: 2 } as const;

type Fechas = { desde?: string; hasta?: string };

export function useRango() {
  return useQuery({
    queryKey: ["rango"],
    queryFn: ({ signal }) => (HAY_API ? obtener<Rango>("/api/rango", {}, signal) : Promise.resolve<Rango>({ desde: "2026-11-11", hasta: "2026-11-25" })),
    ...comun,
  });
}

export function useKpis(f: Fechas) {
  return useQuery({
    queryKey: ["kpis", f],
    queryFn: ({ signal }) => (HAY_API ? obtener<Kpis>("/api/kpis", f, signal) : Promise.resolve(muestraKpis())),
    ...comun,
  });
}

const MUESTRAS = { aire: muestraAire, humedad: muestraHumedad, bebedero: muestraBebedero, oscurece: muestraOscurece };
type Series = { aire: PuntoHoraAire[]; humedad: PuntoHoraHumedad[]; bebedero: PuntoBebedero[]; oscurece: PuntoOscurece[] };

export function useSerie<K extends keyof Series>(nombre: K, f: Fechas) {
  return useQuery({
    queryKey: ["serie", nombre, f],
    queryFn: ({ signal }) => (HAY_API ? obtener<Series[K]>(`/api/series/${nombre}`, f, signal) : Promise.resolve(MUESTRAS[nombre]() as Series[K])),
    ...comun,
  });
}

export function useAlarmas(f: Fechas, pagina: number, limite = 6) {
  return useQuery({
    queryKey: ["alarmas", f, pagina, limite],
    queryFn: ({ signal }) => (HAY_API ? obtener<Alarmas>("/api/alarmas", { ...f, pagina, limite }, signal) : Promise.resolve(muestraAlarmas(pagina, limite))),
    ...comun,
  });
}

export function useEstado() {
  return useQuery({
    queryKey: ["estado"],
    queryFn: ({ signal }) => (HAY_API ? obtener<Estado>("/api/estado", {}, signal) : Promise.resolve(muestraEstado())),
    ...comun,
  });
}

/** La página de tablas se refresca más seguido: cada 20 s (la API guarda esas respuestas solo 10 s). */
export const REFRESCO_LECTURAS_MS = 20_000;

export function useLecturas<K extends TablaLectura>(tabla: K, pagina: number, limite = 10) {
  return useQuery({
    queryKey: ["lecturas", tabla, pagina, limite],
    queryFn: ({ signal }) =>
      HAY_API ? obtener<Lecturas<K>>(`/api/lecturas/${tabla}`, { pagina, limite }, signal) : Promise.resolve(muestraLecturas(tabla, pagina, limite)),
    refetchInterval: REFRESCO_LECTURAS_MS,
    refetchIntervalInBackground: false,
    staleTime: 10_000,
    placeholderData: keepPreviousData,
    retry: 2,
  });
}

/** Periodo compartido por todos los paneles; se guarda en la URL para poder compartir el enlace con el filtro puesto. */
const usePeriodoStore = create<{ periodo: Periodo; set: (p: Periodo) => void }>((set) => ({
  periodo: typeof window !== "undefined" ? periodoDesdeURL(window.location.search) : { preset: "todo" },
  set: (periodo) => {
    set({ periodo });
    const { pathname, search, hash } = window.location;
    window.history.replaceState(null, "", `${pathname}${periodoAURL(search, periodo)}${hash}`);
  },
}));

if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => usePeriodoStore.setState({ periodo: periodoDesdeURL(window.location.search) }));
}

export function usePeriodo() {
  const periodo = usePeriodoStore((s) => s.periodo);
  const setPeriodo = usePeriodoStore((s) => s.set);
  const rango = useRango();
  const fechas = useMemo(() => rangoDePeriodo(periodo, rango.data?.hasta), [periodo, rango.data?.hasta]);
  return { periodo, setPeriodo, fechas, rango: rango.data };
}
