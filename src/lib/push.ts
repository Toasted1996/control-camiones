import type { Alerta, EntradaAlertas } from "@/dominio/alertas";
import { filasPapeles } from "./consultas-papeles";
import { uno } from "./uno";

// Reglas de las notificaciones push, sin red ni base: qué suscripción es válida, cuándo es la hora
// de avisar y cómo se resumen las alertas del día en una sola notificación.

// Lo que recibe el service worker (public/sw.js) y muestra en el teléfono.
export type Notificacion = { titulo: string; cuerpo: string; url: string };

export type Suscripcion = { endpoint: string; p256dh: string; auth: string };

const texto = (x: unknown) => (typeof x === "string" && x.trim() ? x.trim() : null);

// Valida lo que manda el navegador (PushSubscription.toJSON()) antes de guardarlo.
export function validarSuscripcion(x: unknown): { ok: true; datos: Suscripcion } | { ok: false; error: string } {
  const s = (x ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  const endpoint = texto(s.endpoint);
  const p256dh = texto(s.keys?.p256dh);
  const auth = texto(s.keys?.auth);
  if (!endpoint || !endpoint.startsWith("https://")) return { ok: false, error: "Suscripción inválida" };
  if (!p256dh || !auth) return { ok: false, error: "Suscripción inválida" };
  return { ok: true, datos: { endpoint, p256dh, auth } };
}

// config.hora_aviso llega como "07:00:00". La tarea programada corre cada hora y solo envía en esa.
export const esHoraDeAviso = (horaAviso: string, horaActual: number) => Number(horaAviso.slice(0, 2)) === horaActual;

const MAX_LINEAS = 4;

// Junta las alertas del día en una notificación. Tocarla abre Cobros, Vencimientos o, si hay de los
// dos tipos, el Inicio. Sin alertas no hay notificación.
export function armarNotificacion(alertas: Alerta[]): Notificacion | null {
  if (!alertas.length) return null;

  const tipos = new Set(alertas.map((a) => a.tipo));
  const url = tipos.size > 1 ? "/" : tipos.has("deuda") ? "/cobros" : tipos.has("papel") ? "/vencimientos" : "/";

  if (alertas.length === 1) return { titulo: alertas[0].titulo, cuerpo: alertas[0].detalle, url };

  const lineas = alertas.slice(0, MAX_LINEAS).map((a) => `${a.titulo}: ${a.detalle}`);
  const resto = alertas.length - MAX_LINEAS;
  if (resto > 0) lineas.push(`y ${resto} más`);
  return { titulo: `${alertas.length} avisos`, cuerpo: lineas.join("\n"), url };
}

// La llave pública VAPID viene en base64url; el navegador la pide en bytes (applicationServerKey).
export function claveVapid(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

// Consultas de la tarea de avisos (api/cron/avisos):
// - saldos: cuentas emitidas con saldo y ya vencidas, de la vista cuentas_saldo (el saldo viene calculado).
// - cuentas: esas mismas cuentas en la tabla, con número, cliente y último aviso (la vista no los tiene).
// - papeles: sin renovar, con último aviso.
// - mantenimientos: programados activos, con el camión (placa y km) y el último aviso.
export const SELECT_SALDOS_PUSH = "id, saldo, vence";
export const SELECT_CUENTAS_PUSH = "id, numero, ultimo_aviso_en, tramos(viajes(clientes(nombre)))";
export const SELECT_PAPELES_PUSH = "id, tipo, vence, ultimo_aviso_en, camiones(placa), conductores(nombre)";
export const SELECT_MANTENIMIENTOS_PUSH =
  "id, descripcion, cada_km, cada_dias, ultimo_km, ultima_fecha, ultimo_aviso_en, camiones(placa, km_actual)";

type SaldoFila = { id: string; saldo: number; vence: string };
type CuentaFila = { id: string; numero: string | null; ultimo_aviso_en: string | null; tramos: unknown };
type PapelFila = { id: string; ultimo_aviso_en: string | null };
type MantenimientoFila = {
  id: string;
  descripcion: string;
  cada_km: number | null;
  cada_dias: number | null;
  ultimo_km: number | null;
  ultima_fecha: string | null;
  ultimo_aviso_en: string | null;
  camiones: { placa: string; km_actual: number } | { placa: string; km_actual: number }[];
};

// Junta las consultas en la entrada de calcularAlertas, que decide qué toca avisar hoy.
// "Cuenta 12 · Acme", "SOAT · ABC123" y "Cambio de aceite · ABC123" como títulos, igual que en el resto de la app.
export function entradaPush(saldos: unknown, cuentas: unknown, papeles: unknown, mantenimientos: unknown): EntradaAlertas {
  const porId = new Map(((cuentas ?? []) as CuentaFila[]).map((c) => [c.id, c]));
  const avisoPapel = new Map(((papeles ?? []) as PapelFila[]).map((p) => [p.id, p.ultimo_aviso_en]));

  return {
    cuentas: ((saldos ?? []) as SaldoFila[]).flatMap((s) => {
      const c = porId.get(s.id);
      if (!c) return [];
      const viaje = uno(uno(c.tramos as { viajes: unknown } | { viajes: unknown }[]).viajes as { clientes: unknown });
      const cliente = uno(viaje.clientes as { nombre: string } | { nombre: string }[]).nombre;
      const titulo = c.numero ? `Cuenta ${c.numero} · ${cliente}` : `Cuenta · ${cliente}`;
      return [{ id: s.id, titulo, saldo: s.saldo, vence: s.vence, ultimoAviso: c.ultimo_aviso_en }];
    }),
    papeles: filasPapeles(papeles).map((p) => ({ ...p, completado: false, ultimoAviso: avisoPapel.get(p.id) ?? null })),
    camiones: [],
    mantenimientos: ((mantenimientos ?? []) as MantenimientoFila[]).map((m) => {
      const camion = uno(m.camiones);
      return {
        id: m.id,
        titulo: `${m.descripcion} · ${camion.placa}`,
        programado: { cadaKm: m.cada_km, cadaDias: m.cada_dias, ultimoKm: m.ultimo_km, ultimaFecha: m.ultima_fecha },
        kmActual: camion.km_actual,
        ultimoAviso: m.ultimo_aviso_en,
      };
    }),
  };
}
