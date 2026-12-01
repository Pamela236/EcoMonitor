import { describe, expect, it } from "vitest";
import { camaraDesdeSeccion, camaraReducida, smoothstep, uDeCurva, uDeTiempos } from "./cameraMath";

describe("cameraMath", () => {
  it("smoothstep se limita a 0..1", () => {
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 2)).toBe(1);
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5);
  });

  it("la cámara se queda quieta durante la retención", () => {
    expect(camaraDesdeSeccion(2.0, 10)).toBe(2);
    expect(camaraDesdeSeccion(2.4, 10)).toBe(2);
    expect(camaraDesdeSeccion(2.75, 10)).toBeGreaterThan(2);
    expect(camaraDesdeSeccion(2.999, 10)).toBeCloseTo(3, 2);
  });

  it("acepta una retención por sección", () => {
    expect(camaraDesdeSeccion(0.2, 10, [0.1, 0.5])).toBeGreaterThan(0);
    expect(camaraDesdeSeccion(1.2, 10, [0.1, 0.5])).toBe(1);
  });

  it("no se sale del rango", () => {
    expect(camaraDesdeSeccion(-3, 10)).toBe(0);
    expect(camaraDesdeSeccion(99, 10)).toBe(9);
  });

  it("u de la curva cae exacto en cada toma", () => {
    expect(uDeCurva(0, 5)).toBe(0);
    expect(uDeCurva(2, 5)).toBe(0.5);
    expect(uDeCurva(4, 5)).toBe(1);
  });

  it("movimiento reducido salta a la toma más cercana", () => {
    expect(camaraReducida(2.4, 10)).toBe(2);
    expect(camaraReducida(2.6, 10)).toBe(3);
  });

  it("u con tiempos no uniformes cae en cada toma", () => {
    const t = [0, 1, 2, 2.6, 3];
    expect(uDeTiempos(0, t)).toBe(0);
    expect(uDeTiempos(2, t)).toBeCloseTo(0.5);
    expect(uDeTiempos(2.6, t)).toBeCloseTo(0.75);
    expect(uDeTiempos(2.3, t)).toBeCloseTo(0.625);
    expect(uDeTiempos(9, t)).toBe(1);
  });
});
