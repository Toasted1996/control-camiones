"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { aPesos } from "@/dominio/dinero";
import { CATEGORIAS_MANTENIMIENTO } from "@/lib/mantenimientos";
import { marcarHecho } from "../../acciones";

const campo = "mt-1 w-full rounded-lg border border-black/20 bg-white px-3 py-3";

export default function FormularioHecho({
  id,
  camionId,
  exigeKm,
  kmActual,
  hoy,
  categoriaInicial,
}: {
  id: string;
  camionId: string;
  exigeKm: boolean;
  kmActual: number;
  hoy: string;
  categoriaInicial: string;
}) {
  const router = useRouter();
  const [fecha, setFecha] = useState(hoy);
  const [km, setKm] = useState("");
  const [costo, setCosto] = useState("");
  const [categoria, setCategoria] = useState(categoriaInicial);
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();

  function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    empezar(async () => {
      const r = await marcarHecho(id, {
        fecha,
        km: km.trim() ? aPesos(km) : null,
        costo: costo.trim() ? aPesos(costo) : 0,
        categoria,
      });
      if (r.ok) router.push(`/camiones/${camionId}?vista=mantenimientos`);
      else setError(r.error);
    });
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <label className="block">
        <span className="text-sm">Fecha</span>
        <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required className={campo} />
      </label>

      <label className="block">
        <span className="text-sm">Km del odómetro{exigeKm ? "" : " (opcional)"}</span>
        <input
          inputMode="numeric"
          value={km}
          onChange={(e) => setKm(e.target.value)}
          required={exigeKm}
          placeholder={`Registrado: ${kmActual}`}
          className={campo}
        />
      </label>

      <label className="block">
        <span className="text-sm">Costo (opcional)</span>
        <input inputMode="numeric" value={costo} onChange={(e) => setCosto(e.target.value)} placeholder="0" className={campo} />
        <span className="mt-1 block text-sm text-tinta/70">Si tuvo costo, se registra como gasto del camión.</span>
      </label>

      <label className="block">
        <span className="text-sm">Categoría del gasto</span>
        <select value={categoria} onChange={(e) => setCategoria(e.target.value)} className={campo}>
          {CATEGORIAS_MANTENIMIENTO.map((c) => <option key={c.valor} value={c.valor}>{c.texto}</option>)}
        </select>
      </label>

      {error && <p role="alert" className="text-center text-sm text-red-700">{error}</p>}
      <button
        disabled={pendiente}
        className="w-full rounded-lg bg-primario px-3 py-3 font-semibold text-white disabled:opacity-60"
      >
        {pendiente ? "Guardando..." : "Marcar como hecho"}
      </button>
    </form>
  );
}
