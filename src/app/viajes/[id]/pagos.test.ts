import { beforeEach, describe, expect, it, vi } from "vitest";

// Base de datos falsa: un pago que pertenece (o no) al viaje, y registro del borrado.
const estado = vi.hoisted(() => ({
  pago: null as { id: string; tipo: string } | null, // lo que devuelve la búsqueda del pago dentro del viaje
  errorBorrar: false,
  sinPermiso: false, // la base no da error cuando RLS impide borrar: solo devuelve 0 filas
  borrado: null as string | null,
  filtros: [] as string[],
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/supabase/servidor", () => ({
  crearClienteServidor: async () => ({
    from: () => {
      const c = {
        select: () => c,
        eq: (col: string, v: string) => (estado.filtros.push(`${col}=${v}`), c),
        maybeSingle: async () => ({ data: estado.pago, error: null }),
        delete: () => ({
          eq: (_: string, id: string) => ({
            select: async () => {
              if (!estado.sinPermiso) estado.borrado = id;
              return { data: estado.sinPermiso ? [] : [{ id }], error: estado.errorBorrar ? { message: "x" } : null };
            },
          }),
        }),
      };
      return c;
    },
  }),
}));

import { borrarPago } from "./acciones";

beforeEach(() => Object.assign(estado, { pago: { id: "p1", tipo: "abono" }, errorBorrar: false, sinPermiso: false, borrado: null, filtros: [] }));

describe("borrarPago", () => {
  it("borra un abono o saldo del viaje", async () => {
    expect(await borrarPago("v1", "p1")).toEqual({ ok: true });
    expect(estado.borrado).toBe("p1");
    expect(estado.filtros).toContain("cuentas_cobro.tramos.viaje_id=v1"); // solo si el pago es de ese viaje
  });
  it("no borra el anticipo: es parte del viaje y se cambia al corregirlo", async () => {
    estado.pago = { id: "p0", tipo: "anticipo" };
    const r = await borrarPago("v1", "p0");
    expect(r.ok).toBe(false);
    expect(estado.borrado).toBeNull();
  });
  it("un pago que no es de este viaje no se encuentra", async () => {
    estado.pago = null;
    expect(await borrarPago("v1", "otro")).toEqual({ ok: false, error: "No se encontró el pago" });
    expect(estado.borrado).toBeNull();
  });
  it("si la base no borra nada (la cuenta no tiene permiso), avisa", async () => {
    estado.sinPermiso = true;
    expect(await borrarPago("v1", "p1")).toEqual({ ok: false, error: "No se pudo borrar el pago" });
  });
  it("si la base falla al borrar, avisa", async () => {
    estado.errorBorrar = true;
    expect(await borrarPago("v1", "p1")).toEqual({ ok: false, error: "No se pudo borrar el pago" });
  });
});
