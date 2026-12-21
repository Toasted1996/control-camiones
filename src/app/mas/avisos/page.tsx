import Link from "next/link";
import { esAdmin } from "@/lib/rol";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import AvisosPush from "../AvisosPush";
import FormularioAvisos from "./FormularioAvisos";

// Avisos: activarlos en este teléfono, probarlos, a qué hora llegan y cada cuánto se repiten.
export default async function AjustesAvisos() {
  const supabase = await crearClienteServidor();
  const admin = await esAdmin(supabase);
  const { data, error } = await supabase
    .from("config")
    .select("hora_aviso, dias_recordatorio_deuda, dias_aviso_papeles")
    .single();
  if (error) throw new Error(error.message);

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <Link href="/mas" className="text-sm text-primario">← Más</Link>
      <h1 className="text-2xl font-semibold">Avisos</h1>
      {/* config.hora_aviso llega como "07:00:00": se muestra "07:00". */}
      <AvisosPush hora={data.hora_aviso.slice(0, 5)} />
      {admin && (
        <FormularioAvisos
          hora={String(Number(data.hora_aviso.slice(0, 2)))}
          diasDeuda={String(data.dias_recordatorio_deuda)}
          diasPapeles={String(data.dias_aviso_papeles)}
        />
      )}
    </main>
  );
}
