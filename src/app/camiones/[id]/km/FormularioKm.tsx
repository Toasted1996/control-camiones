"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { aPesos } from "@/dominio/dinero";
import { actualizarKm } from "../acciones";

export default function FormularioKm({ id }: { id: string }) {
  const router = useRouter();
  const [km, setKm] = useState("");
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();

  function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    empezar(async () => {
      const r = await actualizarKm(id, km.trim() ? aPesos(km) : null);
      if (r.ok) router.push(`/camiones/${id}?vista=mantenimientos`);
      else setError(r.error);
    });
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <label className="block">
        <span className="text-sm">Km del odómetro</span>
        <input
          inputMode="numeric"
          value={km}
          onChange={(e) => setKm(e.target.value)}
          required
          placeholder="Ej. 120500"
          className="mt-1 w-full rounded-lg border border-black/20 bg-white px-3 py-3"
        />
      </label>
      {error && <p role="alert" className="text-center text-sm text-red-700">{error}</p>}
      <button
        disabled={pendiente}
        className="w-full rounded-lg bg-primario px-3 py-3 font-semibold text-white disabled:opacity-60"
      >
        {pendiente ? "Guardando..." : "Guardar km"}
      </button>
    </form>
  );
}
