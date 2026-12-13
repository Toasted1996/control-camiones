import { describe, expect, it } from "vitest";
import { limpiarTelefono, validarConductor } from "./conductores";

const base = { nombre: "Luis Pérez", telefono: "", comision: "24", camionId: "" };

describe("limpiarTelefono", () => {
  it("deja solo números y el + del indicativo", () => {
    expect(limpiarTelefono(" 300 123-4567 ")).toBe("3001234567");
    expect(limpiarTelefono("+57 (300) 123.4567")).toBe("+573001234567");
  });
});

describe("validarConductor", () => {
  it("sin teléfono ni camión los guarda vacíos", () => {
    expect(validarConductor(base)).toEqual({
      ok: true,
      datos: { nombre: "Luis Pérez", telefono: null, comision_pct: 24, camion_id: null },
    });
  });

  it("limpia nombre y teléfono, acepta comisión con coma y guarda el camión", () => {
    const r = validarConductor({ nombre: "  Luis   Pérez ", telefono: "300 123 4567", comision: "24,5", camionId: "c1" });
    expect(r).toEqual({
      ok: true,
      datos: { nombre: "Luis Pérez", telefono: "3001234567", comision_pct: 24.5, camion_id: "c1" },
    });
  });

  it("rechaza sin nombre, teléfono inválido o comisión fuera de 0 a 100", () => {
    expect(validarConductor({ ...base, nombre: " " }).ok).toBe(false);
    expect(validarConductor({ ...base, telefono: "123" }).ok).toBe(false);
    expect(validarConductor({ ...base, telefono: "300abc4567" }).ok).toBe(false);
    expect(validarConductor({ ...base, comision: "120" }).ok).toBe(false);
    expect(validarConductor({ ...base, comision: "" }).ok).toBe(false);
  });
});
