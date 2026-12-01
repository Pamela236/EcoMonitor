import { describe, expect, it } from "vitest";
import {
  categoriaAQI,
  etiquetaDia,
  haceCuanto,
  muestraLecturas,
  horaDelDia,
  humedadPct,
  muestraBebedero,
  peorHora,
  periodoAURL,
  periodoDesdeURL,
  rangoDePeriodo,
} from "./transform";

describe("humedadPct", () => {
  it("convierte la lectura cruda igual que Looker (764.9 → 25 %)", () => {
    expect(humedadPct(764.94)).toBeCloseTo(25.2, 1);
    expect(humedadPct(1023)).toBe(0);
    expect(humedadPct(0)).toBe(100);
  });
});

describe("categoriaAQI", () => {
  it("usa los cortes 50 y 100", () => {
    expect(categoriaAQI(50).nombre).toBe("Buena");
    expect(categoriaAQI(79).nombre).toBe("Moderada");
    expect(categoriaAQI(101).nombre).toBe("Mala");
  });
});

describe("formatos", () => {
  it("hora del día", () => {
    expect(horaDelDia(20 * 3600 + 10 * 60 + 41)).toBe("20:10");
    expect(horaDelDia(0)).toBe("00:00");
  });
  it("día corto", () => expect(etiquetaDia("2026-11-21")).toBe("21 nov"));
  it("hace cuánto", () => {
    const ahora = new Date("2026-11-30T12:00:00");
    expect(haceCuanto("2026-11-30 11:57:00", ahora)).toBe("hace 3 min");
    expect(haceCuanto("2026-11-28 12:00:00", ahora)).toBe("hace 2 días");
    expect(haceCuanto(null, ahora)).toBe("sin lecturas");
  });
});

describe("periodo en la URL", () => {
  it("lee presets y fechas, y descarta valores raros", () => {
    expect(periodoDesdeURL("?periodo=7d")).toEqual({ preset: "7d" });
    expect(periodoDesdeURL("?periodo=nada")).toEqual({ preset: "todo" });
    expect(periodoDesdeURL("?desde=2026-11-21&hasta=2026-11-23")).toEqual({ preset: "personalizado", desde: "2026-11-21", hasta: "2026-11-23" });
    expect(periodoDesdeURL("?desde=2026-11-23&hasta=2026-11-21")).toEqual({ preset: "personalizado", desde: "2026-11-21", hasta: "2026-11-23" });
    expect(periodoDesdeURL("?desde=ayer")).toEqual({ preset: "todo" });
  });
  it("escribe el periodo y conserva otros parámetros", () => {
    expect(periodoAURL("?captura", { preset: "7d" })).toBe("?captura=&periodo=7d");
    expect(periodoAURL("?periodo=7d", { preset: "todo" })).toBe("");
    expect(periodoAURL("", { preset: "personalizado", desde: "2026-11-21", hasta: "2026-11-23" })).toBe("?desde=2026-11-21&hasta=2026-11-23");
  });
  it("los presets cuentan desde el último día con datos", () => {
    expect(rangoDePeriodo({ preset: "7d" }, "2026-11-30")).toEqual({ desde: "2026-11-24", hasta: "2026-11-30" });
    expect(rangoDePeriodo({ preset: "hoy" }, "2026-11-30")).toEqual({ desde: "2026-11-30", hasta: "2026-11-30" });
    expect(rangoDePeriodo({ preset: "todo" }, "2026-11-30")).toEqual({});
  });
});

describe("series", () => {
  it("acumulado del bebedero", () => {
    expect(muestraBebedero().map((p) => p.acumulado)).toEqual([1, 24, 74]);
  });
  it("peor hora del aire", () => {
    expect(peorHora([{ hora: 9, aqi: 140 }, { hora: 10, aqi: 70 }, { hora: 11, aqi: null }], (p) => p.aqi)?.hora).toBe(9);
  });
});

describe("muestraLecturas", () => {
  it("pagina de la más nueva a la más vieja", () => {
    const p1 = muestraLecturas("aire", 1, 10);
    const p3 = muestraLecturas("aire", 3, 10);
    expect(p1.total).toBe(30);
    expect(p1.filas).toHaveLength(10);
    expect(p1.filas[0].fecha_hora).toBe(p1.ultima_lectura);
    expect(p1.filas[0].id).toBeGreaterThan(p1.filas[9].id);
    expect(p3.filas.at(-1)?.id).toBe(1);
  });
  it("cada tabla trae sus columnas", () => {
    expect(muestraLecturas("flama", 1, 1).filas[0]).toHaveProperty("flama_detectada");
    expect(muestraLecturas("humedad", 1, 1).filas[0].humedad_pct).toBeGreaterThan(0);
  });
});
