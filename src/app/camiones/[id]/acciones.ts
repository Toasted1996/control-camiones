"use server";

import { revalidatePath } from "next/cache";
import { hoyBogota } from "@/lib/hoy";
import {
  validarHecho,
  validarKm,
  validarProgramado,
  type HechoEntrada,
  type ProgramadoEntrada,
} from "@/lib/mantenimientos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type Resultado = { ok: true } | { ok: false; error: string };

// Guarda la lectura del odómetro del camión (el km solo puede subir).
export async function actualizarKm(camionId: string, km: number | null): Promise<Resultado> {
  const supabase = await crearClienteServidor();
  const camion = await supabase.from("camiones").select("km_actual").eq("id", camionId).maybeSingle();
  if (camion.error) return { ok: false, error: "No se pudo guardar el kilometraje" };
  if (!camion.data) return { ok: false, error: "No se encontró el camión" };

  const validado = validarKm(km, camion.data.km_actual);
  if (!validado.ok) return validado;

  const { error } = await supabase
    .from("camiones")
    .update({ km_actual: validado.datos.km, km_actualizado_en: hoyBogota() })
    .eq("id", camionId);
  if (error) return { ok: false, error: "No se pudo guardar el kilometraje" };

  revalidatePath("/", "layout");
  return { ok: true };
}

// Programa un mantenimiento del camión (p. ej. cambio de aceite cada 10.000 km).
export async function crearProgramado(entrada: ProgramadoEntrada): Promise<Resultado> {
  const validado = validarProgramado(entrada);
  if (!validado.ok) return validado;

  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("mantenimientos_programados").insert(validado.datos);
  if (error) return { ok: false, error: "No se pudo guardar el mantenimiento" };

  revalidatePath("/", "layout");
  return { ok: true };
}

// Marca el mantenimiento como hecho: historial, gasto, reinicio de la cuenta y km, todo en una transacción.
export async function marcarHecho(programadoId: string, entrada: HechoEntrada): Promise<Resultado> {
  const supabase = await crearClienteServidor();
  const prog = await supabase.from("mantenimientos_programados").select("cada_km").eq("id", programadoId).maybeSingle();
  if (prog.error) return { ok: false, error: "No se pudo guardar el mantenimiento" };
  if (!prog.data) return { ok: false, error: "No se encontró el mantenimiento" };

  const validado = validarHecho(entrada, prog.data.cada_km !== null);
  if (!validado.ok) return validado;

  const { error } = await supabase.rpc("marcar_mantenimiento", { p_programado: programadoId, p_datos: validado.datos });
  if (error) {
    // Estos dos mensajes los escribe la función y son para la persona; cualquier otro es técnico.
    const claros = ["El kilometraje no puede ser menor", "Falta el kilometraje"];
    return { ok: false, error: claros.some((m) => error.message.startsWith(m)) ? error.message : "No se pudo guardar el mantenimiento" };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

// Borra un gasto del camión (para corregir uno mal digitado: se borra y se vuelve a agregar).
// Se exige que el gasto sea de ese camión, para que un id suelto no toque el de otro.
export async function borrarGasto(camionId: string, gastoId: string): Promise<Resultado> {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("gastos").delete().eq("id", gastoId).eq("camion_id", camionId).select("id");
  if (error) return { ok: false, error: "No se pudo borrar el gasto" };
  if (!data?.length) return { ok: false, error: "No se encontró el gasto" };
  revalidatePath("/", "layout");
  return { ok: true };
}
