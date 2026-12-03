"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { aPesos } from "@/dominio/dinero";
import { crearProgramado } from "../../acciones";

const campo = "mt-1 w-full rounded-lg border border-black/20 bg-white px-3 py-3";
const numero = (t: string) => (t.trim() ? aPesos(t) : null);

export default function FormularioProgramado({ camionId }: { camionId: string }) {
  const router = useRouter();
  const [descripcion, setDescripcion] = useState("Cambio de aceite");
  const [cadaKm, setCadaKm] = useState("");
  const [cadaDias, setCadaDias] = useState("");
  const [ultimoKm, setUltimoKm] = useState("");
  const [ultimaFecha, setUltimaFecha] = useState("");
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();

  function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    empezar(async () => {
      const r = await crearProgramado({
        camionId,
        descripcion,
        cadaKm: numero(cadaKm),
        cadaDias: numero(cadaDias),
        ultimoKm: numero(ultimoKm),
        ultimaFecha,
      });
      if (r.ok) router.push(`/camiones/${camionId}?vista=mantenimientos`);
      else setError(r.error);
    });
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <label className="block">
        <span className="text-sm">Mantenimiento</span>
        <input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={60} required className={campo} />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-sm">Cada cuántos km</span>
          <input inputMode="numeric" value={cadaKm} onChange={(e) => setCadaKm(e.target.value)} placeholder="Ej. 10000" className={campo} />
        </label>
        <label className="block">
          <span className="text-sm">O cada cuántos días</span>
          <input inputMode="numeric" value={cadaDias} onChange={(e) => setCadaDias(e.target.value)} placeholder="Opcional" className={campo} />
        </label>
      </div>

      <fieldset className="space-y-4 rounded-lg bg-black/5 p-3">
        <legend className="px-1 text-sm">Último que se hizo (opcional)</legend>
        <label className="block">
          <span className="text-sm">Km del odómetro ese día</span>
          <input inputMode="numeric" value={ultimoKm} onChange={(e) => setUltimoKm(e.target.value)} className={campo} />
        </label>
        <label className="block">
          <span className="text-sm">Fecha</span>
          <input type="date" value={ultimaFecha} onChange={(e) => setUltimaFecha(e.target.value)} className={campo} />
        </label>
        <p className="text-sm text-tinta/70">Sin estos datos el aviso empieza cuando registres el primer mantenimiento.</p>
      </fieldset>

      {error && <p role="alert" className="text-center text-sm text-red-700">{error}</p>}
      <button
        disabled={pendiente}
        className="w-full rounded-lg bg-primario px-3 py-3 font-semibold text-white disabled:opacity-60"
      >
        {pendiente ? "Guardando..." : "Guardar mantenimiento"}
      </button>
    </form>
  );
}
