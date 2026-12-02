"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { actualizarComision } from "./acciones";

export default function FormularioComision({ id, inicial }: { id: string; inicial: string }) {
  const router = useRouter();
  const [pct, setPct] = useState(inicial);
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();

  function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    empezar(async () => {
      const r = await actualizarComision(id, pct);
      if (r.ok) router.push("/conductores");
      else setError(r.error);
    });
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <label className="block">
        <span className="text-sm">Comisión (%)</span>
        <input
          inputMode="decimal"
          value={pct}
          onChange={(e) => setPct(e.target.value)}
          required
          className="mt-1 w-full rounded-lg border border-black/20 bg-white px-3 py-3"
        />
        <span className="mt-1 block text-sm text-tinta/70">
          Se usa en los viajes que registres desde ahora. Los viajes ya registrados conservan su comisión.
        </span>
      </label>
      {error && <p role="alert" className="text-center text-sm text-red-700">{error}</p>}
      <button
        disabled={pendiente}
        className="w-full rounded-lg bg-primario px-3 py-3 font-semibold text-white disabled:opacity-60"
      >
        {pendiente ? "Guardando..." : "Guardar comisión"}
      </button>
    </form>
  );
}
