import { beforeEach, describe, expect, it, vi } from "vitest";
import { hoyBogota } from "@/lib/hoy";
import { GET } from "./route";

const estado = vi.hoisted(() => ({ usuario: null as { id: string } | null, armar: vi.fn() }));

vi.mock("@/lib/supabase/servidor", () => ({
  crearClienteServidor: async () => ({ auth: { getUser: async () => ({ data: { user: estado.usuario } }) } }),
}));
vi.mock("@/lib/respaldo", () => ({ armarRespaldo: estado.armar }));

beforeEach(() => {
  estado.usuario = { id: "u1" };
  estado.armar.mockReset().mockResolvedValue({ camiones: [{ id: "c1" }] });
});

describe("GET /api/respaldo", () => {
  it("sin sesión responde 401 y no lee nada", async () => {
    estado.usuario = null;
    const r = await GET();
    expect(r.status).toBe(401);
    expect(estado.armar).not.toHaveBeenCalled();
  });

  it("con sesión entrega un archivo descargable", async () => {
    const r = await GET();
    expect(r.status).toBe(200);
    expect(r.headers.get("content-disposition")).toBe(`attachment; filename="respaldo-${hoyBogota()}.json"`);
    expect(r.headers.get("cache-control")).toBe("no-store");
    const cuerpo = await r.json();
    expect(cuerpo.generado).toEqual(expect.any(String));
    expect(cuerpo.tablas).toEqual({ camiones: [{ id: "c1" }] });
  });

  it("si falla la lectura responde 500 sin archivo", async () => {
    estado.armar.mockRejectedValue(new Error("pagos: sin permiso"));
    const r = await GET();
    expect(r.status).toBe(500);
    expect(r.headers.get("content-disposition")).toBeNull();
    expect(await r.json()).toEqual({ error: "pagos: sin permiso" });
  });
});
