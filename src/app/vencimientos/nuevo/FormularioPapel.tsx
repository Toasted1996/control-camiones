"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { TIPOS_PAPEL, esTipoPapel } from "@/lib/papeles";
import { agregarPapel } from "../acciones";

const campo = "mt-1 w-full rounded-lg border border-black/20 bg-white px-3 py-3";

export default function FormularioPapel({
  camiones,
  conductores,
}: {
  camiones: { id: string; placa: string }[];
  conductores: { id: string; nombre: string }[];
}) {
  const router = useRouter();
  const [tipo, setTipo] = useState("soat");
  const [camionId, setCamionId] = useState("");
  const [conductorId, setConductorId] = useState("");
  const [vence, setVence] = useState("");
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();

  const delCamion = !esTipoPapel(tipo) || TIPOS_PAPEL[tipo].de === "camion";

  function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    empezar(async () => {
      const r = await agregarPapel({ tipo, camionId, conductorId, vence });
      if (r.ok) router.push("/vencimientos");
      else setError(r.error);
    });
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <label className="block">
        <span className="text-sm">Papel</span>
        <select value={tipo} onChange={(e) => setTipo(e.target.value)} className={campo}>
          {Object.entries(TIPOS_PAPEL).map(([valor, t]) => <option key={valor} value={valor}>{t.texto}</option>)}
        </select>
      </label>

      {delCamion ? (
        <label className="block">
          <span className="text-sm">Camión</span>
          <select value={camionId} onChange={(e) => setCamionId(e.target.value)} required className={campo}>
            <option value="">Elige un camión</option>
            {camiones.map((c) => <option key={c.id} value={c.id}>{c.placa}</option>)}
          </select>
        </label>
      ) : (
        <label className="block">
          <span className="text-sm">Conductor</span>
          <select value={conductorId} onChange={(e) => setConductorId(e.target.value)} required className={campo}>
            <option value="">Elige un conductor</option>
            {conductores.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </label>
      )}

      <label className="block">
        <span className="text-sm">Fecha de vencimiento</span>
        <input type="date" value={vence} onChange={(e) => setVence(e.target.value)} required className={campo} />
      </label>

      {error && <p role="alert" className="text-center text-sm text-red-700">{error}</p>}
      <button
        disabled={pendiente}
        className="w-full rounded-lg bg-primario px-3 py-3 font-semibold text-white disabled:opacity-60"
      >
        {pendiente ? "Guardando..." : "Guardar papel"}
      </button>
    </form>
  );
}
