"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CamionAnimado from "@/components/CamionAnimado";
import Fila from "@/components/Fila";
import { comisionDe, saldoCuenta } from "@/dominio/cobros";
import { aPesos, conPuntos, formatoCOP } from "@/dominio/dinero";
import { claveNombre } from "@/lib/clientes";
import { editarViaje } from "../[id]/acciones";
import { crearViaje } from "./acciones";

type Camion = { id: string; placa: string };
type Conductor = { id: string; nombre: string; comision_pct: number; camion_id: string | null };
type Cliente = { id: string; nombre: string };

const CONDICIONES = [
  { valor: "al_finalizar", texto: "Al finalizar" },
  { valor: "anticipo_saldo_finalizar", texto: "Anticipo + saldo al finalizar" },
  { valor: "anticipo_saldo_plazo", texto: "Anticipo + saldo a plazo" },
  { valor: "a_plazo", texto: "A plazo" },
];

const campo = "mt-1 w-full rounded-lg border border-black/20 bg-white px-3 py-3";

type Tramo = { manifiesto: string; origen: string; destino: string; monto: string; anticipo: string };
const tramoVacio: Tramo = { manifiesto: "", origen: "", destino: "", monto: "", anticipo: "" };

// Lo que copia "Igual que el último viaje" (plantillaDeViaje).
export type Plantilla = {
  camionId: string;
  conductorId: string;
  cliente: string;
  condicion: string;
  tramos: Tramo[];
};

// Valores del viaje que se está corrigiendo.
export type ViajeInicial = {
  id: string;
  camionId: string;
  conductorId: string;
  cliente: string;
  fecha: string;
  condicion: string;
  comisionPct: number;
  tramos: Tramo[];
};

export default function FormularioViaje({
  camiones,
  conductores,
  clientes,
  hoy,
  inicial,
  ultimo,
}: {
  camiones: Camion[];
  conductores: Conductor[];
  clientes: Cliente[];
  hoy: string;
  inicial?: ViajeInicial; // presente = se corrige ese viaje en vez de crear uno
  ultimo?: Plantilla | null; // el último viaje registrado: "Igual que el último viaje" lo copia
}) {
  const router = useRouter();
  const [camionId, setCamionId] = useState(inicial?.camionId ?? "");
  const [conductorId, setConductorId] = useState(inicial?.conductorId ?? "");
  const [cliente, setCliente] = useState(inicial?.cliente ?? "");
  const [clienteNuevo, setClienteNuevo] = useState(false);
  const [fecha, setFecha] = useState(inicial?.fecha ?? hoy);
  const [idaRegreso, setIdaRegreso] = useState(inicial?.tramos.length === 2);
  const [ida, setIda] = useState<Tramo>(inicial?.tramos[0] ?? tramoVacio);
  const [regreso, setRegreso] = useState<Tramo>(inicial?.tramos[1] ?? tramoVacio);
  const [condicion, setCondicion] = useState(inicial?.condicion ?? CONDICIONES[0].valor);
  const [yaPagado, setYaPagado] = useState(false);

  const [error, setError] = useState("");
  // Qué animación mostrar; `intento` cambia la key para que se repita en cada envío.
  const [aviso, setAviso] = useState<"guardado" | "duplicado" | null>(null);
  const [intento, setIntento] = useState(0);
  const [idGuardado, setIdGuardado] = useState("");
  const [pendiente, empezar] = useTransition();

  // Al elegir camión se propone su conductor; se puede cambiar a mano.
  function elegirCamion(id: string) {
    setCamionId(id);
    const asignado = conductores.find((c) => c.camion_id === id);
    if (asignado) setConductorId(asignado.id);
  }

  // Copia del último viaje todo menos la fecha (hoy), el manifiesto y el anticipo, que son de cada viaje.
  function copiarUltimo(p: Plantilla) {
    setCamionId(p.camionId);
    setConductorId(p.conductorId);
    setCliente(p.cliente);
    setCondicion(p.condicion);
    setYaPagado(false);
    setIdaRegreso(p.tramos.length === 2);
    setIda(p.tramos[0]);
    setRegreso(p.tramos[1] ?? tramoVacio);
  }

  const existente = clientes.find((c) => claveNombre(c.nombre) === claveNombre(cliente));
  const conductor = conductores.find((c) => c.id === conductorId);
  // Al corregir sin cambiar de conductor se conserva el porcentaje registrado.
  const pct = inicial?.conductorId === conductorId ? inicial.comisionPct : (conductor?.comision_pct ?? 24);
  const tramos = idaRegreso ? [ida, regreso] : [ida];
  const total = tramos.reduce((s, t) => s + aPesos(t.monto), 0);
  // La comisión sale de comisionDe (dominio); la pantalla no recalcula la regla.
  const comision = tramos.reduce((s, t) => s + comisionDe({ monto: aPesos(t.monto) }, pct), 0);
  const conAnticipo = condicion.startsWith("anticipo");
  // Cada tramo (ida y regreso) puede traer su propio anticipo del cliente.
  const anticipoTotal = tramos.reduce((s, t) => s + aPesos(t.anticipo), 0);
  // Saldo por cobrar: el anticipo es un pago que baja la cuenta (saldoCuenta, dominio).
  const saldo = tramos.reduce(
    (s, t) => s + saldoCuenta(aPesos(t.monto), [{ monto: aPesos(t.anticipo), retefuente: 0, ica: 0 }]),
    0,
  );

  function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setAviso(null);
    empezar(async () => {
      const entrada = {
        camionId,
        conductorId,
        cliente,
        fecha,
        condicionPago: condicion,
        yaPagado: !inicial && condicion === "al_finalizar" && yaPagado,
        tramos: tramos.map((t) => ({
          manifiesto: t.manifiesto,
          origen: t.origen,
          destino: t.destino,
          monto: aPesos(t.monto),
          anticipo: aPesos(t.anticipo),
        })),
      };
      const r = inicial ? await editarViaje(inicial.id, entrada) : await crearViaje(entrada);
      if (r.ok && inicial) {
        router.replace(`/viajes/${inicial.id}`);
        return;
      }
      setIntento((n) => n + 1);
      if (r.ok) {
        setAviso("guardado");
        setIdGuardado(r.id);
        setClienteNuevo(r.clienteNuevo);
        setYaPagado(false); // el siguiente viaje no hereda la marca
        setIda(tramoVacio);
        setRegreso(tramoVacio);
      } else {
        setError(r.error);
        if (r.duplicado) setAviso("duplicado");
      }
    });
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      {ultimo && !inicial && (
        <button
          type="button"
          onClick={() => copiarUltimo(ultimo)}
          className="w-full rounded-lg border border-primario px-3 py-3 font-semibold text-primario"
        >
          Igual que el último viaje
        </button>
      )}

      <label className="block">
        <span className="text-sm">Camión</span>
        <select value={camionId} onChange={(e) => elegirCamion(e.target.value)} required className={campo}>
          <option value="">Elige un camión</option>
          {camiones.map((c) => <option key={c.id} value={c.id}>{c.placa}</option>)}
        </select>
      </label>

      <label className="block">
        <span className="text-sm">Conductor</span>
        <select value={conductorId} onChange={(e) => setConductorId(e.target.value)} required className={campo}>
          <option value="">Elige un conductor</option>
          {conductores.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </label>

      <label className="block">
        <span className="text-sm">Empresa</span>
        <input
          value={cliente}
          onChange={(e) => setCliente(e.target.value)}
          list="empresas"
          autoComplete="off"
          required
          className={campo}
        />
        <datalist id="empresas">
          {clientes.map((c) => <option key={c.id} value={c.nombre} />)}
        </datalist>
        {/* Aviso en vivo con la misma regla de la base: si ya existe se reutiliza, si no se crea al guardar. */}
        {cliente.trim() && (
          <span className="mt-1 block text-sm text-tinta/70">
            {existente ? `Ya existe: se usará ${existente.nombre}` : "Empresa nueva: se creará al guardar"}
          </span>
        )}
      </label>

      <label className="block">
        <span className="text-sm">Fecha</span>
        <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required className={campo} />
      </label>

      <div className="flex items-center justify-between">
        <span className="font-semibold">Ida y regreso</span>
        <button
          type="button"
          role="switch"
          aria-checked={idaRegreso}
          onClick={() => setIdaRegreso(!idaRegreso)}
          className={`relative h-[31px] w-[51px] rounded-full transition-colors ${idaRegreso ? "bg-primario" : "bg-black/20"}`}
        >
          <span
            className={`absolute top-[2px] left-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-transform ${idaRegreso ? "translate-x-[20px]" : ""}`}
          />
        </button>
      </div>

      <label className="block">
        <span className="text-sm">Condición de pago</span>
        <select value={condicion} onChange={(e) => setCondicion(e.target.value)} className={campo}>
          {CONDICIONES.map((c) => <option key={c.valor} value={c.valor}>{c.texto}</option>)}
        </select>
      </label>

      {!inicial && condicion === "al_finalizar" && (
        <label className="flex items-center gap-3">
          <input type="checkbox" checked={yaPagado} onChange={(e) => setYaPagado(e.target.checked)} className="h-5 w-5" />
          <span className="text-sm">
            Ya está pagado
            <span className="block text-tinta/70">Se registra el pago completo, sin retenciones.</span>
          </span>
        </label>
      )}

      <BloqueTramo titulo={idaRegreso ? "Tramo de ida" : "Tramo"} valor={ida} cambiar={setIda} conAnticipo={conAnticipo} />
      {idaRegreso && (
        <BloqueTramo titulo="Tramo de regreso" valor={regreso} cambiar={setRegreso} conAnticipo={conAnticipo} />
      )}

      <section className="space-y-1 rounded-lg bg-white p-4 shadow-sm">
        <h2 className="font-semibold">Resumen</h2>
        <Fila texto="Total del viaje" valor={formatoCOP(total)} />
        <Fila texto={`Comisión del conductor (${pct}%)`} valor={formatoCOP(comision)} />
        {conAnticipo && <Fila texto="Anticipo del cliente" valor={formatoCOP(anticipoTotal)} />}
        {conAnticipo && <Fila texto="Saldo por cobrar" valor={formatoCOP(saldo)} />}
      </section>

      {aviso && (
        <div key={intento} className="flex justify-center">
          <CamionAnimado modo={aviso === "guardado" ? "carga" : "descarga"} />
        </div>
      )}
      {error && <p role="alert" className="text-center text-sm text-red-700">{error}</p>}
      {aviso === "guardado" && (
        <p role="status" className="text-center text-sm font-semibold text-primario">
          Viaje guardado{clienteNuevo && " · Empresa nueva creada"} ·{" "}
          <Link href={`/viajes/${idGuardado}`} className="underline">Ver viaje</Link>
        </p>
      )}
      <button
        disabled={pendiente}
        className="w-full rounded-lg bg-primario px-3 py-3 font-semibold text-white disabled:opacity-60"
      >
        {pendiente ? "Guardando..." : inicial ? "Guardar cambios" : "Guardar viaje"}
      </button>
      {inicial && (
        <Link href={`/viajes/${inicial.id}`} replace className="block text-center text-sm text-tinta/70 underline">
          Cancelar
        </Link>
      )}
    </form>
  );
}

function BloqueTramo({
  titulo,
  valor,
  cambiar,
  conAnticipo,
}: {
  titulo: string;
  valor: Tramo;
  cambiar: (t: Tramo) => void;
  conAnticipo: boolean;
}) {
  const poner = (k: keyof Tramo) => (e: React.ChangeEvent<HTMLInputElement>) =>
    cambiar({ ...valor, [k]: e.target.value });
  return (
    <section className="space-y-3 rounded-lg bg-white p-4 shadow-sm">
      <h2 className="font-semibold">{titulo}</h2>
      <label className="block">
        <span className="text-sm">Manifiesto</span>
        <input value={valor.manifiesto} onChange={poner("manifiesto")} required className={campo} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-sm">Origen</span>
          <input value={valor.origen} onChange={poner("origen")} className={campo} />
        </label>
        <label className="block">
          <span className="text-sm">Destino</span>
          <input value={valor.destino} onChange={poner("destino")} className={campo} />
        </label>
      </div>
      <label className="block">
        <span className="text-sm">Monto</span>
        <input inputMode="numeric" value={conPuntos(valor.monto)} onChange={poner("monto")} required placeholder="0" className={campo} />
      </label>
      {conAnticipo && (
        <label className="block">
          <span className="text-sm">Anticipo del cliente</span>
          <input inputMode="numeric" value={conPuntos(valor.anticipo)} onChange={poner("anticipo")} placeholder="0" className={campo} />
        </label>
      )}
    </section>
  );
}
