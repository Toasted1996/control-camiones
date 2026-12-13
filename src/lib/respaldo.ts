import type { SupabaseClient } from "@supabase/supabase-js";

// Las tablas del negocio. Una prueba las compara con las migraciones: una tabla nueva va aquí o en FUERA.
export const TABLAS = [
  "camiones",
  "conductores",
  "clientes",
  "viajes",
  "tramos",
  "cuentas_cobro",
  "pagos",
  "gastos",
  "mantenimientos",
  "mantenimientos_programados",
  "documentos",
  "config",
] as const;

// Fuera del respaldo: guarda las claves de los teléfonos.
export const FUERA = ["push_suscripciones"] as const;

const PARTE = 1000;

// Lee todas las filas de todas las tablas. El servidor puede entregar menos de las pedidas,
// así que se avanza según lo recibido hasta que no llega nada. Si algo falla, no hay respaldo.
// shortcut: todo en memoria; Netlify limita la respuesta a unos 6 MB, y si se acerca hay que enviarla por streaming.
export async function armarRespaldo(supabase: SupabaseClient): Promise<Record<string, unknown[]>> {
  const respaldo: Record<string, unknown[]> = {};
  for (const tabla of TABLAS) {
    const filas: unknown[] = [];
    for (;;) {
      const { data, error } = await supabase.from(tabla).select("*").order("id").range(filas.length, filas.length + PARTE - 1);
      if (error) throw new Error(`${tabla}: ${error.message}`);
      if (!data.length) break;
      filas.push(...data);
    }
    respaldo[tabla] = filas;
  }
  return respaldo;
}
