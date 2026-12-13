// Alta de un camión: la placa se guarda sin espacios ni guiones y en mayúsculas ("abc-123" → "ABC123").
export const normalizarPlaca = (placa: string) => placa.toUpperCase().replace(/[\s-]/g, "");

// Placa de vehículo de carga en Colombia: 3 letras y 3 números.
const PLACA = /^[A-Z]{3}\d{3}$/;

export type CamionEntrada = {
  placa: string;
  nombre: string; // opcional: "" si no tiene
  km: number | null; // opcional: lectura actual del odómetro
};

const error = (mensaje: string) => ({ ok: false as const, error: mensaje });

// Si se da el km, cuenta como la primera lectura del odómetro (fecha de hoy) para los avisos de km.
export function validarCamion(e: CamionEntrada, hoy: string) {
  const placa = normalizarPlaca(e.placa);
  if (!PLACA.test(placa)) return error("La placa debe tener 3 letras y 3 números, por ejemplo ABC123");

  const nombre = e.nombre.trim().replace(/\s+/g, " ");
  if (nombre.length > 40) return error("El nombre puede tener hasta 40 letras");

  if (e.km !== null && !(Number.isInteger(e.km) && e.km >= 0)) return error("El kilometraje no es válido");

  return {
    ok: true as const,
    datos: {
      placa,
      nombre: nombre || null,
      km_actual: e.km ?? 0,
      km_actualizado_en: e.km === null ? null : hoy,
    },
  };
}
