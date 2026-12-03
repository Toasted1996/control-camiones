import Link from "next/link";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import FormularioProgramado from "./FormularioProgramado";

export default async function NuevoMantenimiento({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("camiones").select("id, placa").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) notFound();

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <Link href={`/camiones/${id}?vista=mantenimientos`} className="text-sm text-primario">← {data.placa}</Link>
      <h1 className="text-2xl font-semibold">Agregar mantenimiento</h1>
      <FormularioProgramado camionId={id} />
    </main>
  );
}
