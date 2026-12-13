"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { aPesos } from "@/dominio/dinero";
import { crearCamion } from "./acciones";

const campo = "mt-1 w-full rounded-lg border border-black/20 bg-white px-3 py-3";

export default function FormularioCamion() {
  const router = useRouter();
  const [placa, setPlaca] = useState("");
  const [nombre, setNombre] = useState("");
  const [km, setKm] = useState("");
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();

  function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    empezar(async () => {
      const r = await crearCamion({ placa, nombre, km: km.trim() ? aPesos(km) : null });
      if (r.ok) router.push("/");
      else setError(r.error);
    });
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <label className="block">
        <span className="text-sm">Placa</span>
        <input
          value={placa}
          onChange={(e) => setPlaca(e.target.value.toUpperCase())}
          required
          autoCapitalize="characters"
          autoComplete="off"
          placeholder="Ej. ABC123"
          className={`${campo} font-semibold tracking-widest`}
        />
      </label>
      <label className="block">
        <span className="text-sm">Nombre (opcional)</span>
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. El rojo" className={campo} />
      </label>
      <label className="block">
        <span className="text-sm">Km del odómetro (opcional)</span>
        <input inputMode="numeric" value={km} onChange={(e) => setKm(e.target.value)} placeholder="Ej. 120500" className={campo} />
        <span className="mt-1 block text-sm text-tinta/70">Sirve para los avisos de cambio de aceite. Puedes anotarlo después.</span>
      </label>
      {error && <p role="alert" className="text-center text-sm text-red-700">{error}</p>}
      <button
        disabled={pendiente}
        className="w-full rounded-lg bg-primario px-3 py-3 font-semibold text-white disabled:opacity-60"
      >
        {pendiente ? "Guardando..." : "Guardar camión"}
      </button>
    </form>
  );
}
