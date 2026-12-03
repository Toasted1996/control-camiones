import Link from "next/link";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import FormularioKm from "./FormularioKm";

// Anotar la lectura actual del odómetro de un camión.
export default async function ActualizarKm({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("camiones").select("id, placa, km_actual").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) notFound();

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <Link href={`/camiones/${id}?vista=mantenimientos`} className="text-sm text-primario">← {data.placa}</Link>
      <h1 className="text-2xl font-semibold">Actualizar km</h1>
      <p className="text-tinta/70">Km registrado: {data.km_actual.toLocaleString("es-CO")}</p>
      <FormularioKm id={id} />
    </main>
  );
}
