// Cambio de clave. Corre en el navegador: la clave va directo a Supabase, sin pasar por nuestro servidor.

type Fallo = { code?: string } | null;

// Lo que se usa de supabase.auth.
type Auth = {
  getUser(): PromiseLike<{ data: { user: { email?: string } | null } }>;
  signInWithPassword(c: { email: string; password: string }): PromiseLike<{ error: Fallo }>;
  updateUser(a: { password: string; current_password: string }): PromiseLike<{ error: Fallo }>;
  signOut(o: { scope: "others" }): PromiseLike<{ error: Fallo }>;
};

export type Claves = { actual: string; nueva: string; repetida: string };
export type Resultado = { ok: true; aviso?: string } | { ok: false; error: string };

export function revisarClaveNueva(actual: string, nueva: string, repetida: string): string | null {
  if (nueva.length < 8) return "La clave nueva debe tener mínimo 8 caracteres";
  if (nueva !== repetida) return "Las dos claves nuevas no coinciden";
  if (nueva === actual) return "La clave nueva debe ser distinta de la actual";
  return null;
}

export async function cambiarClave(auth: Auth, { actual, nueva, repetida }: Claves): Promise<Resultado> {
  const problema = revisarClaveNueva(actual, nueva, repetida);
  if (problema) return { ok: false, error: problema };

  const sinComprobar = "No se pudo comprobar la clave. Intenta de nuevo en un momento.";
  const email = (await auth.getUser()).data.user?.email;
  if (!email) return { ok: false, error: sinComprobar };

  // Volver a ingresar con la actual: así no la cambia quien tome un teléfono desbloqueado.
  const ingreso = await auth.signInWithPassword({ email, password: actual });
  if (ingreso.error) {
    const mala = ingreso.error.code === "invalid_credentials";
    return { ok: false, error: mala ? "La clave actual no es correcta" : sinComprobar };
  }

  const cambio = await auth.updateUser({ password: nueva, current_password: actual });
  if (cambio.error) return { ok: false, error: "No se pudo cambiar la clave. Prueba con otra más larga." };

  const cierre = await auth.signOut({ scope: "others" });
  if (cierre.error) return { ok: true, aviso: "No se pudo cerrar la sesión en los otros dispositivos." };
  return { ok: true };
}
