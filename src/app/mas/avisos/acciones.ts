"use server";

import { revalidatePath } from "next/cache";
import { validarAvisos, type AvisosEntrada } from "@/lib/config-avisos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type Resultado = { ok: true } | { ok: false; error: string };

// Guarda la hora del aviso y los días de recordatorio en config (una sola fila). La tarea de avisos
// y las pantallas leen estos valores en cada ejecución, así que el cambio vale desde el próximo aviso.
export async function guardarAvisos(entrada: AvisosEntrada): Promise<Resultado> {
  const validado = validarAvisos(entrada);
  if (!validado.ok) return validado;

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("config").update(validado.datos).eq("id", true).select("id");
  if (error) return { ok: false, error: "No se pudieron guardar los ajustes" };
  if (!data?.length) return { ok: false, error: "No se encontró la configuración" };

  revalidatePath("/", "layout");
  return { ok: true };
}
