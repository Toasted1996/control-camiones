import Link from "next/link";
import { notFound } from "next/navigation";
import Fila from "@/components/Fila";
import { rendicionAnticipo } from "@/dominio/anticipo";
import { formatoCOP } from "@/dominio/dinero";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { esEstadoComision } from "@/lib/comision";
import { resumirViaje, SELECT_VIAJE } from "@/lib/consultas-viajes";
import ComisionTramo from "./ComisionTramo";

// Detalle de un viaje: cobro por tramo (con barra de pago), comisión y rendición del anticipo.
export default async function DetalleViaje({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  const [{ data, error }, { data: gastos }] = await Promise.all([
    supabase.from("viajes").select(SELECT_VIAJE).eq("id", id).maybeSingle(),
    supabase.from("gastos").select("monto").eq("viaje_id", id),
  ]);
  // Un error de la base (p. ej. una columna que falta) no es "no encontrado": se muestra como error.
  if (error) throw new Error(error.message);
  if (!data) notFound();

  const v = resumirViaje(data);
  const gastado = (gastos ?? []).reduce((s, g) => s + g.monto, 0);
  const devuelve = rendicionAnticipo(v.anticipo, gastado, v.comisionDescontada);

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <Link href="/viajes" className="text-sm text-primario">← Viajes</Link>
      <div>
        <h1 className="text-2xl font-semibold">{v.cliente.nombre}</h1>
        <p className="text-sm text-tinta/70">
          {v.fecha} · {v.placa} · {v.conductor}
        </p>
        <p className="text-sm text-tinta/70">
          {v.emitida ? `Cuenta emitida el ${v.emision} · vence ${v.vence}` : "Cuenta de cobro sin emitir"}
        </p>
      </div>

      {v.tramos.map((t) => {
        const pct = t.monto > 0 ? Math.min(100, Math.round((t.pagado / t.monto) * 100)) : 0;
        return (
          <section key={t.manifiesto} className="space-y-2 rounded-lg bg-white p-4 shadow-sm">
            <h2 className="font-semibold">
              {t.sentido === "ida" ? "Ida" : "Regreso"} · Manifiesto {t.manifiesto}
            </h2>
            {(t.origen || t.destino) && (
              <p className="text-sm text-tinta/70">{t.origen ?? "—"} → {t.destino ?? "—"}</p>
            )}
            <div className="h-2 overflow-hidden rounded-full bg-black/10">
              <div className="h-full bg-primario" style={{ width: `${pct}%` }} />
            </div>
            <Fila texto="Monto del servicio" valor={formatoCOP(t.monto)} />
            <Fila texto="Pagado (anticipo y abonos)" valor={formatoCOP(t.pagado)} />
            <Fila texto="Saldo por cobrar" valor={formatoCOP(t.saldo)} />
            <Fila texto="Comisión del conductor" valor={formatoCOP(t.comision)} />
            <ComisionTramo
              viajeId={v.id}
              tramoId={t.tramoId}
              estado={esEstadoComision(t.comisionEstado) ? t.comisionEstado : "por_pagar"}
              hayAnticipo={v.anticipo > 0}
            />
            {t.saldo > 0 && t.cuentaId && (
              <Link
                href={`/pagos/nuevo?cuenta=${t.cuentaId}`}
                className="block rounded-lg border border-primario px-3 py-2 text-center text-sm font-semibold text-primario"
              >
                Registrar pago
              </Link>
            )}
          </section>
        );
      })}

      {v.anticipo > 0 && (
        <section className="space-y-1 rounded-lg bg-white p-4 shadow-sm">
          <h2 className="font-semibold">Anticipo</h2>
          <Fila texto="Anticipo recibido" valor={formatoCOP(v.anticipo)} />
          <Fila texto="Gastos del viaje" valor={formatoCOP(gastado)} />
          <Fila texto="Comisión descontada del anticipo" valor={formatoCOP(v.comisionDescontada)} />
          {devuelve >= 0 ? (
            <Fila texto="Debe devolver el conductor" valor={formatoCOP(devuelve)} />
          ) : (
            <Fila texto="Le debes al conductor" valor={formatoCOP(-devuelve)} />
          )}
          {v.comisionPorPagar > 0 && (
            <p className="text-sm text-amber-800">
              Hay {formatoCOP(v.comisionPorPagar)} de comisión por pagar: no se resta hasta que la marques como
              descontada del anticipo.
            </p>
          )}
        </section>
      )}

      <Link
        href={`/gastos/nuevo?viaje=${v.id}`}
        className="block rounded-lg border border-primario px-3 py-3 text-center font-semibold text-primario"
      >
        Agregar gasto
      </Link>

      <Link
        href={`/viajes/${v.id}/cuenta`}
        className="block rounded-lg bg-primario px-3 py-3 text-center font-semibold text-white"
      >
        Ver cuenta de cobro
      </Link>
    </main>
  );
}
