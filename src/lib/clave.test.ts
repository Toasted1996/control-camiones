import { describe, expect, it, vi } from "vitest";
import { cambiarClave, revisarClaveNueva } from "./clave";

const datos = { actual: "vieja-1234", nueva: "nueva-5678", repetida: "nueva-5678" };

// Doble de supabase.auth: todo sale bien salvo lo que se sobrescriba.
function auth(cambios: Record<string, unknown> = {}) {
  return {
    getUser: vi.fn(async () => ({ data: { user: { email: "d@ejemplo.test" } }, error: null })),
    signInWithPassword: vi.fn(async () => ({ error: null })),
    updateUser: vi.fn(async () => ({ error: null })),
    signOut: vi.fn(async () => ({ error: null })),
    ...cambios,
  };
}

describe("revisarClaveNueva", () => {
  it("acepta una clave nueva válida", () => {
    expect(revisarClaveNueva("vieja-1234", "12345678", "12345678")).toBeNull();
  });

  it.each([
    ["corta", "vieja-1234", "1234567", "1234567", "mínimo 8"],
    ["distinta en la repetición", "vieja-1234", "nueva-5678", "nueva-5679", "no coinciden"],
    ["igual a la actual", "vieja-1234", "vieja-1234", "vieja-1234", "distinta de la actual"],
  ])("rechaza una clave %s", (_, actual, nueva, repetida, mensaje) => {
    expect(revisarClaveNueva(actual, nueva, repetida)).toContain(mensaje);
  });
});

describe("cambiarClave", () => {
  it("comprueba la actual, guarda la nueva y cierra las demás sesiones", async () => {
    const a = auth();
    expect(await cambiarClave(a, datos)).toEqual({ ok: true });
    expect(a.signInWithPassword).toHaveBeenCalledWith({ email: "d@ejemplo.test", password: "vieja-1234" });
    expect(a.updateUser).toHaveBeenCalledWith({ password: "nueva-5678", current_password: "vieja-1234" });
    expect(a.signOut).toHaveBeenCalledWith({ scope: "others" });
  });

  it("no llama a Supabase si la clave nueva no sirve", async () => {
    const a = auth();
    const r = await cambiarClave(a, { ...datos, repetida: "otra-cosa" });
    expect(r.ok).toBe(false);
    expect(a.getUser).not.toHaveBeenCalled();
  });

  it("no cambia nada si la clave actual está mal", async () => {
    const a = auth({ signInWithPassword: vi.fn(async () => ({ error: { code: "invalid_credentials" } })) });
    expect(await cambiarClave(a, datos)).toEqual({ ok: false, error: "La clave actual no es correcta" });
    expect(a.updateUser).not.toHaveBeenCalled();
  });

  it("no culpa a la clave si la comprobación falla por otra causa", async () => {
    const a = auth({ signInWithPassword: vi.fn(async () => ({ error: { code: "over_request_rate_limit" } })) });
    const r = await cambiarClave(a, datos);
    expect(r).toEqual({ ok: false, error: "No se pudo comprobar la clave. Intenta de nuevo en un momento." });
    expect(a.updateUser).not.toHaveBeenCalled();
  });

  it("no cierra sesiones si Supabase rechaza la clave nueva", async () => {
    const a = auth({ updateUser: vi.fn(async () => ({ error: { code: "weak_password" } })) });
    const r = await cambiarClave(a, datos);
    expect(r.ok).toBe(false);
    expect(a.signOut).not.toHaveBeenCalled();
  });

  it("avisa si la clave cambió pero las otras sesiones siguen abiertas", async () => {
    const a = auth({ signOut: vi.fn(async () => ({ error: { code: "unexpected_failure" } })) });
    const r = await cambiarClave(a, datos);
    expect(r).toEqual({ ok: true, aviso: expect.stringContaining("otros dispositivos") });
  });
});
