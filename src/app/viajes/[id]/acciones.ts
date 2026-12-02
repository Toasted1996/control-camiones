"use server";

import { revalidatePath } from "next/cache";
import { esEstadoComision } from "@/lib/comision";
import { crearClienteServidor } from "@/lib/supabase/servidor";

// Cambia el estado de la comisión de un tramo: por pagar, descontada del anticipo o pagada aparte.
// Se exige que el tramo sea del viaje indicado, para que un id suelto no toque otro viaje.
export async function marcarComision(
  viajeId: string,
  tramoId: string,
  estado: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!esEstadoComision(estado)) return { ok: false, error: "Estado de comisión no válido" };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("tramos")
    .update({ comision_estado: estado })
    .eq("id", tramoId)
    .eq("viaje_id", viajeId)
    .select("id");
  if (error) return { ok: false, error: "No se pudo guardar la comisión" };
  if (!data?.length) return { ok: false, error: "No se encontró el tramo" };

  revalidatePath(`/viajes/${viajeId}`);
  revalidatePath("/conductores");
  return { ok: true };
}
