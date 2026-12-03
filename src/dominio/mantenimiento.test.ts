import { describe, expect, it } from "vitest";
import { estadoMantenimiento } from "./mantenimiento";

const HOY = "2026-12-03";
const aceite = { cadaKm: 10000, cadaDias: null, ultimoKm: 100000, ultimaFecha: "2026-09-01" };

describe("estadoMantenimiento por km", () => {
  it("al día si faltan más de 1.000 km", () => {
    expect(estadoMantenimiento(aceite, 108999, HOY)).toEqual({ estado: "al_dia", texto: "faltan 1001 km" });
  });
  it("pronto desde 1.000 km antes, incluido", () => {
    expect(estadoMantenimiento(aceite, 109000, HOY).estado).toBe("pronto");
  });
  it("llegar justo al km del cambio todavía es pronto; pasarse es vencido", () => {
    expect(estadoMantenimiento(aceite, 110000, HOY).estado).toBe("pronto");
    expect(estadoMantenimiento(aceite, 110001, HOY)).toEqual({ estado: "vencido", texto: "pasado 1 km" });
  });
  it("sin el último km no se puede calcular", () => {
    expect(estadoMantenimiento({ ...aceite, ultimoKm: null }, 110000, HOY).estado).toBe("sin_datos");
  });
});

describe("estadoMantenimiento por días", () => {
  const revision = { cadaKm: null, cadaDias: 180, ultimoKm: null, ultimaFecha: "2026-06-10" };
  it("faltan 15 días: pronto; 16: al día", () => {
    // 2026-06-10 + 180 días = 2026-12-07; hoy 2026-12-03 → faltan 4
    expect(estadoMantenimiento(revision, 0, HOY)).toEqual({ estado: "pronto", texto: "faltan 4 días" });
    expect(estadoMantenimiento({ ...revision, ultimaFecha: "2026-06-24" }, 0, HOY).estado).toBe("al_dia"); // faltan 18
  });
  it("pasado el plazo es vencido", () => {
    expect(estadoMantenimiento({ ...revision, ultimaFecha: "2026-05-01" }, 0, HOY).estado).toBe("vencido");
  });
});

describe("estadoMantenimiento por km y días", () => {
  it("cuenta el que llegue primero", () => {
    const m = { cadaKm: 10000, cadaDias: 90, ultimoKm: 100000, ultimaFecha: "2026-08-01" }; // 124 días desde el 1 de agosto: pasado 34; km: faltan 7000
    expect(estadoMantenimiento(m, 103000, HOY).estado).toBe("vencido");
    expect(estadoMantenimiento(m, 103000, HOY).texto).toBe("faltan 7000 km · pasado 34 días");
  });
});
