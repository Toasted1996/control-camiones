import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ViajeEntrada } from "@/lib/viajes";

// Base de datos falsa: el viaje está registrado al 20 % con el conductor k1; hoy k1 cobra 24 % y k2, 30 %.
const estado = vi.hoisted(() => ({
  errorRpc: null as { code: string; message: string } | null,
  llamada: null as { nombre: string; args: { p_viaje: string; datos?: { tramos: object[] } } } | null,
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (ruta: string) => {
    throw new Error(`redirect:${ruta}`);
  },
}));
vi.mock("@/lib/supabase/servidor", () => ({
  crearClienteServidor: async () => ({
    from: (tabla: string) => {
      let id = "";
      const c = {
        select: () => c,
        eq: (_: string, v: string) => ((id = v), c),
        maybeSingle: async () => ({
          data:
            tabla === "viajes"
              ? { conductor_id: "k1", tramos: [{ sentido: "ida", comision_pct: 20 }] }
              : { comision_pct: id === "k2" ? 30 : 24 },
        }),
      };
      return c;
    },
    rpc: (nombre: string, args: unknown) => {
      if (nombre === "buscar_o_crear_cliente") {
        return { single: async () => ({ data: { cliente_id: "cl1", creado: false }, error: null }) };
      }
      estado.llamada = { nombre, args: args as { p_viaje: string } };
      return Promise.resolve({ error: estado.errorRpc });
    },
  }),
}));

import { borrarViaje, editarViaje } from "./acciones";

const entrada = (conductorId: string): ViajeEntrada => ({
  camionId: "c1",
  conductorId,
  cliente: "Andina",
  fecha: "2026-12-01",
  condicionPago: "al_finalizar",
  tramos: [{ manifiesto: "M1", origen: "", destino: "", monto: 1000, anticipo: 0 }],
});

beforeEach(() => Object.assign(estado, { errorRpc: null, llamada: null }));

describe("editarViaje", () => {
  it("con el mismo conductor conserva el porcentaje registrado", async () => {
    expect(await editarViaje("v1", entrada("k1"))).toMatchObject({ ok: true, id: "v1" });
    expect(estado.llamada?.nombre).toBe("editar_viaje");
    expect(estado.llamada?.args.datos?.tramos[0]).toMatchObject({ comision_pct: 20, comision_monto: 200 });
  });
  it("si cambia el conductor usa el porcentaje del nuevo", async () => {
    await editarViaje("v1", entrada("k2"));
    expect(estado.llamada?.args.datos?.tramos[0]).toMatchObject({ comision_pct: 30, comision_monto: 300 });
  });
  it("muestra el motivo que da la base", async () => {
    estado.errorRpc = { code: "P0001", message: "El viaje tiene abonos registrados: bórralos primero" };
    expect(await editarViaje("v1", entrada("k1"))).toEqual({ ok: false, error: estado.errorRpc.message });
  });
  it("avisa de un manifiesto repetido", async () => {
    estado.errorRpc = { code: "23505", message: "duplicate key" };
    expect(await editarViaje("v1", entrada("k1"))).toMatchObject({ ok: false, duplicado: true });
  });
});

describe("borrarViaje", () => {
  it("si borra, vuelve a la lista", async () => {
    await expect(borrarViaje("v1")).rejects.toThrow("redirect:/viajes");
    expect(estado.llamada).toEqual({ nombre: "borrar_viaje", args: { p_viaje: "v1" } });
  });
  it("si la base lo rechaza, devuelve el motivo y no sale", async () => {
    estado.errorRpc = { code: "P0001", message: "La cuenta de cobro ya está emitida: el viaje no se puede cambiar" };
    expect(await borrarViaje("v1")).toEqual({ ok: false, error: estado.errorRpc.message });
  });
});
