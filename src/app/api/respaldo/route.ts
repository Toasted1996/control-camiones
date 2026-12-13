import { hoyBogota } from "@/lib/hoy";
import { armarRespaldo } from "@/lib/respaldo";
import { crearClienteServidor } from "@/lib/supabase/servidor";

// Descarga de todos los datos del negocio. Lee con la sesión del usuario (RLS), no con la llave de servicio.
export async function GET() {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return Response.json({ error: "No autorizado" }, { status: 401 });

  try {
    const tablas = await armarRespaldo(supabase);
    return Response.json(
      { generado: new Date().toISOString(), tablas },
      {
        headers: {
          "Content-Disposition": `attachment; filename="respaldo-${hoyBogota()}.json"`,
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
