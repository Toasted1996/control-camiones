"use client";

import { useState, type FormEvent } from "react";
import { cambiarClave } from "@/lib/clave";
import { crearClienteNavegador } from "@/lib/supabase/cliente";

const CAMPOS = [
  { name: "actual", texto: "Clave actual", autoComplete: "current-password" },
  { name: "nueva", texto: "Clave nueva (mínimo 8)", autoComplete: "new-password" },
  { name: "repetida", texto: "Repetir clave nueva", autoComplete: "new-password" },
];

export default function FormularioClave() {
  const [error, setError] = useState("");
  const [hecho, setHecho] = useState("");
  const [cargando, setCargando] = useState(false);

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulario = e.currentTarget;
    const datos = new FormData(formulario);
    setError("");
    setHecho("");
    setCargando(true);
    const r = await cambiarClave(crearClienteNavegador().auth, {
      actual: String(datos.get("actual")),
      nueva: String(datos.get("nueva")),
      repetida: String(datos.get("repetida")),
    });
    setCargando(false);
    if (!r.ok) return setError(r.error);
    formulario.reset();
    setHecho(r.aviso ? `Clave cambiada. ${r.aviso}` : "Clave cambiada.");
  }

  return (
    // method="post": si se envía antes de cargar el JavaScript, la clave no queda en la URL.
    <form method="post" onSubmit={guardar} className="space-y-4">
      {CAMPOS.map((c) => (
        <label key={c.name} className="block">
          <span className="text-sm">{c.texto}</span>
          <input
            name={c.name}
            type="password"
            autoComplete={c.autoComplete}
            required
            className="mt-1 w-full rounded-lg border border-black/20 bg-white px-3 py-3"
          />
        </label>
      ))}
      {error && <p role="alert" className="text-center text-sm text-red-700">{error}</p>}
      {hecho && <p role="status" className="text-center text-sm text-primario">{hecho}</p>}
      <button
        disabled={cargando}
        className="w-full rounded-lg bg-primario px-3 py-3 font-semibold text-white disabled:opacity-60"
      >
        {cargando ? "Guardando..." : "Guardar clave"}
      </button>
    </form>
  );
}
