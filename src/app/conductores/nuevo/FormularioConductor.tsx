"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { crearConductor } from "./acciones";

const campo = "mt-1 w-full rounded-lg border border-black/20 bg-white px-3 py-3";

export default function FormularioConductor({ camiones }: { camiones: { id: string; placa: string }[] }) {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [comision, setComision] = useState("24");
  const [camionId, setCamionId] = useState("");
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();

  function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    empezar(async () => {
      const r = await crearConductor({ nombre, telefono, comision, camionId });
      if (r.ok) router.push("/conductores");
      else setError(r.error);
    });
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <label className="block">
        <span className="text-sm">Nombre</span>
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} required autoComplete="off" className={campo} />
      </label>
      <label className="block">
        <span className="text-sm">Teléfono (opcional)</span>
        <input type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="Ej. 300 123 4567" className={campo} />
      </label>
      <label className="block">
        <span className="text-sm">Comisión (%)</span>
        <input inputMode="decimal" value={comision} onChange={(e) => setComision(e.target.value)} required className={campo} />
      </label>
      <label className="block">
        <span className="text-sm">Camión que maneja (opcional)</span>
        <select value={camionId} onChange={(e) => setCamionId(e.target.value)} className={campo}>
          <option value="">Sin camión</option>
          {camiones.map((c) => <option key={c.id} value={c.id}>{c.placa}</option>)}
        </select>
        <span className="mt-1 block text-sm text-tinta/70">Al registrar un viaje de ese camión, se propone este conductor.</span>
      </label>
      {error && <p role="alert" className="text-center text-sm text-red-700">{error}</p>}
      <button
        disabled={pendiente}
        className="w-full rounded-lg bg-primario px-3 py-3 font-semibold text-white disabled:opacity-60"
      >
        {pendiente ? "Guardando..." : "Guardar conductor"}
      </button>
    </form>
  );
}
