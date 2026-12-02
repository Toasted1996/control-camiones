import { uno } from "@/lib/uno";
import { TIPOS_PAPEL, esTipoPapel } from "@/lib/papeles";

// Papeles con el camión o conductor al que pertenecen.
export const SELECT_PAPELES = "id, tipo, vence, camiones(placa), conductores(nombre)";

type Fila = {
  id: string;
  tipo: string;
  vence: string;
  camiones: { placa: string } | { placa: string }[] | null;
  conductores: { nombre: string } | { nombre: string }[] | null;
};

// "SOAT · ABC123" o "Licencia · Luis". El título se arma aquí para que Inicio y Vencimientos lo muestren igual.
export function filasPapeles(data: unknown) {
  return ((data ?? []) as Fila[]).map((f) => {
    const dueno = f.camiones ? uno(f.camiones).placa : f.conductores ? uno(f.conductores).nombre : "";
    const tipo = esTipoPapel(f.tipo) ? TIPOS_PAPEL[f.tipo].texto : f.tipo;
    return { id: f.id, titulo: `${tipo} · ${dueno}`, vence: f.vence };
  });
}
