"use server";

import { revalidatePath } from "next/cache";
import { validarConductor, type ConductorEntrada } from "@/lib/conductores";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type Resultado = { ok: true } | { ok: false; error: string };

// Agrega un conductor con su comisión y, si se elige, el camión que maneja.
export async function crearConductor(entrada: ConductorEntrada): Promise<Resultado> {
  const validado = validarConductor(entrada);
  if (!validado.ok) return validado;

  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("conductores").insert(validado.datos);
  if (error) return { ok: false, error: "No se pudo guardar el conductor" };

  revalidatePath("/conductores", "layout");
  revalidatePath("/viajes/nuevo");
  return { ok: true };
}
