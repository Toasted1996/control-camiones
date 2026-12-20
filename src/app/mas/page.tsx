import Link from "next/link";
import { formatoCOP } from "@/dominio/dinero";
import { leerSinEmitir, SELECT_TOTALES, totalesCobro, VISTA_TOTALES } from "@/lib/consultas-cobros";
import { filasPapeles, SELECT_PAPELES } from "@/lib/consultas-papeles";
import { hoyBogota } from "@/lib/hoy";
import { estadoPapel } from "@/lib/papeles";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { cerrarSesion } from "./acciones";
import { EstadoAvisos } from "./AvisosPush";

const fila = "flex items-center justify-between gap-3 p-4";

// Más: lo que no cabe en la barra, agrupado. Cada fila del negocio muestra su cifra sin tener que entrar.
export default async function Mas() {
  const supabase = await crearClienteServidor();
  const [papeles, comisiones, cuentas, sinEmitir] = await Promise.all([
    supabase.from("documentos").select(SELECT_PAPELES),
    supabase.from("comision_por_pagar").select("por_pagar"),
    supabase.from(VISTA_TOTALES).select(SELECT_TOTALES).single(),
    leerSinEmitir(supabase),
  ]);
  for (const r of [papeles, comisiones, cuentas]) if (r.error) throw new Error(r.error.message);

  const hoy = hoyBogota();
  const vencidos = filasPapeles(papeles.data).filter((p) => estadoPapel(p.vence, hoy) === "vencido").length;
  const comision = comisiones.data!.reduce((s, c: { por_pagar: number }) => s + c.por_pagar, 0);
  const { porCobrar } = totalesCobro(cuentas.data);

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <h1 className="text-2xl font-semibold">Más</h1>

      <Grupo titulo="Tu negocio">
        <Entrada href="/vencimientos" texto="Vencimientos">
          <span className={vencidos ? "text-red-700" : "text-tinta/70"}>
            {vencidos === 0 ? "Sin vencidos" : vencidos === 1 ? "1 vencido" : `${vencidos} vencidos`}
          </span>
        </Entrada>
        <Entrada href="/conductores" texto="Conductores">
          <span className="text-tinta/70">{formatoCOP(comision)} por pagar</span>
        </Entrada>
        <Entrada href="/clientes" texto="Clientes">
          <span className="text-tinta/70">deben {formatoCOP(porCobrar + sinEmitir)}</span>
        </Entrada>
      </Grupo>

      <Grupo titulo="Avisos">
        <Entrada href="/mas/avisos" texto="Avisos en este teléfono">
          <EstadoAvisos />
        </Entrada>
      </Grupo>

      <Grupo titulo="Cuenta">
        <Entrada href="/mas/clave" texto="Cambiar la clave" />
        {/* <a> y no Link, para que no se precargue; sin `download`, para que un error se vea y no se guarde. */}
        <li>
          <a href="/api/respaldo" className={fila}>
            <span className="font-semibold">Descargar respaldo</span>
          </a>
        </li>
        <li>
          <form action={cerrarSesion}>
            <button className={`${fila} w-full font-semibold text-red-700`}>Cerrar sesión</button>
          </form>
        </li>
      </Grupo>
    </main>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold uppercase text-tinta/70">{titulo}</h2>
      <ul className="divide-y divide-black/10 rounded-lg bg-white shadow-sm">{children}</ul>
    </section>
  );
}

function Entrada({ href, texto, children }: { href: string; texto: string; children?: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className={fila}>
        <span className="font-semibold">{texto}</span>
        <span className="text-right text-sm">{children}</span>
      </Link>
    </li>
  );
}
