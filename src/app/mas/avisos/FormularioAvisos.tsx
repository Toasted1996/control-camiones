"use client";

import { useState, useTransition, type FormEvent } from "react";
import { guardarAvisos } from "./acciones";

const campo = "mt-1 w-full rounded-lg border border-black/20 bg-white px-3 py-3";
const HORAS = Array.from({ length: 24 }, (_, h) => h);

export default function FormularioAvisos(inicial: { hora: string; diasDeuda: string; diasPapeles: string }) {
  const [hora, setHora] = useState(inicial.hora);
  const [diasDeuda, setDiasDeuda] = useState(inicial.diasDeuda);
  const [diasPapeles, setDiasPapeles] = useState(inicial.diasPapeles);
  const [error, setError] = useState("");
  const [hecho, setHecho] = useState(false);
  const [pendiente, empezar] = useTransition();

  function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setHecho(false);
    empezar(async () => {
      const r = await guardarAvisos({ hora, diasDeuda, diasPapeles });
      if (r.ok) setHecho(true);
      else setError(r.error);
    });
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <label className="block">
        <span className="text-sm">Hora del aviso (hora de Colombia)</span>
        <select value={hora} onChange={(e) => setHora(e.target.value)} className={campo}>
          {HORAS.map((h) => (
            <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>
          ))}
        </select>
        <span className="mt-1 block text-sm text-tinta/70">
          Llega una vez al día: cobros vencidos, papeles y mantenimientos.
        </span>
      </label>

      <label className="block">
        <span className="text-sm">Repetir el aviso de una deuda vencida cada (días)</span>
        <input inputMode="numeric" value={diasDeuda} onChange={(e) => setDiasDeuda(e.target.value)} required className={campo} />
      </label>

      <label className="block">
        <span className="text-sm">Avisar los papeles desde (días antes de vencer)</span>
        <input inputMode="numeric" value={diasPapeles} onChange={(e) => setDiasPapeles(e.target.value)} required className={campo} />
        <span className="mt-1 block text-sm text-tinta/70">Los papeles y los mantenimientos se repiten cada semana.</span>
      </label>

      {error && <p role="alert" className="text-center text-sm text-red-700">{error}</p>}
      {hecho && <p role="status" className="text-center text-sm text-primario">Ajustes guardados.</p>}
      <button
        disabled={pendiente}
        className="w-full rounded-lg bg-primario px-3 py-3 font-semibold text-white disabled:opacity-60"
      >
        {pendiente ? "Guardando..." : "Guardar ajustes"}
      </button>
    </form>
  );
}
