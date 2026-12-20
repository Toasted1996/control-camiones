import { beforeEach, describe, expect, it, vi } from "vitest";

// Base de datos falsa: devuelve lo mínimo que usa crearViaje y registra lo que se manda a crear_viaje.
const estado = vi.hoisted(() => ({
  falla: null as { code: string } | null,
  paquete: null as unknown,
  tablas: [] as string[],
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/servidor", () => ({
  crearClienteServidor: async () => ({
    rpc: (nombre: string, args: { datos?: unknown }) => {
      if (nombre === "buscar_o_crear_cliente") {
        return { single: async () => ({ data: { cliente_id: "cl1", creado: false }, error: null }) };
      }
      estado.paquete = args.datos;
      return Promise.resolve({ data: estado.falla ? null : "v1", error: estado.falla });
    },
    from: (tabla: string) => {
      estado.tablas.push(tabla);
      return { select: () => ({ eq: () => ({ single: async () => ({ data: { comision_pct: 24 } }) }) }) };
    },
  }),
}));

import { crearViaje } from "./acciones";

const entrada = {
  camionId: "cam1",
  conductorId: "con1",
  cliente: "Andina",
  fecha: "2026-12-10",
  condicionPago: "al_finalizar",
  tramos: [
    { manifiesto: "100", origen: "", destino: "", monto: 1_000_000, anticipo: 0 },
    { manifiesto: "101", origen: "", destino: "", monto: 800_000, anticipo: 0 },
  ],
};

beforeEach(() => Object.assign(estado, { falla: null, paquete: null, tablas: [] }));

describe("crearViaje ya pagado", () => {
  it("manda ya_pagado a crear_viaje: el viaje y su pago se guardan en un solo paso", async () => {
    const r = await crearViaje({ ...entrada, yaPagado: true });
    expect(r).toEqual({ ok: true, id: "v1", clienteNuevo: false });
    expect(estado.paquete).toMatchObject({ ya_pagado: true, fecha: "2026-12-10", cliente_id: "cl1" });
    expect(estado.tablas).not.toContain("pagos"); // la acción ya no inserta pagos aparte
  });

  it("sin marcarlo no manda ya_pagado", async () => {
    await crearViaje(entrada);
    expect(estado.paquete).not.toHaveProperty("ya_pagado");
  });

  it("si la base falla, no queda nada a medias: error y sin viaje", async () => {
    estado.falla = { code: "XX000" };
    expect(await crearViaje({ ...entrada, yaPagado: true })).toEqual({ ok: false, error: "No se pudo guardar el viaje" });
  });

  it("con otra condición de pago no guarda nada", async () => {
    const r = await crearViaje({ ...entrada, condicionPago: "a_plazo", yaPagado: true });
    expect(r.ok).toBe(false);
    expect(estado.paquete).toBeNull();
  });
});
