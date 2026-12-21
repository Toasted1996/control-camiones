import Link from "next/link";
import FondoCarretera from "@/components/FondoCarretera";
import Placa from "@/components/Placa";
import { formatoCOP } from "@/dominio/dinero";
import { limitesMes, nombreMes } from "@/dominio/fechas";
import { leerSinEmitir, SELECT_TOTALES, totalesCobro, VISTA_TOTALES } from "@/lib/consultas-cobros";
import { resumirMes, SELECT_GASTOS_MES, SELECT_VIAJES_MES } from "@/lib/consultas-camiones";
import { filasPapeles, SELECT_PAPELES } from "@/lib/consultas-papeles";
import { hoyBogota } from "@/lib/hoy";
import { armarAvisos } from "@/lib/avisos";
import { esAdmin } from "@/lib/rol";
import { crearClienteServidor } from "@/lib/supabase/servidor";

// Inicio: resumen del mes (ganancia, por cobrar y vencido) y los camiones, cada uno con su ganancia
// del mes; tocar una placa abre el detalle del camión.
export default async function Inicio() {
  const hoy = hoyBogota();
  const mes = hoy.slice(0, 7);
  const { desde, hasta } = limitesMes(mes);
  const supabase = await crearClienteServidor();
  const admin = await esAdmin(supabase);
  const [camiones, viajes, gastos, cuentas, papeles, programados, config, comisiones] = await Promise.all([
    supabase.from("camiones").select("id, placa, nombre, km_actual, km_actualizado_en").eq("activo", true).order("placa"),
    supabase.from("viajes").select(SELECT_VIAJES_MES).gte("fecha", desde).lt("fecha", hasta),
    supabase.from("gastos").select(SELECT_GASTOS_MES).gte("fecha", desde).lt("fecha", hasta),
    supabase.from(VISTA_TOTALES).select(SELECT_TOTALES).single(),
    supabase.from("documentos").select(SELECT_PAPELES).order("vence"),
    supabase
      .from("mantenimientos_programados")
      .select("id, camion_id, descripcion, cada_km, cada_dias, ultimo_km, ultima_fecha")
      .eq("activo", true),
    supabase.from("config").select("dias_aviso_papeles").single(),
    supabase.from("comision_por_pagar").select("por_pagar"),
  ]);
  for (const r of [camiones, viajes, gastos, cuentas, papeles, programados, config, comisiones]) if (r.error) throw new Error(r.error.message);

  const sinEmitir = await leerSinEmitir(supabase);

  // Lo que requiere atención: papeles, mantenimientos y km. Son pocas filas por camión.
  const avisos = armarAvisos(
    {
      papeles: filasPapeles(papeles.data),
      camiones: camiones.data!,
      programados: programados.data!,
      diasPapel: config.data!.dias_aviso_papeles,
    },
    hoy,
  );

  const porCamion = camiones.data!.map((c) => ({ ...c, ...resumirMes(viajes.data, gastos.data, c.id) }));
  const ganancia = porCamion.reduce((s, c) => s + c.ganancia, 0);
  const { porCobrar, vencido } = totalesCobro(cuentas.data);
  // Lo que se les debe a los conductores: la vista suma por conductor, aquí se junta todo.
  const comisionPorPagar = comisiones.data!.reduce((s, c: { por_pagar: number }) => s + c.por_pagar, 0);

  return (
    // -mb-16 + pb-16: la carretera llega hasta el borde inferior, bajo el relleno que deja el layout
    // para el distintivo de Netlify.
    <div className="relative -mb-16 flex flex-1 flex-col overflow-hidden pb-16">
      <FondoCarretera />
      <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-4">
        <div>
          <h1 className="text-2xl font-semibold">Inicio</h1>
          <p className="text-sm text-tinta/70 first-letter:uppercase">{nombreMes(mes)}</p>
        </div>

        <Link href="/viajes/nuevo" className="block rounded-lg bg-primario px-3 py-3 text-center font-semibold text-white">
          Nuevo viaje
        </Link>

        <section className="space-y-2">
          <Dato texto="Ganancia" valor={formatoCOP(ganancia)} rojo={ganancia < 0} grande />
          <div className="grid grid-cols-2 gap-2">
            <Dato texto="Por cobrar" valor={formatoCOP(porCobrar)} />
            <Dato texto="Vencido" valor={formatoCOP(vencido)} rojo={vencido > 0} />
          </div>
          {sinEmitir > 0 && (
            <Link href="/viajes" className="block rounded-lg bg-amber-100 p-3 text-sm text-amber-900">
              Además, {formatoCOP(sinEmitir)} en viajes sin cuenta de cobro.
            </Link>
          )}
          <Link href="/conductores" className="block">
            <Dato texto="Comisiones por pagar" valor={formatoCOP(comisionPorPagar)} />
          </Link>
        </section>

        {avisos.length > 0 && (
          <section className="space-y-1 rounded-lg bg-white p-4 shadow-sm">
            <p className="text-sm text-tinta/70">Avisos</p>
            {avisos.map((a) => (
              <Link key={a.clave} href={a.href} className="flex justify-between gap-2 py-1 text-sm">
                <span>{a.titulo}</span>
                <span className={a.rojo ? "text-right font-semibold text-red-700" : "text-right text-amber-700"}>{a.texto}</span>
              </Link>
            ))}
          </section>
        )}

        <ul className="space-y-2">
          {porCamion.map((c, i) => (
            <li key={c.id}>
              <Link href={`/camiones/${c.id}`} className="flex items-center justify-between gap-3 rounded-lg bg-white p-3 shadow-sm">
                <Placa placa={c.placa} indice={i} />
                <span className="min-w-0 text-right">
                  {c.nombre && <span className="block truncate text-sm text-tinta/70">{c.nombre}</span>}
                  <span className="block text-xs text-tinta/70">Ganancia del mes</span>
                  <span className={`block font-bold ${c.ganancia < 0 ? "text-red-700" : ""}`}>{formatoCOP(c.ganancia)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {admin && (
          <Link href="/camiones/nuevo" className="mx-auto rounded-lg bg-white px-4 py-2 text-sm font-semibold text-primario shadow-sm">
            + Agregar camión
          </Link>
        )}
      </main>
    </div>
  );
}

function Dato({
  texto,
  valor,
  rojo = false,
  grande = false,
}: {
  texto: string;
  valor: string;
  rojo?: boolean;
  grande?: boolean;
}) {
  return (
    <div className="rounded-lg bg-white p-4 shadow-sm">
      <p className="text-sm text-tinta/70">{texto}</p>
      <p className={`font-bold ${grande ? "text-3xl" : "text-xl"} ${rojo ? "text-red-700" : ""}`}>{valor}</p>
    </div>
  );
}
