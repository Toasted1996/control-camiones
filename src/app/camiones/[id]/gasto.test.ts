import { beforeEach, describe, expect, it, vi } from "vitest";

const estado = vi.hoisted(() => ({ filas: 1, error: false, filtros: [] as string[] }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/servidor", () => ({
  crearClienteServidor: async () => ({
    from: () => {
      const c = {
        delete: () => c,
        eq: (col: string, v: string) => (estado.filtros.push(`${col}=${v}`), c),
        select: async () => ({ data: Array(estado.filas).fill({ id: "g1" }), error: estado.error ? { message: "x" } : null }),
      };
      return c;
    },
  }),
}));

import { borrarGasto } from "./acciones";

beforeEach(() => Object.assign(estado, { filas: 1, error: false, filtros: [] }));

describe("borrarGasto", () => {
  it("borra el gasto del camión indicado", async () => {
    expect(await borrarGasto("c1", "g1")).toEqual({ ok: true });
    expect(estado.filtros).toEqual(["id=g1", "camion_id=c1"]);
  });
  it("un gasto que no es de ese camión no se borra", async () => {
    estado.filas = 0;
    expect(await borrarGasto("c1", "g1")).toEqual({ ok: false, error: "No se encontró el gasto" });
  });
  it("si la base falla, avisa", async () => {
    estado.error = true;
    expect(await borrarGasto("c1", "g1")).toEqual({ ok: false, error: "No se pudo borrar el gasto" });
  });
});
