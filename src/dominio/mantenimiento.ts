import { diasEntre } from "./fechas";

// Cuánto antes del límite se avisa: 1.000 km (el mismo margen de sugerirAceite) o 15 días (como los papeles).
const MARGEN_KM = 1000;
const MARGEN_DIAS = 15;

export type Programado = {
  cadaKm: number | null;
  cadaDias: number | null;
  ultimoKm: number | null; // km del odómetro en el último mantenimiento
  ultimaFecha: string | null; // fecha ISO del último mantenimiento
};

export type EstadoMantenimiento = {
  estado: "vencido" | "pronto" | "al_dia" | "sin_datos";
  texto: string;
};

// Estado de un mantenimiento programado. Si tiene km y días cuenta el que llegue primero.
// Sin el dato del último mantenimiento no se puede calcular: queda "sin_datos" hasta el primero que se registre.
// "vencido" significa "ya toca revisarlo", no que el camión no pueda rodar.
export function estadoMantenimiento(p: Programado, kmActual: number, hoy: string): EstadoMantenimiento {
  const kmRestantes = p.cadaKm !== null && p.ultimoKm !== null ? p.ultimoKm + p.cadaKm - kmActual : null;
  const diasRestantes =
    p.cadaDias !== null && p.ultimaFecha !== null ? p.cadaDias - diasEntre(p.ultimaFecha, hoy) : null;

  const partes: string[] = [];
  if (kmRestantes !== null) {
    partes.push(kmRestantes < 0 ? `pasado ${-kmRestantes} km` : `faltan ${kmRestantes} km`);
  }
  if (diasRestantes !== null) {
    partes.push(diasRestantes < 0 ? `pasado ${-diasRestantes} días` : `faltan ${diasRestantes} días`);
  }
  if (partes.length === 0) return { estado: "sin_datos", texto: "Sin el último mantenimiento registrado" };

  const texto = partes.join(" · ");
  if ((kmRestantes ?? 0) < 0 || (diasRestantes ?? 0) < 0) return { estado: "vencido", texto };
  if ((kmRestantes ?? Infinity) <= MARGEN_KM || (diasRestantes ?? Infinity) <= MARGEN_DIAS) {
    return { estado: "pronto", texto };
  }
  return { estado: "al_dia", texto };
}
