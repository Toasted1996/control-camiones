import { validarComision } from "./comision";

export type ConductorEntrada = {
  nombre: string;
  telefono: string; // opcional: "" si no se tiene
  comision: string; // porcentaje como lo escribe la persona ("24" o "24,5")
  camionId: string; // opcional: "" si no tiene camión asignado
};

const error = (mensaje: string) => ({ ok: false as const, error: mensaje });

// El teléfono se guarda solo con números (y el + del indicativo si lo tiene): "300 123 4567" → "3001234567".
export const limpiarTelefono = (t: string) => t.trim().replace(/[\s\-().]/g, "");
const TELEFONO = /^\+?\d{7,15}$/;

// Alta de un conductor. El camión asignado es el que el formulario del viaje le propone al elegir ese camión.
export function validarConductor(e: ConductorEntrada) {
  const nombre = e.nombre.trim().replace(/\s+/g, " ");
  if (nombre.length < 2) return error("Escribe el nombre del conductor");
  if (nombre.length > 60) return error("El nombre puede tener hasta 60 letras");

  const telefono = limpiarTelefono(e.telefono);
  if (telefono && !TELEFONO.test(telefono)) return error("El teléfono no es válido");

  const comision = validarComision(e.comision);
  if (!comision.ok) return comision;

  return {
    ok: true as const,
    datos: {
      nombre,
      telefono: telefono || null,
      comision_pct: comision.datos.comision_pct,
      camion_id: e.camionId || null,
    },
  };
}
