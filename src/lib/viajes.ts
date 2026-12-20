import { comisionDe } from "@/dominio/cobros";

export type TramoEntrada = {
  manifiesto: string;
  origen: string;
  destino: string;
  monto: number; // pesos enteros
  anticipo: number; // pesos enteros, 0 si no hay
};

export type ViajeEntrada = {
  camionId: string;
  conductorId: string;
  cliente: string; // nombre de la empresa: la acción la busca o la crea y agrega su cliente_id
  fecha: string; // ISO yyyy-mm-dd
  condicionPago: string;
  tramos: TramoEntrada[]; // 1 = solo ida, 2 = ida y regreso
  yaPagado?: boolean; // solo al finalizar: crear_viaje registra el pago completo de cada tramo en el mismo guardado
};

const CONDICIONES = ["al_finalizar", "anticipo_saldo_finalizar", "anticipo_saldo_plazo", "a_plazo"];

// Valida la entrada y arma el paquete que espera la función crear_viaje (0003), salvo cliente_id: la
// empresa se busca o se crea después (buscar_o_crear_cliente) y la acción lo agrega. La comisión se
// calcula aquí con comisionDe y se guarda por tramo; la base de datos no la recalcula.
export function armarViaje(e: ViajeEntrada, comisionPct: number) {
  const error = (mensaje: string) => ({ ok: false as const, error: mensaje });

  if (!e.camionId || !e.conductorId) return error("Falta elegir camión o conductor");
  if (!e.cliente.trim()) return error("Falta escribir la empresa");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.fecha)) return error("La fecha no es válida");
  if (!CONDICIONES.includes(e.condicionPago)) return error("La condición de pago no es válida");
  if (e.yaPagado && e.condicionPago !== "al_finalizar") {
    return error("Solo un viaje que se paga al finalizar se puede registrar ya pagado");
  }
  if (e.tramos.length < 1 || e.tramos.length > 2) return error("Un viaje tiene uno o dos tramos");

  const conAnticipo = e.condicionPago.startsWith("anticipo");
  const manifiestos = e.tramos.map((t) => t.manifiesto.trim());
  if (manifiestos.some((m) => !m)) return error("Falta el manifiesto");
  if (new Set(manifiestos).size !== manifiestos.length) return error("Los dos tramos no pueden tener el mismo manifiesto");

  for (const t of e.tramos) {
    if (!Number.isInteger(t.monto) || t.monto <= 0) return error("El monto debe ser mayor que cero");
    if (!Number.isInteger(t.anticipo) || t.anticipo < 0) return error("El anticipo no es válido");
    if (conAnticipo && t.anticipo > t.monto) return error("El anticipo no puede superar el monto del tramo");
  }

  return {
    ok: true as const,
    datos: {
      camion_id: e.camionId,
      conductor_id: e.conductorId,
      fecha: e.fecha,
      tipo: e.tramos.length === 2 ? "ida_regreso" : "ida",
      condicion_pago: e.condicionPago,
      // La base (crear_viaje, 0017) registra el pago completo de cada tramo dentro del mismo guardado.
      ...(e.yaPagado ? { ya_pagado: true } : {}),
      tramos: e.tramos.map((t, i) => ({
        sentido: i === 0 ? "ida" : "regreso",
        manifiesto: manifiestos[i],
        origen: t.origen.trim() || null,
        destino: t.destino.trim() || null,
        monto: t.monto,
        comision_pct: comisionPct,
        comision_monto: comisionDe({ monto: t.monto }, comisionPct),
        // Sin condición de anticipo, cualquier valor escrito se ignora.
        anticipo: conAnticipo ? t.anticipo : 0,
      })),
    },
  };
}
