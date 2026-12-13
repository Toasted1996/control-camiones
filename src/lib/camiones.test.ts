import { describe, expect, it } from "vitest";
import { normalizarPlaca, validarCamion } from "./camiones";

const HOY = "2026-12-10";

describe("normalizarPlaca", () => {
  it("quita espacios y guiones y pasa a mayúsculas", () => {
    expect(normalizarPlaca(" abc-123 ")).toBe("ABC123");
    expect(normalizarPlaca("Abc 123")).toBe("ABC123");
  });
});

describe("validarCamion", () => {
  it("guarda la placa normalizada; sin nombre ni km queda en 0 y sin lectura", () => {
    expect(validarCamion({ placa: "abc-123", nombre: "  ", km: null }, HOY)).toEqual({
      ok: true,
      datos: { placa: "ABC123", nombre: null, km_actual: 0, km_actualizado_en: null },
    });
  });

  it("con km, cuenta como lectura de hoy", () => {
    const r = validarCamion({ placa: "XYZ987", nombre: " El  Rojo ", km: 120500 }, HOY);
    expect(r).toEqual({
      ok: true,
      datos: { placa: "XYZ987", nombre: "El Rojo", km_actual: 120500, km_actualizado_en: HOY },
    });
  });

  it("rechaza placas que no son 3 letras y 3 números", () => {
    for (const placa of ["", "AB123", "ABCD123", "123ABC", "ABC12"]) {
      expect(validarCamion({ placa, nombre: "", km: null }, HOY).ok).toBe(false);
    }
  });

  it("rechaza nombre muy largo y km negativo o con decimales", () => {
    expect(validarCamion({ placa: "ABC123", nombre: "x".repeat(41), km: null }, HOY).ok).toBe(false);
    expect(validarCamion({ placa: "ABC123", nombre: "", km: -1 }, HOY).ok).toBe(false);
    expect(validarCamion({ placa: "ABC123", nombre: "", km: 1.5 }, HOY).ok).toBe(false);
  });
});
