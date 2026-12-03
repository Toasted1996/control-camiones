import Link from "next/link";
import { notFound } from "next/navigation";
import { hoyBogota } from "@/lib/hoy";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import FormularioHecho from "./FormularioHecho";

// Marcar un mantenimiento programado como hecho (con su fecha, km y costo).
export default async function MarcarHecho({ params }: { params: Promise<{ id: string; pid: string }> }) {
  const { id, pid } = await params;
  const supabase = await crearClienteServidor();
  const [prog, camion] = await Promise.all([
    supabase.from("mantenimientos_programados").select("id, camion_id, descripcion, cada_km").eq("id", pid).maybeSingle(),
    supabase.from("camiones").select("placa, km_actual").eq("id", id).maybeSingle(),
  ]);
  for (const r of [prog, camion]) if (r.error) throw new Error(r.error.message);
  if (!prog.data || !camion.data || prog.data.camion_id !== id) notFound();

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <Link href={`/camiones/${id}?vista=mantenimientos`} className="text-sm text-primario">← {camion.data.placa}</Link>
      <h1 className="text-2xl font-semibold">{prog.data.descripcion}</h1>
      <FormularioHecho
        id={pid}
        camionId={id}
        exigeKm={prog.data.cada_km !== null}
        kmActual={camion.data.km_actual}
        hoy={hoyBogota()}
        categoriaInicial={/aceite/i.test(prog.data.descripcion) ? "aceite" : /llanta|neum/i.test(prog.data.descripcion) ? "neumaticos" : "mantenimiento"}
      />
    </main>
  );
}
