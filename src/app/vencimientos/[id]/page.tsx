import Link from "next/link";
import { notFound } from "next/navigation";
import { filasPapeles, SELECT_PAPELES } from "@/lib/consultas-papeles";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import FormularioRenovar from "./FormularioRenovar";

// Un papel: su vencimiento actual y la renovación (la nueva fecha).
export default async function Papel({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("documentos").select(SELECT_PAPELES).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) notFound();
  const [papel] = filasPapeles([data]);

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <Link href="/vencimientos" className="text-sm text-primario">← Vencimientos</Link>
      <h1 className="text-2xl font-semibold">{papel.titulo}</h1>
      <p className="text-tinta/70">Vence el {papel.vence}</p>
      <FormularioRenovar id={papel.id} />
    </main>
  );
}
