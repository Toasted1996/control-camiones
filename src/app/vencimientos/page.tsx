import Link from "next/link";
import { filasPapeles, SELECT_PAPELES } from "@/lib/consultas-papeles";
import { hoyBogota } from "@/lib/hoy";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { estadoPapel, type EstadoPapel } from "@/lib/papeles";

const ETIQUETA: Record<EstadoPapel, { texto: string; clase: string }> = {
  vencido: { texto: "Vencido", clase: "bg-red-100 text-red-800" },
  por_vencer: { texto: "Por vencer", clase: "bg-amber-100 text-amber-800" },
  vigente: { texto: "Vigente", clase: "bg-green-100 text-green-800" },
};

// Vencimientos: SOAT, técnico-mecánica y seguro de cada camión, y la licencia de cada conductor.
// Primero los que vencen antes; tocar uno abre la renovación.
export default async function Vencimientos() {
  const hoy = hoyBogota();
  const supabase = await crearClienteServidor();
  const [r, config] = await Promise.all([
    supabase.from("documentos").select(SELECT_PAPELES).order("vence"),
    supabase.from("config").select("dias_aviso_papeles").single(),
  ]);
  for (const x of [r, config]) if (x.error) throw new Error(x.error.message);
  const papeles = filasPapeles(r.data);

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <Link href="/mas" className="text-sm text-primario">← Más</Link>
      <h1 className="text-2xl font-semibold">Vencimientos</h1>

      <Link href="/vencimientos/nuevo" className="block rounded-lg bg-primario px-3 py-3 text-center font-semibold text-white">
        Agregar papel
      </Link>

      {papeles.length === 0 && <p className="text-center text-tinta/70">Aún no hay papeles registrados.</p>}
      <ul className="space-y-3">
        {papeles.map((p) => {
          const e = ETIQUETA[estadoPapel(p.vence, hoy, config.data!.dias_aviso_papeles)];
          return (
            <li key={p.id}>
              <Link href={`/vencimientos/${p.id}`} className="block space-y-1 rounded-lg bg-white p-4 shadow-sm">
                <p className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{p.titulo}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${e.clase}`}>{e.texto}</span>
                </p>
                <p className="text-sm text-tinta/70">Vence el {p.vence}</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
