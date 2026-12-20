"use client";

import { useState, useTransition } from "react";
import Confirmar from "@/components/Confirmar";
import { borrarGasto } from "./acciones";

// Botón "Borrar" de un gasto, con confirmación. Para corregir uno mal digitado: se borra y se vuelve a agregar.
export default function BorrarGasto({ camionId, gastoId, resumen }: { camionId: string; gastoId: string; resumen: string }) {
  const [preguntando, setPreguntando] = useState(false);
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();

  function borrar() {
    setPreguntando(false);
    setError("");
    empezar(async () => {
      const r = await borrarGasto(camionId, gastoId);
      if (!r.ok) setError(r.error);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setPreguntando(true)}
        disabled={pendiente}
        className="text-sm font-semibold text-red-700 underline disabled:opacity-60"
      >
        {pendiente ? "Borrando..." : "Borrar"}
      </button>
      {error && <span role="alert" className="block text-sm text-red-700">{error}</span>}
      <Confirmar
        abierto={preguntando}
        pregunta="¿Borrar este gasto?"
        detalle={`${resumen}. Cambia la ganancia del mes.`}
        si="Sí, borrar"
        no="No, dejarlo"
        alSi={borrar}
        alNo={() => setPreguntando(false)}
      />
    </>
  );
}
