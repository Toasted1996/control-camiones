"use client";

import { useState, useTransition } from "react";
import Confirmar from "@/components/Confirmar";
import { borrarViaje } from "./acciones";

export default function BorrarViaje({ viajeId }: { viajeId: string }) {
  const [preguntando, setPreguntando] = useState(false);
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();

  function borrar() {
    setPreguntando(false);
    setError("");
    empezar(async () => {
      // Si sale bien, la acción redirige a la lista y no devuelve nada.
      const r = await borrarViaje(viajeId);
      if (r) setError(r.error);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setPreguntando(true)}
        disabled={pendiente}
        className="w-full rounded-lg border border-black/20 bg-white px-3 py-3 font-semibold text-red-700 disabled:opacity-60"
      >
        {pendiente ? "Borrando..." : "Borrar viaje"}
      </button>
      {error && <p role="alert" className="text-center text-sm text-red-700">{error}</p>}
      <Confirmar
        abierto={preguntando}
        pregunta="¿Borrar este viaje?"
        detalle="Sus gastos quedan como gastos del camión."
        si="Sí, borrar"
        no="No, dejarlo"
        alSi={borrar}
        alNo={() => setPreguntando(false)}
      />
    </>
  );
}
