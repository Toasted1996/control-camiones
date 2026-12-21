import { describe, expect, it } from "vitest";
import { esAdmin, rolAdmin } from "./rol";

describe("rolAdmin", () => {
  it("es administrador con app_metadata.rol = admin", () => {
    expect(rolAdmin({ app_metadata: { rol: "admin" } })).toBe(true);
  });

  it("sin marca es dueño", () => {
    expect(rolAdmin({})).toBe(false);
    expect(rolAdmin({ app_metadata: {} })).toBe(false);
    expect(rolAdmin(null)).toBe(false);
  });

  it("user_metadata no cuenta: lo puede editar el propio usuario", () => {
    expect(rolAdmin({ user_metadata: { rol: "admin" } } as never)).toBe(false);
  });
});

describe("esAdmin", () => {
  it("lee el usuario de la sesión", async () => {
    const supabase = { auth: { getUser: async () => ({ data: { user: { app_metadata: { rol: "admin" } } } }) } };
    expect(await esAdmin(supabase as never)).toBe(true);
  });

  it("sin usuario no es administrador", async () => {
    const supabase = { auth: { getUser: async () => ({ data: { user: null } }) } };
    expect(await esAdmin(supabase as never)).toBe(false);
  });
});
