import { createClient } from "@supabase/supabase-js";

// Cliente con la llave de servicio, solo para la tarea programada de avisos (api/cron/avisos), que corre
// sin sesión del dueño. Se salta RLS: nunca se importa desde código que llegue al navegador.
export function crearClienteServicio() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const llave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !llave) throw new Error("Falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY");
  return createClient(url, llave, { auth: { persistSession: false, autoRefreshToken: false } });
}
