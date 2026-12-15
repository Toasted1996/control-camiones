import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { cerrarSesion } from "./acciones";
import AvisosPush from "./AvisosPush";

// Más: acceso a lo que no cabe en la barra: vencimientos, conductores, clientes y los avisos del teléfono.
const ENTRADAS = [
  { href: "/vencimientos", texto: "Vencimientos", detalle: "SOAT, técnico-mecánica, seguro y licencias" },
  { href: "/conductores", texto: "Conductores", detalle: "Comisión y lo que se les debe" },
  { href: "/clientes", texto: "Clientes", detalle: "Plazo de pago y retenciones" },
  { href: "/mas/clave", texto: "Cambiar la clave", detalle: "La clave con la que entras" },
];

export default async function Mas() {
  const supabase = await crearClienteServidor();
  const config = await supabase.from("config").select("hora_aviso").single();
  if (config.error) throw new Error(config.error.message);

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <h1 className="text-2xl font-semibold">Más</h1>
      <ul className="space-y-3">
        {ENTRADAS.map((e) => (
          <li key={e.href}>
            <Link href={e.href} className="block rounded-lg bg-white p-4 shadow-sm">
              <p className="font-semibold">{e.texto}</p>
              <p className="text-sm text-tinta/70">{e.detalle}</p>
            </Link>
          </li>
        ))}
        <li>
          {/* <a> y no Link, para que no se precargue; sin `download`, para que un error se vea y no se guarde. */}
          <a href="/api/respaldo" className="block rounded-lg bg-white p-4 shadow-sm">
            <p className="font-semibold">Descargar respaldo</p>
            <p className="text-sm text-tinta/70">Todos tus datos en un archivo</p>
          </a>
        </li>
      </ul>
      {/* config.hora_aviso llega como "07:00:00": se muestra "07:00". */}
      <AvisosPush hora={config.data.hora_aviso.slice(0, 5)} />
      <form action={cerrarSesion}>
        <button className="w-full rounded-lg border border-black/20 bg-white px-3 py-3 font-semibold text-red-700">
          Cerrar sesión
        </button>
      </form>
    </main>
  );
}
