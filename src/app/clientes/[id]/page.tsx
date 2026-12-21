import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { formatoCOP } from "@/dominio/dinero";
import { resumirViaje, saldoCliente, SELECT_VIAJE_LISTA } from "@/lib/consultas-viajes";
import { hoyBogota } from "@/lib/hoy";
import { esAdmin } from "@/lib/rol";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import FormularioCliente from "./FormularioCliente";

const TEXTO_ESTADO = { sin_cobrar: "Sin cobrar", cobrado: "Cobrado", abonado: "Abonado", pagado: "Pagado" };
// Tope del historial: con más viajes los totales serían de los más recientes, y la pantalla lo avisa.
const MAX_VIAJES = 200;

// Un cliente: lo que debe, su historial de viajes y, abajo, su plazo de pago, retenciones y contacto.
export default async function EditarCliente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await crearClienteServidor();
  if (!(await esAdmin(supabase))) redirect("/clientes");
  const [cliente, historial] = await Promise.all([
    supabase.from("clientes").select("id, nombre, contacto, plazo_dias, retefuente_pct, ica_por_mil").eq("id", id).maybeSingle(),
    supabase
      .from("viajes")
      .select(SELECT_VIAJE_LISTA)
      .eq("cliente_id", id)
      .order("fecha", { ascending: false })
      .order("creado_en", { ascending: false })
      .limit(MAX_VIAJES),
  ]);
  for (const r of [cliente, historial]) if (r.error) throw new Error(r.error.message);
  const data = cliente.data;
  if (!data) notFound();
  const viajes = (historial.data ?? []).map(resumirViaje);
  const { porCobrar, vencido, sinEmitir } = saldoCliente(viajes, hoyBogota());

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <Link href="/clientes" className="text-sm text-primario">← Clientes</Link>
      <h1 className="text-2xl font-semibold">{data.nombre}</h1>

      <section className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <Dato texto="Debe" valor={formatoCOP(porCobrar)} />
          <Dato texto="Vencido" valor={formatoCOP(vencido)} rojo={vencido > 0} />
        </div>
        {sinEmitir > 0 && (
          <p className="text-sm text-tinta/70">Además, {formatoCOP(sinEmitir)} en viajes sin cuenta de cobro emitida.</p>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Viajes</h2>
        {viajes.length === 0 && <p className="text-sm text-tinta/70">Aún no tiene viajes.</p>}
        <ul className="space-y-2">
          {viajes.map((v) => (
            <li key={v.id}>
              <Link href={`/viajes/${v.id}`} className="block rounded-lg bg-white p-3 shadow-sm">
                <p className="flex justify-between text-sm">
                  <span>{v.fecha} · {v.tramos.map((t) => t.manifiesto).join(" / ")}</span>
                  <span className="font-semibold">{formatoCOP(v.total)}</span>
                </p>
                <p className="flex justify-between text-sm text-tinta/70">
                  <span>{TEXTO_ESTADO[v.estado]}</span>
                  {v.saldo > 0 && <span>Saldo {formatoCOP(v.saldo)}</span>}
                </p>
              </Link>
            </li>
          ))}
        </ul>
        {viajes.length === MAX_VIAJES && (
          <p role="note" className="rounded-lg bg-amber-100 p-3 text-sm text-amber-900">
            Se muestran los {MAX_VIAJES} viajes más recientes: los totales de arriba son solo de esos.
          </p>
        )}
      </section>

      <h2 className="font-semibold">Plazo y retenciones</h2>
      <FormularioCliente
        id={data.id}
        contacto={data.contacto ?? ""}
        plazo={data.plazo_dias === null ? "" : String(data.plazo_dias)}
        retefuente={String(Number(data.retefuente_pct)).replace(".", ",")}
        ica={String(Number(data.ica_por_mil)).replace(".", ",")}
      />
    </main>
  );
}

function Dato({ texto, valor, rojo = false }: { texto: string; valor: string; rojo?: boolean }) {
  return (
    <div className="rounded-lg bg-white p-4 shadow-sm">
      <p className="text-sm text-tinta/70">{texto}</p>
      <p className={`text-xl font-bold ${rojo ? "text-red-700" : ""}`}>{valor}</p>
    </div>
  );
}
