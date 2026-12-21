import Link from "next/link";
import { redirect } from "next/navigation";
import { esAdmin } from "@/lib/rol";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import FormularioCamion from "./FormularioCamion";

// Agregar un camión a la flota. Aparece en el Inicio y en el formulario de viajes.
export default async function NuevoCamion() {
  if (!(await esAdmin(await crearClienteServidor()))) redirect("/");
  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <Link href="/" className="text-sm text-primario">← Inicio</Link>
      <h1 className="text-2xl font-semibold">Agregar camión</h1>
      <FormularioCamion />
    </main>
  );
}
