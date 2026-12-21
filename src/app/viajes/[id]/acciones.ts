"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { esEstadoComision } from "@/lib/comision";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { armarViaje, type ViajeEntrada } from "@/lib/viajes";
import type { Resultado } from "../nuevo/acciones";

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

// Los mensajes de las reglas de la base (raise exception = P0001) se muestran tal cual.
const motivo = (error: { code: string; message: string }, otro: string) =>
  error.code === "P0001" ? error.message : otro;

const revalidar = () => {
  revalidatePath("/", "layout"); // cambia cuentas en inicio, viajes, cobros y conductores
};

// Corrige un viaje sin cuenta emitida ni abonos (lo exige editar_viaje, migración 0015).
export async function editarViaje(viajeId: string, entrada: ViajeEntrada): Promise<Resultado> {
  const supabase = await crearClienteServidor();
  const [{ data: viaje }, { data: conductor }] = await Promise.all([
    supabase.from("viajes").select("conductor_id, tramos(sentido, comision_pct)").eq("id", viajeId).maybeSingle(),
    supabase.from("conductores").select("comision_pct").eq("id", entrada.conductorId).maybeSingle(),
  ]);
  if (!viaje) return { ok: false, error: "El viaje no existe" };
  if (!conductor) return { ok: false, error: "No se encontró el conductor" };

  // Mismo conductor: se conserva el porcentaje con el que se registró. Otro: el suyo.
  const registrado = viaje.tramos.find((t) => t.sentido === "ida")?.comision_pct;
  const pct = viaje.conductor_id === entrada.conductorId && registrado != null ? registrado : conductor.comision_pct;
  const armado = armarViaje(entrada, Number(pct));
  if (!armado.ok) return armado;

  const { data: cliente, error: errorCliente } = await supabase
    .rpc("buscar_o_crear_cliente", { p_nombre: entrada.cliente })
    .single<{ cliente_id: string; creado: boolean }>();
  if (errorCliente || !cliente) return { ok: false, error: "No se pudo guardar la empresa" };

  const { error } = await supabase.rpc("editar_viaje", {
    p_viaje: viajeId,
    datos: { ...armado.datos, cliente_id: cliente.cliente_id },
  });
  if (error) {
    if (error.code === "23505") return { ok: false, error: "Ese manifiesto ya está registrado", duplicado: true };
    return { ok: false, error: motivo(error, "No se pudo guardar el viaje") };
  }
  revalidar();
  return { ok: true, id: viajeId, clienteNuevo: cliente.creado };
}

// Borra un abono o saldo de este viaje (el anticipo no: es parte del viaje y se cambia al corregirlo).
// Se exige que el pago sea de una cuenta del viaje indicado, para que un id suelto no toque otro.
export async function borrarPago(viajeId: string, pagoId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await crearClienteServidor();
  const { data: pago, error } = await supabase
    .from("pagos")
    .select("id, tipo, cuentas_cobro!inner(tramos!inner(viaje_id))")
    .eq("id", pagoId)
    .eq("cuentas_cobro.tramos.viaje_id", viajeId)
    .maybeSingle();
  if (error) return { ok: false, error: "No se pudo borrar el pago" };
  if (!pago) return { ok: false, error: "No se encontró el pago" };
  if (pago.tipo === "anticipo") return { ok: false, error: "El anticipo es parte del viaje: se cambia al corregirlo" };

  // Sin permiso (cuenta de dueño) la base no da error: solo no borra nada.
  const { data: borrados, error: errorBorrar } = await supabase.from("pagos").delete().eq("id", pagoId).select("id");
  if (errorBorrar || !borrados?.length) return { ok: false, error: "No se pudo borrar el pago" };
  revalidar();
  return { ok: true };
}

// Borra el viaje y vuelve a la lista. Sus gastos quedan como gastos del camión.
export async function borrarViaje(viajeId: string): Promise<{ ok: false; error: string }> {
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("borrar_viaje", { p_viaje: viajeId });
  if (error) return { ok: false, error: motivo(error, "No se pudo borrar el viaje") };
  revalidar();
  redirect("/viajes");
}