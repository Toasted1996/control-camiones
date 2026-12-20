import { estadoViaje, saldoCuenta } from "@/dominio/cobros";
import { uno } from "./uno";

// Select que comparten las pantallas de viajes. `cuenta` son las columnas de cuentas_cobro.
const selectViaje = (cuenta: string) =>
  "id, camion_id, conductor_id, fecha, tipo, condicion_pago, clientes(nombre, contacto, plazo_dias), camiones(placa), conductores(nombre), " +
  `tramos(id, sentido, manifiesto, origen, destino, monto, comision_pct, comision_monto, comision_estado, cuentas_cobro(${cuenta}, pagos(id, fecha, monto, retefuente, ica, tipo)))`;

// Detalle, cuenta de cobro y emisión: incluye el documento guardado.
export const SELECT_VIAJE = selectViaje("id, documento, emitida, fecha_emision, vence");
// Lista: sin el documento (puede pesar y la lista no lo muestra).
export const SELECT_VIAJE_LISTA = selectViaje("id, emitida, fecha_emision, vence");

type Pago = { id?: string; fecha?: string; monto: number; retefuente: number; ica: number; tipo: string };
// Datos de quien cobra: se escriben en cada emisión (el sistema no sabe quién es el dueño del camión).
export type DatosPago = {
  quien: string;
  nit: string;
  direccion: string;
  telefono: string;
  banco: string;
  tipoCuenta: string;
  numero: string;
};

// La cuenta de cobro tal como se entrega. Al emitir se guarda completa (cuentas_cobro.documento)
// y de ahí se muestra siempre: es el histórico, no cambia si después cambia el viaje o el cliente.
export type DocumentoCuenta = {
  cliente: { nombre: string; contacto: string | null };
  fechaServicio: string;
  placa: string;
  tramos: { sentido: string; origen: string | null; destino: string | null; monto: number; anticipo: number }[];
  total: number;
  anticipo: number;
  // Lo que falta por cobrar: ya descuenta abonos y retenciones, pero el documento no los muestra.
  aCobrar: number;
  datos: DatosPago;
  emision: string | null; // null en la vista previa; la base los fija al emitir
  vence: string | null;
};

// Arma el documento a partir del viaje y los datos de quien cobra. Lo usa la vista previa en pantalla
// y la acción de emitir (que lo guarda): una sola fuente para lo que se ve y lo que se guarda.
export function documentoDe(v: ViajeResumen, datos: DatosPago): DocumentoCuenta {
  return {
    cliente: { nombre: v.cliente.nombre, contacto: v.cliente.contacto },
    fechaServicio: v.fecha,
    placa: v.placa,
    tramos: v.tramos.map((t) => ({
      sentido: t.sentido,
      origen: t.origen,
      destino: t.destino,
      monto: t.monto,
      anticipo: t.anticipo,
    })),
    total: v.total,
    anticipo: v.anticipo,
    aCobrar: v.saldo, // tiene en cuenta todos los pagos y retenciones (saldoCuenta)
    datos,
    emision: v.emision,
    vence: v.vence,
  };
}

type Cuenta = {
  id: string;
  documento?: DocumentoCuenta | null; // ausente en la lista (SELECT_VIAJE_LISTA)
  emitida: boolean;
  fecha_emision: string | null;
  vence: string | null;
  pagos: Pago[];
};
type Fila = {
  id: string;
  camion_id: string;
  conductor_id: string;
  fecha: string;
  tipo: string;
  condicion_pago: string;
  clientes: { nombre: string; contacto: string | null; plazo_dias: number | null };
  camiones: { placa: string };
  conductores: { nombre: string };
  tramos: {
    id: string;
    sentido: string;
    manifiesto: string;
    origen: string | null;
    destino: string | null;
    monto: number;
    comision_pct: number;
    comision_monto: number;
    comision_estado: string;
    // 1 a 1: PostgREST devuelve objeto; se acepta lista por si cambia.
    cuentas_cobro: Cuenta | Cuenta[] | null;
  }[];
};

// Convierte una fila de Supabase en los números que muestran las pantallas.
// El saldo sale de saldoCuenta (dominio): total − pagos (anticipo incluido) − retenciones.
// Recibe `unknown` porque el cliente de Supabase no tiene tipos generados: la forma la fija SELECT_VIAJE.
export function resumirViaje(fila: unknown) {
  const f = fila as Fila;
  const cuentaDe = (t: Fila["tramos"][number]) => (t.cuentas_cobro ? uno(t.cuentas_cobro) : null);
  const ordenados = [...f.tramos].sort((a, b) => Number(b.sentido === "ida") - Number(a.sentido === "ida"));
  // El documento es uno por viaje y se emite junto: se lee de la cuenta del tramo de ida.
  const cuentaIda = cuentaDe(ordenados[0]);
  const tramos = ordenados
    .map((t) => {
      const pagos = cuentaDe(t)?.pagos ?? [];
      const anticipo = pagos.filter((p) => p.tipo === "anticipo").reduce((s, p) => s + p.monto, 0);
      const saldo = saldoCuenta(t.monto, pagos);
      return {
        tramoId: t.id,
        cuentaId: cuentaDe(t)?.id ?? null,
        sentido: t.sentido,
        manifiesto: t.manifiesto,
        origen: t.origen,
        destino: t.destino,
        monto: t.monto,
        comision: t.comision_monto,
        comisionEstado: t.comision_estado,
        anticipo,
        pagado: t.monto - saldo,
        saldo,
        // Los pagos que se pueden borrar desde el detalle: el anticipo no, es parte del viaje.
        pagos: pagos.flatMap((p) =>
          p.tipo !== "anticipo" && p.id
            ? [{ id: p.id, fecha: p.fecha ?? "", tipo: p.tipo, monto: p.monto, retefuente: p.retefuente, ica: p.ica }]
            : [],
        ),
      };
    });
  const suma = (k: "monto" | "comision" | "anticipo" | "pagado" | "saldo") =>
    tramos.reduce((s, t) => s + t[k], 0);
  const total = suma("monto");
  const pagado = suma("pagado");
  return {
    id: f.id,
    camionId: f.camion_id,
    conductorId: f.conductor_id,
    // Porcentaje con el que se registró el viaje: se conserva al corregirlo.
    comisionPct: Number(ordenados[0].comision_pct),
    tieneAbonos: f.tramos.some((t) => cuentaDe(t)?.pagos.some((p) => p.tipo !== "anticipo")),
    fecha: f.fecha,
    tipo: f.tipo,
    condicion: f.condicion_pago,
    cliente: f.clientes,
    placa: f.camiones.placa,
    conductor: f.conductores.nombre,
    tramos,
    total,
    comision: suma("comision"),
    // Solo la comisión que el conductor se quedó del anticipo se resta de lo que devuelve.
    comisionDescontada: tramos.filter((t) => t.comisionEstado === "descontada").reduce((s, t) => s + t.comision, 0),
    comisionPorPagar: tramos.filter((t) => t.comisionEstado === "por_pagar").reduce((s, t) => s + t.comision, 0),
    anticipo: suma("anticipo"),
    pagado,
    saldo: suma("saldo"),
    emitida: !!cuentaIda?.emitida,
    documento: cuentaIda?.documento ?? null,
    emision: cuentaIda?.fecha_emision ?? null,
    vence: cuentaIda?.vence ?? null,
    estado: estadoViaje(total, pagado, !!cuentaIda?.emitida),
  };
}

export type ViajeResumen = ReturnType<typeof resumirViaje>;

// Todo lo que impide corregir o borrar un viaje (vacío = se puede). Mismas reglas y textos que la base
// (migración 0015), que es la que de verdad lo impide; aquí se listan todas para que se vea cuánto falta.
export function motivosBloqueo(v: ViajeResumen): string[] {
  const motivos: string[] = [];
  if (v.emitida) motivos.push("La cuenta de cobro ya está emitida: el viaje no se puede cambiar");
  if (v.tieneAbonos) motivos.push("El viaje tiene abonos registrados: bórralos primero");
  if (v.tramos.some((t) => t.comisionEstado !== "por_pagar")) {
    motivos.push("La comisión ya está descontada o pagada: vuélvela a «por pagar» primero");
  }
  return motivos;
}

// El primero de esos motivos (null = se puede).
export const motivoBloqueo = (v: ViajeResumen): string | null => motivosBloqueo(v)[0] ?? null;

const CAMPOS_COBRO = ["quien", "nit", "direccion", "telefono", "banco", "tipoCuenta", "numero"] as const;

// Datos de quien cobra guardados en una cuenta ya emitida (cuentas_cobro.documento), para no escribirlos
// de nuevo en la siguiente. Devuelve null si la fila no trae datos.
export function datosDeCuenta(fila: unknown): DatosPago | null {
  const datos = (fila as { documento?: { datos?: Record<string, unknown> } } | null)?.documento?.datos;
  if (!datos) return null;
  return Object.fromEntries(CAMPOS_COBRO.map((k) => [k, typeof datos[k] === "string" ? (datos[k] as string) : ""])) as DatosPago;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Filtros de la lista de Viajes que llegan por la URL (la escribe cualquiera): lo que no sea un id de
// camión ni un mes "AAAA-MM" se ignora, para no mandarle a la base un valor que la haga fallar.
export function filtrosViajes(camion = "", mes = "") {
  return {
    camion: UUID.test(camion) ? camion : "",
    mes: /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) ? mes : "",
  };
}

// Texto de la búsqueda de la lista de Viajes, listo para el filtro `or` de PostgREST: coma, paréntesis,
// comillas, % y * (y la barra) son parte de su sintaxis y romperían la consulta, así que se cambian por espacio.
export const textoBusqueda = (q: string) => q.replace(/[,()"%*\\]/g, " ").replace(/\s+/g, " ").trim();

// "Igual que el último viaje": lo que se repite de un viaje a otro (camión, conductor, empresa,
// condición de pago, ruta y montos), como texto para el formulario. El manifiesto y el anticipo son de
// cada viaje, así que quedan vacíos; la fecha la pone el formulario (hoy).
export function plantillaDeViaje(v: ViajeResumen) {
  return {
    camionId: v.camionId,
    conductorId: v.conductorId,
    cliente: v.cliente.nombre,
    condicion: v.condicion,
    tramos: v.tramos.map((t) => ({
      manifiesto: "",
      origen: t.origen ?? "",
      destino: t.destino ?? "",
      monto: String(t.monto),
      anticipo: "",
    })),
  };
}

// Lo que debe un cliente, a partir de sus viajes: `porCobrar` y `vencido` cuentan solo cuentas ya
// emitidas (igual que Cobros); `sinEmitir` es lo de viajes a los que todavía no se les emitió cuenta.
export function saldoCliente(viajes: ViajeResumen[], hoy: string) {
  let porCobrar = 0;
  let vencido = 0;
  let sinEmitir = 0;
  for (const v of viajes) {
    if (v.saldo <= 0) continue;
    if (!v.emitida) sinEmitir += v.saldo;
    else {
      porCobrar += v.saldo;
      if (v.vence && v.vence < hoy) vencido += v.saldo;
    }
  }
  return { porCobrar, vencido, sinEmitir };
}
