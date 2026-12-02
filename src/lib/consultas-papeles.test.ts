import { describe, expect, it } from "vitest";
import { filasPapeles } from "./consultas-papeles";

describe("filasPapeles", () => {
  it("arma el título con la placa o el nombre, venga como objeto o como lista", () => {
    const r = filasPapeles([
      { id: "1", tipo: "soat", vence: "2027-01-01", camiones: { placa: "ABC123" }, conductores: null },
      { id: "2", tipo: "licencia", vence: "2027-02-01", camiones: null, conductores: [{ nombre: "Luis" }] },
    ]);
    expect(r.map((p) => p.titulo)).toEqual(["SOAT · ABC123", "Licencia · Luis"]);
  });
  it("sin datos devuelve lista vacía y un tipo desconocido no rompe", () => {
    expect(filasPapeles(null)).toEqual([]);
    expect(filasPapeles([{ id: "1", tipo: "raro", vence: "2027-01-01", camiones: { placa: "X" }, conductores: null }])[0].titulo).toBe("raro · X");
  });
});
