"use client";

import { useState, useTransition } from "react";
import { ESTADOS_COMISION, type EstadoComision } from "@/lib/comision";
import { marcarComision } from "./acciones";

const boton = "flex-1 rounded-lg border border-primario px-3 py-2 text-center text-sm font-semibold text-primario disabled:opacity-60";

// Estado de la comisión de un tramo y cómo cambiarlo. Mientras está por pagar se elige cómo se
// pagó: descontada del anticipo (solo si el viaje tiene anticipo) o aparte.
export default function ComisionTramo({
  viajeId,
  tramoId,
  estado,
  hayAnticipo,
  puedeVolver,
}: {
  viajeId: string;
  tramoId: string;
  estado: EstadoComision;
  hayAnticipo: boolean;
  puedeVolver: boolean; // solo el administrador devuelve una comisión a «por pagar»
}) {
  const [error, setError] = useState("");
  const [pendiente, empezar] = useTransition();

  function cambiar(nuevo: EstadoComision) {
    setError("");
    empezar(async () => {
      const r = await marcarComision(viajeId, tramoId, nuevo);
      if (!r.ok) setError(r.error);
    });
  }

  return (
    <div className="space-y-2">
      <p className="flex justify-between text-sm">
        <span className="text-tinta/70">Comisión</span>
        <span className={estado === "por_pagar" ? "font-semibold text-amber-800" : ""}>{ESTADOS_COMISION[estado]}</span>
      </p>
      {estado === "por_pagar" ? (
        <div className="flex gap-2">
          {hayAnticipo && (
            <button disabled={pendiente} onClick={() => cambiar("descontada")} className={boton}>
              Descontar del anticipo
            </button>
          )}
          <button disabled={pendiente} onClick={() => cambiar("pagada")} className={boton}>
            Pagada aparte
          </button>
        </div>
      ) : puedeVolver ? (
        <button disabled={pendiente} onClick={() => cambiar("por_pagar")} className="text-sm text-tinta/70 underline">
          Volver a por pagar
        </button>
      ) : null}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
