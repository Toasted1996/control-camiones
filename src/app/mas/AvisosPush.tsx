"use client";

import { useEffect, useState, useTransition } from "react";
import { claveVapid } from "@/lib/push";
import { borrarSuscripcion, enviarPrueba, guardarSuscripcion, suscripcionRegistrada } from "./acciones";

type Estado = "cargando" | "no_soportado" | "bloqueado" | "inactivo" | "activo" | "sin_registro";

const boton = "w-full rounded-lg px-3 py-3 font-semibold disabled:opacity-60";

const soportado = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function leerEstado(): Promise<Estado> {
  if (!soportado()) return "no_soportado";
  if (Notification.permission === "denied") return "bloqueado";
  const registro = await navigator.serviceWorker.getRegistration("/sw.js");
  const suscripcion = await registro?.pushManager.getSubscription();
  if (!suscripcion) return "inactivo";
  // El teléfono dice "activo", pero el servidor pudo borrar la suscripción por muerta: se comprueba.
  return (await suscripcionRegistrada(suscripcion.endpoint)) ? "activo" : "sin_registro";
}

const RESUMEN: Record<Estado, string> = {
  cargando: "",
  no_soportado: "No disponibles",
  bloqueado: "Bloqueados",
  inactivo: "Apagados",
  activo: "Activados",
  sin_registro: "Reactivar",
};

// El estado de este teléfono en una palabra, para la fila de Más. Solo se sabe en el navegador.
export function EstadoAvisos() {
  const [estado, setEstado] = useState<Estado>("cargando");
  useEffect(() => {
    leerEstado().then(setEstado);
  }, []);
  const rojo = estado === "bloqueado" || estado === "sin_registro";
  return <span className={rojo ? "text-red-700" : "text-tinta/70"}>{RESUMEN[estado]}</span>;
}

// Activa o desactiva los avisos en este teléfono (notificaciones push) y permite mandar una prueba.
// En iPhone el navegador solo los permite si la app está agregada a la pantalla de inicio.
export default function AvisosPush({ hora }: { hora: string }) {
  const [estado, setEstado] = useState<Estado>("cargando");
  const [mensaje, setMensaje] = useState("");
  const [pendiente, empezar] = useTransition();

  useEffect(() => {
    leerEstado().then(setEstado);
  }, []);

  function activar() {
    setMensaje("");
    empezar(async () => {
      const permiso = await Notification.requestPermission();
      if (permiso !== "granted") return setEstado(permiso === "denied" ? "bloqueado" : "inactivo");
      try {
        const registro = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        // Reactivar: una suscripción muerta no se reutiliza, se pide una nueva.
        await (await registro.pushManager.getSubscription())?.unsubscribe();
        const suscripcion = await registro.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: claveVapid(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""),
        });
        const r = await guardarSuscripcion(suscripcion.toJSON());
        if (!r.ok) {
          await suscripcion.unsubscribe();
          return setMensaje(r.error);
        }
        setEstado("activo");
      } catch (e) {
        console.error(e);
        setMensaje("No se pudieron activar los avisos en este teléfono");
      }
    });
  }

  function desactivar() {
    setMensaje("");
    empezar(async () => {
      const registro = await navigator.serviceWorker.getRegistration("/sw.js");
      const suscripcion = await registro?.pushManager.getSubscription();
      if (suscripcion) {
        const r = await borrarSuscripcion(suscripcion.endpoint);
        if (!r.ok) return setMensaje(r.error);
        await suscripcion.unsubscribe();
      }
      setEstado("inactivo");
    });
  }

  function probar() {
    setMensaje("");
    empezar(async () => {
      const r = await enviarPrueba();
      setMensaje(r.ok ? "Aviso de prueba enviado" : r.error);
    });
  }

  return (
    <section className="space-y-3 rounded-lg bg-white p-4 shadow-sm">
      <div>
        <p className="font-semibold">Avisos en este teléfono</p>
        <p className="text-sm text-tinta/70">Cobros vencidos, papeles y mantenimientos, una vez al día a las {hora}.</p>
      </div>

      {estado === "no_soportado" && (
        <p className="text-sm text-tinta/70">
          Este navegador no permite avisos. En iPhone, primero agrega la app a la pantalla de inicio
          (Compartir → Agregar a inicio) y ábrela desde ahí.
        </p>
      )}
      {estado === "bloqueado" && (
        <p className="text-sm text-red-700">
          Los avisos están bloqueados para esta app. Actívalos en los ajustes del navegador o del teléfono.
        </p>
      )}
      {estado === "inactivo" && (
        <button onClick={activar} disabled={pendiente} className={`${boton} bg-primario text-white`}>
          {pendiente ? "Activando..." : "Activar avisos"}
        </button>
      )}
      {estado === "sin_registro" && (
        <div className="space-y-2">
          <p className="text-sm text-red-700">
            Este teléfono dejó de estar registrado en el servidor, por eso no llegan los avisos. Se reactiva en un toque.
          </p>
          <button onClick={activar} disabled={pendiente} className={`${boton} bg-primario text-white`}>
            {pendiente ? "Reactivando..." : "Reactivar avisos"}
          </button>
        </div>
      )}
      {estado === "activo" && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-primario">Activados</p>
          <button onClick={probar} disabled={pendiente} className={`${boton} bg-primario text-white`}>
            Enviar aviso de prueba
          </button>
          <button onClick={desactivar} disabled={pendiente} className={`${boton} border border-black/20 bg-white`}>
            Desactivar avisos
          </button>
        </div>
      )}

      {mensaje && <p className="text-sm">{mensaje}</p>}
    </section>
  );
}
