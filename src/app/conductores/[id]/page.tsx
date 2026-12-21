import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { esAdmin } from "@/lib/rol";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import FormularioComision from "./FormularioComision";

// Edición de un conductor: por ahora solo su porcentaje de comisión.
export default async function EditarConductor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  if (!(await esAdmin(supabase))) redirect("/conductores");
  const { data, error } = await supabase.from("conductores").select("id, nombre, comision_pct").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) notFound();

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <Link href="/conductores" className="text-sm text-primario">← Conductores</Link>
      <h1 className="text-2xl font-semibold">{data.nombre}</h1>
      <FormularioComision id={data.id} inicial={String(Number(data.comision_pct)).replace(".", ",")} />
    </main>
  );
}
