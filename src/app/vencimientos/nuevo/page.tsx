import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import FormularioPapel from "./FormularioPapel";

export default async function NuevoPapel() {
  const supabase = await crearClienteServidor();
  const [camiones, conductores] = await Promise.all([
    supabase.from("camiones").select("id, placa").eq("activo", true).order("placa"),
    supabase.from("conductores").select("id, nombre").eq("activo", true).order("nombre"),
  ]);
  for (const r of [camiones, conductores]) if (r.error) throw new Error(r.error.message);

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <Link href="/vencimientos" className="text-sm text-primario">← Vencimientos</Link>
      <h1 className="text-2xl font-semibold">Agregar papel</h1>
      <FormularioPapel camiones={camiones.data ?? []} conductores={conductores.data ?? []} />
    </main>
  );
}
