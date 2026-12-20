import { beforeEach, describe, expect, it, vi } from "vitest";

const estado = vi.hoisted(() => ({ fila: null as { id: string } | null, error: false }));

vi.mock("next/headers", () => ({ cookies: async () => ({ delete: vi.fn() }) }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/enviar-push", () => ({ enviarATodas: vi.fn() }));
vi.mock("@/lib/supabase/servidor", () => ({
  crearClienteServidor: async () => ({
    from: () => {
      const c = {
        select: () => c,
        eq: () => c,
        maybeSingle: async () => ({ data: estado.fila, error: estado.error ? { message: "x" } : null }),
      };
      return c;
    },
  }),
}));

import { suscripcionRegistrada } from "./acciones";

beforeEach(() => Object.assign(estado, { fila: { id: "s1" }, error: false }));

describe("suscripcionRegistrada", () => {
  it("dice que sí cuando el servidor tiene este teléfono", async () => {
    expect(await suscripcionRegistrada("https://push/x")).toBe(true);
  });
  it("dice que no cuando el servidor ya lo borró (suscripción muerta)", async () => {
    estado.fila = null;
    expect(await suscripcionRegistrada("https://push/x")).toBe(false);
  });
  it("si no se puede comprobar, no asusta: cuenta como registrado", async () => {
    estado.error = true;
    expect(await suscripcionRegistrada("https://push/x")).toBe(true);
  });
});
