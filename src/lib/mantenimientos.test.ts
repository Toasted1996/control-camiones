import { describe, expect, it } from "vitest";
import { CATEGORIAS_MANTENIMIENTO, validarHecho, validarKm, validarProgramado } from "./mantenimientos";

describe("validarProgramado", () => {
  const base = { camionId: "c1", descripcion: " Cambio de aceite ", cadaKm: 10000, cadaDias: null, ultimoKm: 95000, ultimaFecha: "2026-09-01" };
  it("limpia el texto y deja vacío lo que no se sabe", () => {
    expect(validarProgramado(base)).toEqual({
      ok: true,
      datos: { camion_id: "c1", descripcion: "Cambio de aceite", cada_km: 10000, cada_dias: null, ultimo_km: 95000, ultima_fecha: "2026-09-01" },
    });
    expect(validarProgramado({ ...base, ultimoKm: null, ultimaFecha: "" })).toMatchObject({ datos: { ultimo_km: null, ultima_fecha: null } });
  });
  it("rechaza lo que falta o está mal", () => {
    expect(validarProgramado({ ...base, descripcion: "  " }).ok).toBe(false);
    expect(validarProgramado({ ...base, cadaKm: null }).ok).toBe(false); // ni km ni días
    expect(validarProgramado({ ...base, cadaKm: 0 }).ok).toBe(false);
    expect(validarProgramado({ ...base, cadaKm: 10.5 }).ok).toBe(false);
    expect(validarProgramado({ ...base, ultimoKm: -1 }).ok).toBe(false);
    expect(validarProgramado({ ...base, ultimaFecha: "2026-02-31" }).ok).toBe(false);
    expect(validarProgramado({ ...base, camionId: "" }).ok).toBe(false);
  });
});

describe("validarHecho", () => {
  const base = { fecha: "2026-12-01", km: 108000, costo: 350000, categoria: "aceite" };
  it("acepta un mantenimiento completo", () => {
    expect(validarHecho(base, true)).toEqual({ ok: true, datos: base });
  });
  it("por km exige el odómetro; por días no", () => {
    expect(validarHecho({ ...base, km: null }, true).ok).toBe(false);
    expect(validarHecho({ ...base, km: null }, false).ok).toBe(true);
  });
  it("sin costo no pide categoría; con costo solo las de mantenimiento", () => {
    expect(validarHecho({ ...base, costo: 0, categoria: "" }, true).ok).toBe(true);
    expect(validarHecho({ ...base, categoria: "combustible" }, true).ok).toBe(false);
    expect(CATEGORIAS_MANTENIMIENTO.map((c) => c.valor)).toEqual(["neumaticos", "aceite", "mantenimiento"]);
  });
  it("rechaza fecha o costo inválidos", () => {
    expect(validarHecho({ ...base, fecha: "x" }, true).ok).toBe(false);
    expect(validarHecho({ ...base, costo: -5 }, true).ok).toBe(false);
  });
});

describe("validarKm", () => {
  it("acepta igual o mayor al actual", () => {
    expect(validarKm(120000, 120000)).toEqual({ ok: true, datos: { km: 120000 } });
    expect(validarKm(121000, 120000).ok).toBe(true);
  });
  it("rechaza menor al actual, cero, decimales y vacío", () => {
    expect(validarKm(119999, 120000).ok).toBe(false);
    expect(validarKm(0, 0).ok).toBe(false);
    expect(validarKm(10.5, 0).ok).toBe(false);
    expect(validarKm(null, 0).ok).toBe(false);
  });
});
