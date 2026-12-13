import type { SupabaseClient } from "@supabase/supabase-js";
import { sendNotification, setVapidDetails, WebPushError } from "web-push";
import type { Notificacion } from "./push";

// Envía una notificación a todos los teléfonos suscritos (tabla push_suscripciones).
// Las suscripciones que el servicio de push da por muertas (404/410: se desinstaló la app o se
// quitó el permiso) se borran para no seguir intentando.
export async function enviarATodas(supabase: SupabaseClient, n: Notificacion) {
  const publica = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privada = process.env.VAPID_PRIVATE_KEY;
  const sujeto = process.env.VAPID_SUBJECT;
  if (!publica || !privada || !sujeto) throw new Error("Faltan las llaves VAPID");
  setVapidDetails(sujeto, publica, privada);

  const { data, error } = await supabase.from("push_suscripciones").select("id, endpoint, p256dh, auth");
  if (error) throw new Error(error.message);

  const carga = JSON.stringify(n);
  const muertas: string[] = [];
  let enviadas = 0;

  await Promise.all(
    data.map(async (s) => {
      try {
        // TTL: si el teléfono está apagado, el aviso espera hasta 12 horas.
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, carga, {
          TTL: 60 * 60 * 12,
        });
        enviadas++;
      } catch (e) {
        if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) muertas.push(s.id);
        else console.error("push", e);
      }
    }),
  );

  if (muertas.length) await supabase.from("push_suscripciones").delete().in("id", muertas);
  return { suscripciones: data.length, enviadas, borradas: muertas.length };
}
