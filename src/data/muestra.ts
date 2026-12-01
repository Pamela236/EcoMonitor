/** Datos de muestra (los del brief). Se usan mientras no exista VITE_API_URL. */
export const MUESTRA = {
  kpi: { humedad: 764.94, alertas: 24, aqi: 78.76, vasos: 80, luz: 36.38 },
  aqi_hora: [[2, 57], [9, 140], [10, 70], [11, 67], [14, 118], [15, 63], [18, 78], [20, 67]] as [number, number][],
  humedad_hora: [[9, 840], [10, 730], [11, 760], [14, 810], [18, 785], [20, 665]] as [number, number][],
  vasos_dia: [["2026-11-21", 1], ["2026-11-22", 23], ["2026-11-23", 50]] as [string, number][],
  oscurece: [["2026-11-11", 20.17], ["2026-11-21", 20.57], ["2026-11-22", 14.92]] as [string, number][],
  alarmas: [[4, "2026-11-23 11:28:14"], [4, "2026-11-23 11:28:06"], [4, "2026-11-23 10:37:35"], [4, "2026-11-23 10:08:37"]] as [number, string][],
};

export function categoriaAQI(aqi: number): { nombre: "Buena" | "Moderada" | "Mala"; color: string } {
  if (aqi <= 50) return { nombre: "Buena", color: "#8fd14f" };
  if (aqi <= 100) return { nombre: "Moderada", color: "#f2c14e" };
  return { nombre: "Mala", color: "#e0574f" };
}
