"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { renovarPapel } from "../acciones";

export default function FormularioRenovar({ id }: { id: string }) {
  const router = useRouter();
  const [nueva, setNueva] = useState("");
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();

  function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    empezar(async () => {
      const r = await renovarPapel(id, nueva);
      if (r.ok) router.push("/vencimientos");
      else setError(r.error);
    });
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <label className="block">
        <span className="text-sm">Nueva fecha de vencimiento</span>
        <input
          type="date"
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
          required
          className="mt-1 w-full rounded-lg border border-black/20 bg-white px-3 py-3"
        />
      </label>
      {error && <p role="alert" className="text-center text-sm text-red-700">{error}</p>}
      <button
        disabled={pendiente}
        className="w-full rounded-lg bg-primario px-3 py-3 font-semibold text-white disabled:opacity-60"
      >
        {pendiente ? "Guardando..." : "Marcar renovado"}
      </button>
    </form>
  );
}
