"use server";

import { revalidatePath } from "next/cache";
import { validarCamion, type CamionEntrada } from "@/lib/camiones";
import { hoyBogota } from "@/lib/hoy";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type Resultado = { ok: true; id: string } | { ok: false; error: string };

// Agrega un camión a la flota. La placa es única (también entre los camiones dados de baja).
export async function crearCamion(entrada: CamionEntrada): Promise<Resultado> {
  const validado = validarCamion(entrada, hoyBogota());
  if (!validado.ok) return validado;

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("camiones").insert(validado.datos).select("id").single();
  if (error?.code === "23505") return { ok: false, error: `Ya hay un camión con la placa ${validado.datos.placa}` };
  if (error) return { ok: false, error: "No se pudo guardar el camión" };

  revalidatePath("/", "layout");
  return { ok: true, id: data.id };
}
