import { decimal } from "./clientes";

// Estados de la comisión de un tramo (columna tramos.comision_estado, migración 0013).
export const ESTADOS_COMISION = {
  por_pagar: "Por pagar",
  descontada: "Descontada del anticipo",
  pagada: "Pagada aparte",
} as const;

export type EstadoComision = keyof typeof ESTADOS_COMISION;

export const esEstadoComision = (x: string): x is EstadoComision => Object.hasOwn(ESTADOS_COMISION, x);

// Valida el porcentaje de comisión de un conductor (numeric(5,2), de 0 a 100). Aplica a los viajes
// que se registren después; los tramos ya registrados conservan su comisión.
export function validarComision(pct: string) {
  const n = decimal(pct);
  if (!(n >= 0 && n <= 100)) return { ok: false as const, error: "La comisión debe estar entre 0 y 100 %" };
  return { ok: true as const, datos: { comision_pct: Math.round(n * 100) / 100 } };
}
