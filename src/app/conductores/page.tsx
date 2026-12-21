import Link from "next/link";
import Tarjeta from "@/components/Tarjeta";
import { formatoCOP } from "@/dominio/dinero";
import { verNumero } from "@/lib/clientes";
import { esAdmin } from "@/lib/rol";
import { crearClienteServidor } from "@/lib/supabase/servidor";

// Conductores: su comisión (%), lo que se les debe de comisión (tramos en "por pagar") y lo que ya se
// les pagó aparte (tramos en "pagada"; la comisión descontada del anticipo no cuenta en ninguna).
// Se edita el porcentaje al tocar al conductor; "Agregar" da de alta uno nuevo.
export default async function Conductores() {
  const supabase = await crearClienteServidor();
  const admin = await esAdmin(supabase);
  const [conductores, pendientes, pagadas] = await Promise.all([
    supabase.from("conductores").select("id, nombre, comision_pct").eq("activo", true).order("nombre"),
    supabase.from("comision_por_pagar").select("conductor_id, por_pagar"),
    supabase.from("comision_pagada").select("conductor_id, pagada"),
  ]);
  for (const r of [conductores, pendientes, pagadas]) if (r.error) throw new Error(r.error.message);

  // Un conductor sin comisiones pendientes no sale en la vista: cuenta como 0.
  const debe = new Map((pendientes.data ?? []).map((p: { conductor_id: string; por_pagar: number }) => [p.conductor_id, p.por_pagar]));
  const total = [...debe.values()].reduce((s, n) => s + n, 0);
  const pago = new Map((pagadas.data ?? []).map((p: { conductor_id: string; pagada: number }) => [p.conductor_id, p.pagada]));
  const totalPagado = [...pago.values()].reduce((s, n) => s + n, 0);

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <Link href="/mas" className="text-sm text-primario">← Más</Link>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Conductores</h1>
        {admin && (
          <Link href="/conductores/nuevo" className="rounded-lg bg-primario px-3 py-2 text-sm font-semibold text-white">
            Agregar
          </Link>
        )}
      </div>

      <section className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-white p-4 shadow-sm">
          <p className="text-sm text-tinta/70">Comisión por pagar</p>
          <p className="text-lg font-bold">{formatoCOP(total)}</p>
        </div>
        <div className="rounded-lg bg-white p-4 shadow-sm">
          <p className="text-sm text-tinta/70">Comisión pagada</p>
          <p className="text-lg font-bold">{formatoCOP(totalPagado)}</p>
        </div>
      </section>

      {(conductores.data ?? []).length === 0 && <p className="text-center text-tinta/70">No hay conductores.</p>}
      <ul className="space-y-3">
        {(conductores.data ?? []).map((c) => (
          <li key={c.id}>
            <Tarjeta href={admin ? `/conductores/${c.id}` : null}>
              <p className="flex justify-between">
                <span className="font-semibold">{c.nombre}</span>
                <span className="font-semibold">{formatoCOP(debe.get(c.id) ?? 0)}</span>
              </p>
              <p className="text-sm text-tinta/70">
                Comisión {verNumero(c.comision_pct)} % · por pagar · pagada {formatoCOP(pago.get(c.id) ?? 0)}
              </p>
            </Tarjeta>
          </li>
        ))}
      </ul>
    </main>
  );
}
