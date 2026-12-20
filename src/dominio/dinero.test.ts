import { describe, expect, it } from "vitest";
import { aPesos, conPuntos, formatoCOP } from "./dinero";

// Intl usa espacio duro entre el símbolo y el número; se normaliza para comparar.
const limpio = (s: string) => s.replace(/\s/g, " ");

describe("formatoCOP", () => {
  it("formatea pesos sin decimales y con puntos de miles", () => {
    expect(limpio(formatoCOP(1200000))).toBe("$ 1.200.000");
  });

  it("formatea cero", () => {
    expect(limpio(formatoCOP(0))).toBe("$ 0");
  });

  it("formatea negativos", () => {
    expect(limpio(formatoCOP(-22000))).toContain("22.000");
    expect(formatoCOP(-22000)).toContain("-");
  });
});

describe("conPuntos", () => {
  it("pone punto de miles mientras se escribe", () => {
    expect(conPuntos("1500000")).toBe("1.500.000");
    expect(conPuntos("999")).toBe("999");
    expect(conPuntos("1000")).toBe("1.000");
  });
  it("acepta lo que ya trae puntos y descarta lo que no es número", () => {
    expect(conPuntos("1.500.000")).toBe("1.500.000");
    expect(conPuntos("$ 2a0b")).toBe("20");
    expect(conPuntos("abc")).toBe("");
    expect(conPuntos("")).toBe("");
  });
  it("lo que muestra se lee igual con aPesos", () => {
    expect(aPesos(conPuntos("1234567"))).toBe(1234567);
  });
});
