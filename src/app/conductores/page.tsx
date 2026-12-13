import Link from "next/link";
import { formatoCOP } from "@/dominio/dinero";
import { verNumero } from "@/lib/clientes";
import { crearClienteServidor } from "@/lib/supabase/servidor";

// Conductores: su comisión (%) y lo que se les debe de comisión (tramos en "por pagar").
// Se edita el porcentaje al tocar al conductor; "Agregar" da de alta uno nuevo.
export default async function Conductores() {
  const supabase = await crearClienteServidor();
  const [conductores, pendientes] = await Promise.all([
    supabase.from("conductores").select("id, nombre, comision_pct").eq("activo", true).order("nombre"),
    supabase.from("comision_por_pagar").select("conductor_id, por_pagar"),
  ]);
  for (const r of [conductores, pendientes]) if (r.error) throw new Error(r.error.message);

  // Un conductor sin comisiones pendientes no sale en la vista: cuenta como 0.
  const debe = new Map((pendientes.data ?? []).map((p: { conductor_id: string; por_pagar: number }) => [p.conductor_id, p.por_pagar]));
  const total = [...debe.values()].reduce((s, n) => s + n, 0);

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <Link href="/mas" className="text-sm text-primario">← Más</Link>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Conductores</h1>
        <Link href="/conductores/nuevo" className="rounded-lg bg-primario px-3 py-2 text-sm font-semibold text-white">
          Agregar
        </Link>
      </div>

      <section className="rounded-lg bg-white p-4 shadow-sm">
        <p className="text-sm text-tinta/70">Comisión por pagar</p>
        <p className="text-lg font-bold">{formatoCOP(total)}</p>
      </section>

      {(conductores.data ?? []).length === 0 && <p className="text-center text-tinta/70">No hay conductores.</p>}
      <ul className="space-y-3">
        {(conductores.data ?? []).map((c) => (
          <li key={c.id}>
            <Link href={`/conductores/${c.id}`} className="block space-y-1 rounded-lg bg-white p-4 shadow-sm">
              <p className="flex justify-between">
                <span className="font-semibold">{c.nombre}</span>
                <span className="font-semibold">{formatoCOP(debe.get(c.id) ?? 0)}</span>
              </p>
              <p className="text-sm text-tinta/70">Comisión {verNumero(c.comision_pct)} % · por pagar</p>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
