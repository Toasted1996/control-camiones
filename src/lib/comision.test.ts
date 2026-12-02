import { describe, expect, it } from "vitest";
import { esEstadoComision, validarComision } from "./comision";

describe("validarComision", () => {
  it("acepta coma o punto decimal y redondea a dos decimales", () => {
    expect(validarComision("24")).toEqual({ ok: true, datos: { comision_pct: 24 } });
    expect(validarComision("22,5")).toEqual({ ok: true, datos: { comision_pct: 22.5 } });
    expect(validarComision("22.555")).toMatchObject({ datos: { comision_pct: 22.56 } });
  });
  it.each(["", "abc", "-1", "100,5", "24%"])("rechaza %j", (texto) => {
    expect(validarComision(texto).ok).toBe(false);
  });
});

describe("esEstadoComision", () => {
  it("solo acepta los tres estados", () => {
    expect(["por_pagar", "descontada", "pagada"].every(esEstadoComision)).toBe(true);
    expect(esEstadoComision("otro")).toBe(false);
    expect(esEstadoComision("toString")).toBe(false);
  });
});
