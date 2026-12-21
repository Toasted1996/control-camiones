import type { SupabaseClient } from "@supabase/supabase-js";

// Administrador = su token trae app_metadata.rol = "admin" (solo se puede poner desde el servidor de
// Supabase). Cualquier otra cuenta es dueño. La base aplica lo mismo con RLS (0018); esto solo esconde botones.
export function rolAdmin(user: { app_metadata?: Record<string, unknown> } | null): boolean {
  return user?.app_metadata?.rol === "admin";
}

export async function esAdmin(supabase: SupabaseClient): Promise<boolean> {
  const { data } = await supabase.auth.getUser();
  return rolAdmin(data.user);
}
