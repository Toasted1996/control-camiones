import { fechaValida } from "@/lib/papeles";
import { TIPOS_GASTO } from "@/lib/gastos";

// El costo de un mantenimiento se guarda como gasto de una de estas categorías (sin combustible ni peajes).
export const CATEGORIAS_MANTENIMIENTO = TIPOS_GASTO.filter((t) => ["neumaticos", "aceite", "mantenimiento"].includes(t.valor));

const error = (mensaje: string) => ({ ok: false as const, error: mensaje });
const entero = (n: number | null, minimo: number) => n === null || (Number.isInteger(n) && n >= minimo);

export type ProgramadoEntrada = {
  camionId: string;
  descripcion: string;
  cadaKm: number | null;
  cadaDias: number | null;
  ultimoKm: number | null; // opcional: si no se sabe, el aviso empieza con el primer mantenimiento registrado
  ultimaFecha: string; // "" si no se sabe
};

// Valida un mantenimiento programado nuevo (p. ej. "Cambio de aceite", cada 10.000 km).
export function validarProgramado(e: ProgramadoEntrada) {
  const descripcion = e.descripcion.trim();
  if (!e.camionId) return error("Falta elegir el camión");
  if (!descripcion) return error("Falta decir qué mantenimiento es");
  if (e.cadaKm === null && e.cadaDias === null) return error("Indica cada cuántos km o cada cuántos días");
  if (!entero(e.cadaKm, 1) || !entero(e.cadaDias, 1)) return error("Cada cuántos km o días debe ser un número mayor que cero");
  if (!entero(e.ultimoKm, 0)) return error("El km del último mantenimiento no es válido");
  if (e.ultimaFecha && !fechaValida(e.ultimaFecha)) return error("La fecha del último mantenimiento no es válida");

  return {
    ok: true as const,
    datos: {
      camion_id: e.camionId,
      descripcion: descripcion.slice(0, 60),
      cada_km: e.cadaKm,
      cada_dias: e.cadaDias,
      ultimo_km: e.ultimoKm,
      ultima_fecha: e.ultimaFecha || null,
    },
  };
}

export type HechoEntrada = { fecha: string; km: number | null; costo: number; categoria: string };

// Valida el mantenimiento hecho y arma el JSON que recibe marcar_mantenimiento.
// `exigeKm`: el programado es por km, así que el km del odómetro es obligatorio.
export function validarHecho(e: HechoEntrada, exigeKm: boolean) {
  if (!fechaValida(e.fecha)) return error("La fecha no es válida");
  if (exigeKm && e.km === null) return error("Falta el km del odómetro");
  if (!entero(e.km, 0)) return error("El kilometraje no es válido");
  if (!Number.isInteger(e.costo) || e.costo < 0) return error("El costo no es válido");
  if (e.costo > 0 && !CATEGORIAS_MANTENIMIENTO.some((c) => c.valor === e.categoria)) {
    return error("La categoría del gasto no es válida");
  }
  return { ok: true as const, datos: { fecha: e.fecha, km: e.km, costo: e.costo, categoria: e.categoria } };
}

// El odómetro solo sube: una lectura menor a la actual es casi seguro un error de digitación.
export function validarKm(nuevo: number | null, actual: number) {
  if (nuevo === null || !Number.isInteger(nuevo) || nuevo <= 0) return error("El kilometraje no es válido");
  if (nuevo < actual) return error(`El kilometraje no puede ser menor al actual (${actual})`);
  return { ok: true as const, datos: { km: nuevo } };
}
