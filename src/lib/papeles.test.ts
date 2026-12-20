import { describe, expect, it } from "vitest";
import { estadoPapel, validarPapel, validarRenovacion } from "./papeles";

describe("estadoPapel", () => {
  it("vence hoy sigue vigente ese día; ayer ya es vencido", () => {
    expect(estadoPapel("2026-12-02", "2026-12-02")).toBe("por_vencer");
    expect(estadoPapel("2026-12-01", "2026-12-02")).toBe("vencido");
  });
  it("por vencer hasta 30 días antes", () => {
    expect(estadoPapel("2027-01-01", "2026-12-02")).toBe("por_vencer"); // 30 días
    expect(estadoPapel("2027-01-02", "2026-12-02")).toBe("vigente"); // 31 días
  });
});

describe("validarPapel", () => {
  const base = { tipo: "soat", camionId: "c1", conductorId: "", vence: "2027-03-10" };
  it("un papel del camión guarda solo el camión", () => {
    expect(validarPapel(base)).toEqual({
      ok: true,
      datos: { tipo: "soat", camion_id: "c1", conductor_id: null, vence: "2027-03-10" },
    });
  });
  it("la licencia guarda solo el conductor", () => {
    expect(validarPapel({ ...base, tipo: "licencia", conductorId: "p1" })).toMatchObject({
      ok: true,
      datos: { camion_id: null, conductor_id: "p1" },
    });
  });
  it("rechaza lo que falta o está mal", () => {
    expect(validarPapel({ ...base, camionId: "" }).ok).toBe(false);
    expect(validarPapel({ ...base, tipo: "licencia" }).ok).toBe(false); // sin conductor
    expect(validarPapel({ ...base, tipo: "toString" }).ok).toBe(false);
    expect(validarPapel({ ...base, vence: "2027-02-31" }).ok).toBe(false);
    expect(validarPapel({ ...base, vence: "" }).ok).toBe(false);
  });
});

describe("validarRenovacion", () => {
  it("exige una fecha real y posterior a la actual", () => {
    expect(validarRenovacion("2026-12-01", "2027-12-01")).toEqual({ ok: true, datos: { vence: "2027-12-01" } });
    expect(validarRenovacion("2026-12-01", "2026-12-01").ok).toBe(false);
    expect(validarRenovacion("2026-12-01", "2027-02-30").ok).toBe(false);
  });
});

describe("estadoPapel con ventana editable", () => {
  it("por vencer empieza a los `dias` que se pasen (por defecto 30)", () => {
    expect(estadoPapel("2026-12-20", "2026-12-01")).toBe("por_vencer"); // faltan 19
    expect(estadoPapel("2026-12-20", "2026-12-01", 10)).toBe("vigente");
    expect(estadoPapel("2026-12-20", "2026-12-01", 19)).toBe("por_vencer");
  });
});
