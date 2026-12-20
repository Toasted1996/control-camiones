"use client";

import { useState, useTransition } from "react";
import Confirmar from "@/components/Confirmar";
import { borrarPago } from "./acciones";

// Botón "Borrar" de un pago registrado, con confirmación. Sirve para corregir un pago mal digitado:
// se borra y se vuelve a registrar.
export default function BorrarPago({ viajeId, pagoId, resumen }: { viajeId: string; pagoId: string; resumen: string }) {
  const [preguntando, setPreguntando] = useState(false);
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();

  function borrar() {
    setPreguntando(false);
    setError("");
    empezar(async () => {
      const r = await borrarPago(viajeId, pagoId);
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
        pregunta="¿Borrar este pago?"
        detalle={`${resumen}. El saldo de la cuenta vuelve a subir.`}
        si="Sí, borrar"
        no="No, dejarlo"
        alSi={borrar}
        alNo={() => setPreguntando(false)}
      />
    </>
  );
}
