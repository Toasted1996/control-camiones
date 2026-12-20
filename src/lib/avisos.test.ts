import { describe, expect, it } from "vitest";
import { armarAvisos } from "./avisos";

const HOY = "2026-12-03";
const camion = { id: "c1", placa: "ABC123", km_actual: 108500, km_actualizado_en: "2026-12-01" };
const aceite = { id: "m1", camion_id: "c1", descripcion: "Cambio de aceite", cada_km: 10000, cada_dias: null, ultimo_km: 100000, ultima_fecha: "2026-09-01" };
const vacio = { papeles: [], camiones: [camion], programados: [] };

describe("armarAvisos", () => {
  it("sin nada que avisar no devuelve nada", () => {
    expect(armarAvisos(vacio, HOY)).toEqual([]);
  });

  it("papeles: avisa vencidos y por vencer, no los vigentes", () => {
    const papeles = [
      { id: "1", titulo: "SOAT · ABC123", vence: "2026-12-01" },
      { id: "2", titulo: "Seguro · ABC123", vence: "2026-12-10" },
      { id: "3", titulo: "Licencia · Luis", vence: "2027-06-01" },
    ];
    const r = armarAvisos({ ...vacio, papeles }, HOY);
    expect(r.map((a) => [a.titulo, a.rojo])).toEqual([["SOAT · ABC123", true], ["Seguro · ABC123", false]]);
  });

  it("mantenimiento: aviso rojo si ya toca, amarillo si falta poco, nada si está al día", () => {
    const con = (km_actual: number) => armarAvisos({ ...vacio, camiones: [{ ...camion, km_actual }], programados: [aceite] }, HOY);
    expect(con(105000)).toEqual([]);
    expect(con(109500)[0]).toMatchObject({ titulo: "Cambio de aceite · ABC123", rojo: false, href: "/camiones/c1?vista=mantenimientos" });
    expect(con(111000)[0]).toMatchObject({ rojo: true, texto: "pasado 1000 km" });
  });

  it("mantenimiento sin el último registrado no avisa (aún no se puede calcular)", () => {
    const sinDatos = { ...aceite, ultimo_km: null, ultima_fecha: null };
    expect(armarAvisos({ ...vacio, camiones: [{ ...camion, km_actual: 999999 }], programados: [sinDatos] }, HOY)).toEqual([]);
  });

  it("km: avisa pasados 15 días o sin lecturas, pero solo si hay mantenimiento por km", () => {
    const viejo = { ...camion, km_actualizado_en: "2026-11-18" }; // 15 días: todavía no
    expect(armarAvisos({ ...vacio, camiones: [viejo], programados: [aceite] }, HOY)).toEqual([]);
    const masViejo = { ...camion, km_actualizado_en: "2026-11-17" }; // 16 días
    expect(armarAvisos({ ...vacio, camiones: [masViejo], programados: [aceite] }, HOY)[0]).toMatchObject({ texto: "Sin actualizar hace 16 días" });
    const nunca = { ...camion, km_actualizado_en: null };
    expect(armarAvisos({ ...vacio, camiones: [nunca], programados: [aceite] }, HOY)[0]).toMatchObject({ texto: "Sin lecturas todavía" });
    expect(armarAvisos({ ...vacio, camiones: [masViejo], programados: [] }, HOY)).toEqual([]);
    expect(armarAvisos({ ...vacio, camiones: [masViejo], programados: [{ ...aceite, cada_km: null, cada_dias: 90 }] }, HOY).some((a) => a.clave.startsWith("km-"))).toBe(false);
  });

  it("los mantenimientos de un camión no se mezclan con otro", () => {
    const otro = { ...camion, id: "c2", placa: "XYZ987", km_actual: 111000 };
    const r = armarAvisos({ ...vacio, camiones: [camion, otro], programados: [aceite] }, HOY);
    expect(r).toEqual([]);
  });

  it("papeles: la ventana de aviso es editable (diasPapel)", () => {
    const papeles = [{ id: "2", titulo: "Seguro · ABC123", vence: "2026-12-10" }]; // faltan 7 días
    expect(armarAvisos({ ...vacio, papeles }, HOY)).toHaveLength(1);
    expect(armarAvisos({ ...vacio, papeles, diasPapel: 5 }, HOY)).toHaveLength(0);
  });
});
