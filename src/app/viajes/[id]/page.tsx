import Link from "next/link";
import { notFound } from "next/navigation";
import Fila from "@/components/Fila";
import { rendicionAnticipo } from "@/dominio/anticipo";
import { formatoCOP } from "@/dominio/dinero";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { esEstadoComision } from "@/lib/comision";
import { motivosBloqueo, resumirViaje, SELECT_VIAJE } from "@/lib/consultas-viajes";
import { hoyBogota } from "@/lib/hoy";
import { esAdmin } from "@/lib/rol";
import FormularioViaje from "../nuevo/FormularioViaje";
import BorrarPago from "./BorrarPago";
import BorrarViaje from "./BorrarViaje";
import ComisionTramo from "./ComisionTramo";

// Detalle de un viaje: cobro por tramo (con barra de pago), comisión y rendición del anticipo.
// Con ?corregir=1 muestra aquí mismo el formulario del viaje, ya lleno.
export default async function DetalleViaje({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ corregir?: string }>;
}) {
  const { id } = await params;
  const { corregir } = await searchParams;
  const supabase = await crearClienteServidor();
  const [admin, { data, error }, { data: gastos }] = await Promise.all([
    esAdmin(supabase),
    supabase.from("viajes").select(SELECT_VIAJE).eq("id", id).maybeSingle(),
    supabase.from("gastos").select("monto").eq("viaje_id", id),
  ]);
  // Un error de la base (p. ej. una columna que falta) no es "no encontrado": se muestra como error.
  if (error) throw new Error(error.message);
  if (!data) notFound();

  const v = resumirViaje(data);
  const gastado = (gastos ?? []).reduce((s, g) => s + g.monto, 0);
  const devuelve = rendicionAnticipo(v.anticipo, gastado, v.comisionDescontada);
  const bloqueos = motivosBloqueo(v);
  const bloqueado = bloqueos.length > 0;

  if (corregir && !bloqueado && admin) {
    // Las listas solo se cargan al corregir. Incluyen el camión y conductor del viaje aunque hoy estén inactivos.
    const [camiones, conductores, clientes] = await Promise.all([
      supabase.from("camiones").select("id, placa").or(`activo.eq.true,id.eq.${v.camionId}`).order("placa"),
      supabase
        .from("conductores")
        .select("id, nombre, comision_pct, camion_id")
        .or(`activo.eq.true,id.eq.${v.conductorId}`)
        .order("nombre"),
      supabase.from("clientes").select("id, nombre").order("nombre"),
    ]);
    const texto = (n: number) => (n > 0 ? String(n) : "");
    return (
      <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
        <h1 className="text-2xl font-semibold">Corregir viaje</h1>
        <FormularioViaje
          camiones={camiones.data ?? []}
          conductores={conductores.data ?? []}
          clientes={clientes.data ?? []}
          hoy={hoyBogota()}
          inicial={{
            id: v.id,
            camionId: v.camionId,
            conductorId: v.conductorId,
            cliente: v.cliente.nombre,
            fecha: v.fecha,
            condicion: v.condicion,
            comisionPct: v.comisionPct,
            tramos: v.tramos.map((t) => ({
              manifiesto: t.manifiesto,
              origen: t.origen ?? "",
              destino: t.destino ?? "",
              monto: texto(t.monto),
              anticipo: texto(t.anticipo),
            })),
          }}
        />
      </main>
    );
  }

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
              puedeVolver={admin}
            />
            {t.pagos.length > 0 && (
              <div className="space-y-1 border-t border-black/10 pt-2">
                <p className="text-sm font-semibold">Pagos registrados</p>
                {t.pagos.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="text-tinta/70">
                      {p.fecha} · {p.tipo === "saldo" ? "Saldo" : "Abono"}
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="font-semibold">{formatoCOP(p.monto)}</span>
                      {admin && <BorrarPago viajeId={v.id} pagoId={p.id} resumen={`${p.tipo === "saldo" ? "Saldo" : "Abono"} de ${formatoCOP(p.monto)} del ${p.fecha}`} />}
                    </span>
                  </div>
                ))}
              </div>
            )}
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

      {!admin ? null : bloqueado ? (
        <div className="space-y-1 rounded-lg bg-white p-3 text-sm text-tinta/70 shadow-sm">
          <p className="font-semibold text-tinta">Para corregir o borrar este viaje:</p>
          <ul className="list-disc space-y-1 pl-5">
            {bloqueos.map((m) => <li key={m}>{m}</li>)}
          </ul>
        </div>
      ) : (
        <>
          <Link
            href={`/viajes/${v.id}?corregir=1`}
            className="block rounded-lg border border-primario px-3 py-3 text-center font-semibold text-primario"
          >
            Corregir viaje
          </Link>
          <BorrarViaje viajeId={v.id} />
        </>
      )}
    </main>
  );
}
