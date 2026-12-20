import { calcularAlertas } from "@/dominio/alertas";
import { enviarATodas } from "@/lib/enviar-push";
import { horaBogota, hoyBogota } from "@/lib/hoy";
import {
  armarNotificacion,
  entradaPush,
  esHoraDeAviso,
  SELECT_CUENTAS_PUSH,
  SELECT_MANTENIMIENTOS_PUSH,
  SELECT_PAPELES_PUSH,
  SELECT_SALDOS_PUSH,
} from "@/lib/push";
import { crearClienteServicio } from "@/lib/supabase/servicio";

// Tarea de avisos: la llama cada hora la función programada de Netlify (netlify/functions/avisos.mts).
// Solo envía a la hora de config.hora_aviso (hora de Colombia); ?forzar=1 envía ya, para probar.
// Avisa cuentas vencidas con saldo, papeles por vencer o vencidos y mantenimientos que ya tocan, con la
// frecuencia de calcularAlertas (las deudas cada config.dias_recordatorio_deuda días; papeles y
// mantenimientos cada semana), y marca lo avisado.
// No pasa por proxy.ts: la protege CRON_SECRET.
export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || request.headers.get("authorization") !== `Bearer ${secreto}`) {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }

  const supabase = crearClienteServicio();
  const config = await supabase.from("config").select("hora_aviso, dias_recordatorio_deuda, dias_aviso_papeles").single();
  if (config.error) return Response.json({ error: config.error.message }, { status: 500 });

  const forzar = new URL(request.url).searchParams.has("forzar");
  if (!forzar && !esHoraDeAviso(config.data.hora_aviso, horaBogota())) {
    return Response.json({ enviado: false, motivo: "No es la hora del aviso" });
  }

  const hoy = hoyBogota();
  const [saldos, papeles, mantenimientos] = await Promise.all([
    supabase.from("cuentas_saldo").select(SELECT_SALDOS_PUSH).eq("emitida", true).gt("saldo", 0).lt("vence", hoy),
    supabase.from("documentos").select(SELECT_PAPELES_PUSH).eq("completado", false),
    supabase.from("mantenimientos_programados").select(SELECT_MANTENIMIENTOS_PUSH).eq("activo", true),
  ]);
  if (saldos.error || papeles.error) {
    return Response.json({ error: (saldos.error ?? papeles.error)!.message }, { status: 500 });
  }

  // Los mantenimientos no frenan los avisos de cobros y papeles: si su consulta falla, se registra y se sigue.
  if (mantenimientos.error) console.error("avisos: mantenimientos", mantenimientos.error.message);

  const ids = saldos.data.map((s) => s.id);
  const cuentas = ids.length
    ? await supabase.from("cuentas_cobro").select(SELECT_CUENTAS_PUSH).in("id", ids)
    : { data: [], error: null };
  if (cuentas.error) return Response.json({ error: cuentas.error.message }, { status: 500 });

  const alertas = calcularAlertas(
    entradaPush(saldos.data, cuentas.data, papeles.data, mantenimientos.data),
    hoy,
    { cadaDeuda: config.data.dias_recordatorio_deuda, diasPapel: config.data.dias_aviso_papeles },
  );
  const notificacion = armarNotificacion(alertas);
  if (!notificacion) return Response.json({ enviado: false, motivo: "Nada que avisar" });

  const envio = await enviarATodas(supabase, notificacion);

  // Solo se marca como avisado si llegó a algún teléfono; si no, se intenta en la próxima.
  if (envio.enviadas > 0) {
    const de = (tipo: string) => alertas.filter((a) => a.tipo === tipo && a.id).map((a) => a.id!);
    const marcas = await Promise.all([
      supabase.from("cuentas_cobro").update({ ultimo_aviso_en: hoy }).in("id", de("deuda")),
      supabase.from("documentos").update({ ultimo_aviso_en: hoy }).in("id", de("papel")),
      supabase.from("mantenimientos_programados").update({ ultimo_aviso_en: hoy }).in("id", de("mantenimiento")),
    ]);
    for (const m of marcas) if (m.error) console.error("avisos: no se pudo marcar", m.error.message);
  }

  return Response.json({ enviado: envio.enviadas > 0, alertas: alertas.length, ...envio });
}
