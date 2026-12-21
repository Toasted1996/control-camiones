import Link from "next/link";
import { notFound } from "next/navigation";
import Fila from "@/components/Fila";
import Placa from "@/components/Placa";
import { formatoCOP } from "@/dominio/dinero";
import { limitesMes, nombreMes, sumarMeses } from "@/dominio/fechas";
import { estadoMantenimiento } from "@/dominio/mantenimiento";
import { resumirMes, SELECT_GASTOS_MES, SELECT_VIAJES_MES } from "@/lib/consultas-camiones";
import { TIPOS_GASTO_VISTA } from "@/lib/gastos";
import { hoyBogota } from "@/lib/hoy";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import BorrarGasto from "./BorrarGasto";
import { esAdmin } from "@/lib/rol";

const VISTAS = [
  { valor: "resumen", texto: "Resumen" },
  { valor: "gastos", texto: "Gastos" },
  { valor: "mantenimientos", texto: "Mantenimientos" },
];

const ETIQUETA = {
  vencido: { texto: "Toca revisar", clase: "bg-red-100 text-red-800" },
  pronto: { texto: "Pronto", clase: "bg-amber-100 text-amber-800" },
  al_dia: { texto: "Al día", clase: "bg-green-100 text-green-800" },
  sin_datos: { texto: "Sin datos", clase: "bg-black/10 text-tinta/70" },
};

// Detalle del camión: resumen del mes con la ganancia real, lista de gastos y mantenimientos
// programados con el km actual. Los papeles están en Más → Vencimientos.
export default async function DetalleCamion({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mes?: string; vista?: string }>;
}) {
  const { id } = await params;
  const { mes: mesPedido, vista: vistaPedida } = await searchParams;
  const hoy = hoyBogota().slice(0, 7);
  const mes = mesPedido && /^\d{4}-(0[1-9]|1[0-2])$/.test(mesPedido) ? mesPedido : hoy;
  const vista = vistaPedida === "gastos" || vistaPedida === "mantenimientos" ? vistaPedida : "resumen";
  const { desde, hasta } = limitesMes(mes);

  const supabase = await crearClienteServidor();
  const admin = await esAdmin(supabase);
  const [camion, viajes, gastos, programados] = await Promise.all([
    supabase.from("camiones").select("id, placa, nombre, km_actual, km_actualizado_en").eq("id", id).maybeSingle(),
    supabase.from("viajes").select(SELECT_VIAJES_MES).eq("camion_id", id).gte("fecha", desde).lt("fecha", hasta),
    supabase
      .from("gastos")
      .select(SELECT_GASTOS_MES)
      .eq("camion_id", id)
      .gte("fecha", desde)
      .lt("fecha", hasta)
      .order("fecha", { ascending: false }),
    supabase
      .from("mantenimientos_programados")
      .select("id, descripcion, cada_km, cada_dias, ultimo_km, ultima_fecha")
      .eq("camion_id", id)
      .eq("activo", true)
      .order("descripcion"),
  ]);
  for (const r of [camion, viajes, gastos, programados]) if (r.error) throw new Error(r.error.message);
  if (!camion.data) notFound();

  const r = resumirMes(viajes.data, gastos.data, id);
  const enlace = (m: string, v: string) => `/camiones/${id}?${new URLSearchParams({ mes: m, vista: v })}`;
  const texto = (tipo: string) => TIPOS_GASTO_VISTA.find((t) => t.valor === tipo)?.texto ?? tipo;

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <Link href="/" className="text-sm text-primario">← Inicio</Link>
      <div className="flex flex-col items-center gap-1">
        <Placa placa={camion.data.placa} />
        {camion.data.nombre && <span className="text-sm text-tinta/70">{camion.data.nombre}</span>}
      </div>

      {/* Los mantenimientos no dependen del mes: ahí no se muestra el selector. */}
      {vista !== "mantenimientos" && (
        <div className="flex items-center justify-between">
          <Link href={enlace(sumarMeses(mes, -1), vista)} aria-label="Mes anterior" className="px-3 py-2 text-primario">
            ‹
          </Link>
          <span className="font-semibold first-letter:uppercase">{nombreMes(mes)}</span>
          {mes < hoy ? (
            <Link href={enlace(sumarMeses(mes, 1), vista)} aria-label="Mes siguiente" className="px-3 py-2 text-primario">
              ›
            </Link>
          ) : (
            <span className="px-3 py-2 text-tinta/30">›</span>
          )}
        </div>
      )}

      <div className="flex rounded-lg bg-black/5 p-1">
        {VISTAS.map((x) => (
          <Link
            key={x.valor}
            href={enlace(mes, x.valor)}
            aria-current={vista === x.valor ? "page" : undefined}
            className={`flex-1 rounded-md py-2 text-center text-sm ${
              vista === x.valor ? "bg-white font-semibold shadow-sm" : "text-tinta/70"
            }`}
          >
            {x.texto}
          </Link>
        ))}
      </div>

      {vista === "resumen" ? (
        <>
          <section className="space-y-1 rounded-lg bg-white p-4 text-center shadow-sm">
            <p className="text-sm text-tinta/70">Ganancia real</p>
            <p className={`text-3xl font-semibold ${r.ganancia < 0 ? "text-red-700" : "text-primario"}`}>
              {formatoCOP(r.ganancia)}
            </p>
            <p className="text-xs text-tinta/70">Cuenta los viajes desde que se hacen, estén cobrados o no.</p>
          </section>
          <section className="space-y-1 rounded-lg bg-white p-4 shadow-sm">
            <Fila texto={`Viajes (${r.viajes})`} valor={formatoCOP(r.ingresos)} />
            <Fila texto="Comisión de conductores" valor={formatoCOP(r.comisiones)} />
            <Fila texto="Gastos" valor={formatoCOP(r.gastos)} />
            {/* "Otros (anteriores)" solo aparece si ese mes tiene gastos guardados con ese tipo. */}
            {TIPOS_GASTO_VISTA.filter((t) => t.valor !== "otros" || r.porTipo.otros > 0).map((t) => (
              <p key={t.valor} className="flex justify-between pl-4 text-sm text-tinta/70">
                <span>{t.texto}</span>
                <span>{formatoCOP(r.porTipo[t.valor])}</span>
              </p>
            ))}
          </section>
        </>
      ) : vista === "mantenimientos" ? (
        <>
          <section className="flex items-center justify-between rounded-lg bg-white p-4 shadow-sm">
            <div>
              <p className="text-sm text-tinta/70">Km actual</p>
              <p className="text-xl font-bold">{camion.data.km_actual.toLocaleString("es-CO")}</p>
              <p className="text-xs text-tinta/70">
                {camion.data.km_actualizado_en ? `Actualizado el ${camion.data.km_actualizado_en}` : "Sin lecturas todavía"}
              </p>
            </div>
            <Link href={`/camiones/${id}/km`} className="rounded-lg border border-primario px-3 py-2 text-sm font-semibold text-primario">
              Actualizar km
            </Link>
          </section>

          {programados.data!.length === 0 && <p className="text-center text-tinta/70">No hay mantenimientos programados.</p>}
          <ul className="space-y-3">
            {programados.data!.map((p) => {
              const e = estadoMantenimiento(
                { cadaKm: p.cada_km, cadaDias: p.cada_dias, ultimoKm: p.ultimo_km, ultimaFecha: p.ultima_fecha },
                camion.data!.km_actual,
                hoyBogota(),
              );
              const et = ETIQUETA[e.estado];
              return (
                <li key={p.id}>
                  <Link href={`/camiones/${id}/mantenimientos/${p.id}`} className="block space-y-1 rounded-lg bg-white p-4 shadow-sm">
                    <p className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{p.descripcion}</span>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${et.clase}`}>{et.texto}</span>
                    </p>
                    <p className="text-sm text-tinta/70">{e.texto}</p>
                    <p className="text-xs text-tinta/70">
                      Cada {[p.cada_km && `${p.cada_km.toLocaleString("es-CO")} km`, p.cada_dias && `${p.cada_dias} días`].filter(Boolean).join(" o ")}
                      {p.ultima_fecha && ` · último el ${p.ultima_fecha}`}
                      {p.ultimo_km !== null && ` a los ${p.ultimo_km.toLocaleString("es-CO")} km`}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <>
          {gastos.data!.length === 0 && <p className="text-center text-tinta/70">No hay gastos este mes.</p>}
          <ul className="space-y-2">
            {gastos.data!.map((g) => (
              <li key={g.id} className="rounded-lg bg-white p-3 shadow-sm">
                <p className="flex justify-between">
                  <span className="font-semibold">{texto(g.tipo)}</span>
                  <span className="font-semibold">{formatoCOP(g.monto)}</span>
                </p>
                <div className="flex items-center justify-between gap-2 text-sm text-tinta/70">
                  <span>
                    {g.fecha}
                    {g.km !== null && ` · ${g.km.toLocaleString("es-CO")} km`}
                    {g.nota && ` · ${g.nota}`}
                  </span>
                  {admin && <BorrarGasto camionId={id} gastoId={g.id} resumen={`${texto(g.tipo)} de ${formatoCOP(g.monto)} del ${g.fecha}`} />}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <Link
        href={vista === "mantenimientos" ? `/camiones/${id}/mantenimientos/nuevo` : `/gastos/nuevo?camion=${id}`}
        className="block rounded-lg border border-primario px-3 py-3 text-center font-semibold text-primario"
      >
        {vista === "mantenimientos" ? "Agregar mantenimiento" : "Agregar gasto"}
      </Link>
    </main>
  );
}
