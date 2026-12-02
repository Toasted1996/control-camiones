"use server";

import { revalidatePath } from "next/cache";
import { validarComision } from "@/lib/comision";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type Resultado = { ok: true } | { ok: false; error: string };

// Guarda el porcentaje de comisión de un conductor. Aplica a los viajes que se registren después;
// los tramos ya registrados conservan la comisión con que se guardaron.
export async function actualizarComision(id: string, pct: string): Promise<Resultado> {
  const validado = validarComision(pct);
  if (!validado.ok) return validado;

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("conductores").update(validado.datos).eq("id", id).select("id");
  if (error) return { ok: false, error: "No se pudo guardar la comisión" };
  if (!data?.length) return { ok: false, error: "No se encontró el conductor" };

  revalidatePath("/conductores", "layout");
  revalidatePath("/viajes/nuevo");
  return { ok: true };
}
