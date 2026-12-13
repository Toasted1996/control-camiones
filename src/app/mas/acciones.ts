"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { enviarATodas } from "@/lib/enviar-push";
import { validarSuscripcion } from "@/lib/push";
import { COOKIE_INICIO } from "@/lib/sesion";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type Resultado = { ok: true } | { ok: false; error: string };

// Cierra la sesión en Supabase (borra sus cookies) y la marca de inicio de sesión.
export async function cerrarSesion() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  (await cookies()).delete(COOKIE_INICIO);
  redirect("/ingreso");
}

// Guarda la suscripción de este teléfono. Si ya estaba (mismo endpoint), actualiza sus llaves.
export async function guardarSuscripcion(entrada: unknown): Promise<Resultado> {
  const validado = validarSuscripcion(entrada);
  if (!validado.ok) return validado;

  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("push_suscripciones").upsert(validado.datos, { onConflict: "endpoint" });
  if (error) return { ok: false, error: "No se pudieron activar los avisos" };
  return { ok: true };
}

// Quita la suscripción de este teléfono: deja de recibir avisos.
export async function borrarSuscripcion(endpoint: string): Promise<Resultado> {
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("push_suscripciones").delete().eq("endpoint", endpoint);
  if (error) return { ok: false, error: "No se pudieron desactivar los avisos" };
  return { ok: true };
}

// Manda un aviso de prueba a todos los teléfonos suscritos, para confirmar que llegan.
export async function enviarPrueba(): Promise<Resultado> {
  const supabase = await crearClienteServidor();
  try {
    const r = await enviarATodas(supabase, {
      titulo: "Avisos activados",
      cuerpo: "Así te llegarán los avisos de cobros vencidos y papeles por vencer.",
      url: "/mas",
    });
    if (r.enviadas === 0) return { ok: false, error: "No llegó a ningún teléfono" };
    return { ok: true };
  } catch (e) {
    console.error("prueba push", e);
    return { ok: false, error: "No se pudo enviar la prueba" };
  }
}
