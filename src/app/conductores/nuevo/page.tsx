import Link from "next/link";
import { redirect } from "next/navigation";
import { esAdmin } from "@/lib/rol";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import FormularioConductor from "./FormularioConductor";

// Agregar un conductor: nombre, teléfono, comisión y el camión que maneja.
export default async function NuevoConductor() {
  const supabase = await crearClienteServidor();
  if (!(await esAdmin(supabase))) redirect("/conductores");
  const { data, error } = await supabase.from("camiones").select("id, placa").eq("activo", true).order("placa");
  if (error) throw new Error(error.message);

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <Link href="/conductores" className="text-sm text-primario">← Conductores</Link>
      <h1 className="text-2xl font-semibold">Agregar conductor</h1>
      <FormularioConductor camiones={data} />
    </main>
  );
}
