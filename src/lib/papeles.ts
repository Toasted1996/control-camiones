import { DIAS_PAPEL } from "@/dominio/alertas";
import { diasEntre } from "@/dominio/fechas";

// SOAT, técnico-mecánica y seguro son del camión; la licencia es del conductor.
export const TIPOS_PAPEL = {
  soat: { texto: "SOAT", de: "camion" },
  tecnomecanica: { texto: "Técnico-mecánica", de: "camion" },
  seguro: { texto: "Seguro", de: "camion" },
  licencia: { texto: "Licencia", de: "conductor" },
} as const;

export type TipoPapel = keyof typeof TIPOS_PAPEL;

export const esTipoPapel = (t: string): t is TipoPapel => Object.hasOwn(TIPOS_PAPEL, t);

// "Por vencer" empieza en la misma ventana en que alertas.ts empieza a avisar.

export type EstadoPapel = "vencido" | "por_vencer" | "vigente";

// Vence hoy sigue vigente ese día: vencido es solo después de la fecha.
// `dias` es la ventana de aviso (config.dias_aviso_papeles).
export function estadoPapel(vence: string, hoy: string, dias = DIAS_PAPEL): EstadoPapel {
  const faltan = diasEntre(hoy, vence);
  if (faltan < 0) return "vencido";
  return faltan <= dias ? "por_vencer" : "vigente";
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
// Una fecha de calendario real: rechaza 2026-02-31, que Date.parse corrige sin avisar.
export const fechaValida =(f: string) => FECHA.test(f) && new Date(`${f}T00:00:00Z`).toISOString().startsWith(f);

export type PapelEntrada = {
  tipo: string;
  camionId: string; // de quien sea el papel: uno de los dos va vacío
  conductorId: string;
  vence: string;
};

// Valida el papel y arma la fila para `documentos`. Que no exista ya uno igual se comprueba en la acción.
export function validarPapel(e: PapelEntrada) {
  const error = (mensaje: string) => ({ ok: false as const, error: mensaje });

  if (!esTipoPapel(e.tipo)) return error("El tipo de papel no es válido");
  const delCamion = TIPOS_PAPEL[e.tipo].de === "camion";
  if (delCamion && !e.camionId) return error("Falta elegir el camión");
  if (!delCamion && !e.conductorId) return error("Falta elegir el conductor");
  if (!fechaValida(e.vence)) return error("La fecha de vencimiento no es válida");

  return {
    ok: true as const,
    datos: {
      tipo: e.tipo,
      camion_id: delCamion ? e.camionId : null,
      conductor_id: delCamion ? null : e.conductorId,
      vence: e.vence,
    },
  };
}

// Al renovar solo cambia la fecha; debe ser posterior a la actual para que sea una renovación.
export function validarRenovacion(venceActual: string, nueva: string) {
  if (!fechaValida(nueva)) return { ok: false as const, error: "La fecha no es válida" };
  if (nueva <= venceActual) return { ok: false as const, error: "La nueva fecha debe ser posterior a la actual" };
  return { ok: true as const, datos: { vence: nueva } };
}
