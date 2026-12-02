import { beforeEach, describe, expect, it, vi } from "vitest";

// Base de datos falsa: registra qué se consulta, qué se inserta y qué se actualiza.
const estado = vi.hoisted(() => ({
  existentes: [] as { id: string }[], // resultado de buscar un papel igual
  vence: "2026-12-01" as string | null, // fecha actual del papel a renovar (null = no existe)
  falla: false, // simula un error de la base
  filtros: [] as [string, unknown][],
  insertado: null as unknown,
  actualizado: null as unknown,
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/servidor", () => ({
  crearClienteServidor: async () => ({
    from: () => {
      const consulta = {
        select: () => consulta,
        eq: (c: string, v: unknown) => (estado.filtros.push([c, v]), consulta),
        limit: async () => ({ data: estado.existentes, error: estado.falla ? { message: "x" } : null }),
        maybeSingle: async () => ({
          data: estado.vence ? { vence: estado.vence } : null,
          error: estado.falla ? { message: "x" } : null,
        }),
        insert: async (d: unknown) => ((estado.insertado = d), { error: estado.falla ? { message: "x" } : null }),
        update: (d: unknown) => ((estado.actualizado = d), { eq: async () => ({ error: estado.falla ? { message: "x" } : null }) }),
      };
      return consulta;
    },
  }),
}));

import { agregarPapel, renovarPapel } from "./acciones";

beforeEach(() => {
  Object.assign(estado, { existentes: [], vence: "2026-12-01", falla: false, filtros: [], insertado: null, actualizado: null });
});

describe("agregarPapel", () => {
  const soat = { tipo: "soat", camionId: "c1", conductorId: "", vence: "2027-03-10" };

  it("guarda un papel nuevo del camión", async () => {
    expect(await agregarPapel(soat)).toEqual({ ok: true });
    expect(estado.insertado).toEqual({ tipo: "soat", camion_id: "c1", conductor_id: null, vence: "2027-03-10" });
  });

  it("la licencia se busca y se guarda por conductor, no por camión", async () => {
    await agregarPapel({ tipo: "licencia", camionId: "c1", conductorId: "p1", vence: "2027-03-10" });
    expect(estado.filtros).toContainEqual(["conductor_id", "p1"]);
    expect(estado.insertado).toMatchObject({ camion_id: null, conductor_id: "p1" });
  });

  it("no duplica: si ya existe ese papel, pide renovarlo y no inserta", async () => {
    estado.existentes = [{ id: "d1" }];
    const r = await agregarPapel(soat);
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("renuévalo") });
    expect(estado.insertado).toBeNull();
  });

  it("con datos inválidos no toca la base", async () => {
    expect((await agregarPapel({ ...soat, vence: "2027-02-31" })).ok).toBe(false);
    expect(estado.filtros).toEqual([]);
    expect(estado.insertado).toBeNull();
  });

  it("si la base falla al buscar, no guarda", async () => {
    estado.falla = true;
    expect((await agregarPapel(soat)).ok).toBe(false);
    expect(estado.insertado).toBeNull();
  });
});

describe("renovarPapel", () => {
  it("cambia la fecha y reinicia el aviso", async () => {
    expect(await renovarPapel("d1", "2027-12-01")).toEqual({ ok: true });
    expect(estado.actualizado).toEqual({ vence: "2027-12-01", completado: false, ultimo_aviso_en: null });
  });

  it("rechaza una fecha igual o anterior a la actual y no actualiza", async () => {
    expect((await renovarPapel("d1", "2026-12-01")).ok).toBe(false);
    expect((await renovarPapel("d1", "2026-06-01")).ok).toBe(false);
    expect(estado.actualizado).toBeNull();
  });

  it("papel que no existe: avisa y no actualiza", async () => {
    estado.vence = null;
    expect(await renovarPapel("nada", "2027-12-01")).toEqual({ ok: false, error: "No se encontró el papel" });
    expect(estado.actualizado).toBeNull();
  });
});
