import { beforeEach, describe, expect, it, vi } from "vitest";

// Base de datos falsa: registra la actualización de km y la llamada a la función de la base.
const estado = vi.hoisted(() => ({
  kmActual: 100000 as number | null, // null = el camión no existe
  cadaKm: 10000 as number | null,
  progExiste: true,
  errorRpc: null as string | null,
  actualizado: null as unknown,
  rpc: null as unknown,
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/servidor", () => ({
  crearClienteServidor: async () => ({
    from: (tabla: string) => {
      const c = {
        select: () => c,
        eq: () => c,
        maybeSingle: async () => ({
          error: null,
          data:
            tabla === "camiones"
              ? estado.kmActual === null ? null : { km_actual: estado.kmActual }
              : estado.progExiste ? { cada_km: estado.cadaKm } : null,
        }),
        update: (d: unknown) => ((estado.actualizado = d), { eq: async () => ({ error: null }) }),
      };
      return c;
    },
    rpc: async (nombre: string, args: unknown) => (
      (estado.rpc = { nombre, args }), { error: estado.errorRpc ? { message: estado.errorRpc } : null }
    ),
  }),
}));

import { actualizarKm, marcarHecho } from "./acciones";

beforeEach(() => Object.assign(estado, { kmActual: 100000, cadaKm: 10000, progExiste: true, errorRpc: null, actualizado: null, rpc: null }));

describe("actualizarKm", () => {
  it("guarda una lectura mayor o igual", async () => {
    expect(await actualizarKm("c1", 101500)).toEqual({ ok: true });
    expect(estado.actualizado).toMatchObject({ km_actual: 101500 });
  });
  it("no deja bajar el odómetro", async () => {
    const r = await actualizarKm("c1", 90000);
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("menor al actual") });
    expect(estado.actualizado).toBeNull();
  });
  it("camión inexistente o km vacío: no escribe", async () => {
    estado.kmActual = null;
    expect((await actualizarKm("x", 5)).ok).toBe(false);
    estado.kmActual = 100;
    expect((await actualizarKm("c1", null)).ok).toBe(false);
    expect(estado.actualizado).toBeNull();
  });
});

describe("marcarHecho", () => {
  const hecho = { fecha: "2026-12-01", km: 108000, costo: 350000, categoria: "aceite" };

  it("llama a la función de la base con los datos validados", async () => {
    expect(await marcarHecho("m1", hecho)).toEqual({ ok: true });
    expect(estado.rpc).toEqual({ nombre: "marcar_mantenimiento", args: { p_programado: "m1", p_datos: hecho } });
  });
  it("por km exige el odómetro y no llama a la base", async () => {
    expect((await marcarHecho("m1", { ...hecho, km: null })).ok).toBe(false);
    expect(estado.rpc).toBeNull();
  });
  it("por días el km es opcional", async () => {
    estado.cadaKm = null;
    expect((await marcarHecho("m1", { ...hecho, km: null })).ok).toBe(true);
  });
  it("muestra el mensaje claro de la base y oculta los técnicos", async () => {
    estado.errorRpc = "El kilometraje no puede ser menor al del último mantenimiento";
    expect(await marcarHecho("m1", hecho)).toEqual({ ok: false, error: estado.errorRpc });
    estado.errorRpc = 'insert or update on table "gastos" violates check constraint';
    expect(await marcarHecho("m1", hecho)).toEqual({ ok: false, error: "No se pudo guardar el mantenimiento" });
  });
  it("programado inexistente", async () => {
    estado.progExiste = false;
    expect(await marcarHecho("x", hecho)).toEqual({ ok: false, error: "No se encontró el mantenimiento" });
  });
});
