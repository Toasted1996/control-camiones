"use client";

import { useEffect, useRef } from "react";

// Popup de sí o no con el diseño de la app. Usa <dialog> por debajo (foco, Escape y fondo bloqueado
// ya vienen resueltos); el aspecto es el nuestro, no el de las alertas del navegador.
export default function Confirmar({
  abierto,
  pregunta,
  detalle,
  si,
  no,
  alSi,
  alNo,
}: {
  abierto: boolean;
  pregunta: string;
  detalle: string;
  si: string;
  no: string;
  alSi: () => void;
  alNo: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (abierto && !ref.current?.open) ref.current?.showModal();
    if (!abierto) ref.current?.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      onCancel={alNo}
      aria-labelledby="confirmar-pregunta"
      className="m-auto w-[calc(100%-2rem)] max-w-sm space-y-3 rounded-lg bg-white p-5 text-tinta shadow-xl backdrop:bg-black/50 print:hidden"
    >
      <h2 id="confirmar-pregunta" className="text-lg font-semibold">{pregunta}</h2>
      <p className="text-sm text-tinta/70">{detalle}</p>
      <button type="button" onClick={alSi} className="w-full rounded-lg bg-primario px-3 py-3 font-semibold text-white">
        {si}
      </button>
      <button
        type="button"
        onClick={alNo}
        className="w-full rounded-lg border border-primario px-3 py-3 font-semibold text-primario"
      >
        {no}
      </button>
    </dialog>
  );
}
