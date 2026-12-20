import Link from "next/link";
import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { datosDeCuenta, resumirViaje, SELECT_VIAJE } from "@/lib/consultas-viajes";
import CuentaDocumento from "./CuentaDocumento";

// Cuenta de cobro del viaje: valor del servicio − anticipo = valor a cobrar.
// Sin retenciones: las aplica el cliente al pagar y se registran en el pago.
// Mientras no se emite es una vista previa; al emitir toma número, emisión y vencimiento guardados.
export default async function CuentaDeCobro({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const [{ data, error }, ultima] = await Promise.all([
    supabase.from("viajes").select(SELECT_VIAJE).eq("id", id).maybeSingle(),
    // Quien cobra casi nunca cambia: se ofrecen los datos de la última cuenta emitida (se pueden corregir).
    supabase
      .from("cuentas_cobro")
      .select("documento")
      .eq("emitida", true)
      .not("documento", "is", null)
      .order("fecha_emision", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (error) throw new Error(error.message);
  if (!data) notFound();

  const v = resumirViaje(data);

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24 print:max-w-none print:p-0">
      <Link href={`/viajes/${v.id}`} className="text-sm text-primario print:hidden">← Detalle del viaje</Link>
      <CuentaDocumento v={v} datosIniciales={datosDeCuenta(ultima.data)} />
    </main>
  );
}
