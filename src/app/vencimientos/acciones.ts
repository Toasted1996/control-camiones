"use server";

import { revalidatePath } from "next/cache";
import { validarPapel, validarRenovacion, type PapelEntrada } from "@/lib/papeles";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type Resultado = { ok: true } | { ok: false; error: string };

// Agrega un papel. Un camión (o conductor) tiene un solo papel de cada tipo: para el siguiente año se renueva.
export async function agregarPapel(entrada: PapelEntrada): Promise<Resultado> {
  const validado = validarPapel(entrada);
  if (!validado.ok) return validado;

  const supabase = await crearClienteServidor();
  const { camion_id, conductor_id, tipo } = validado.datos;
  const existente = await supabase
    .from("documentos")
    .select("id")
    .eq("tipo", tipo)
    .eq(camion_id ? "camion_id" : "conductor_id", (camion_id ?? conductor_id)!)
    .limit(1);
  if (existente.error) return { ok: false, error: "No se pudo guardar el papel" };
  if (existente.data.length) return { ok: false, error: "Ese papel ya está registrado: ábrelo y renuévalo" };

  const { error } = await supabase.from("documentos").insert(validado.datos);
  if (error) return { ok: false, error: "No se pudo guardar el papel" };

  revalidatePath("/", "layout");
  return { ok: true };
}

// Marca el papel como renovado: cambia su vencimiento y reinicia el aviso para que vuelva a avisar a tiempo.
export async function renovarPapel(id: string, nueva: string): Promise<Resultado> {
  const supabase = await crearClienteServidor();
  const actual = await supabase.from("documentos").select("vence").eq("id", id).maybeSingle();
  if (actual.error) return { ok: false, error: "No se pudo renovar el papel" };
  if (!actual.data) return { ok: false, error: "No se encontró el papel" };

  const validado = validarRenovacion(actual.data.vence, nueva);
  if (!validado.ok) return validado;

  const { error } = await supabase
    .from("documentos")
    .update({ ...validado.datos, completado: false, ultimo_aviso_en: null })
    .eq("id", id);
  if (error) return { ok: false, error: "No se pudo renovar el papel" };

  revalidatePath("/", "layout");
  return { ok: true };
}
