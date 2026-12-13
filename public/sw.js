// Service worker de los avisos: muestra la notificación que manda el servidor (src/lib/enviar-push.ts)
// y, al tocarla, abre la pantalla que corresponde. No guarda nada en caché.

// Toma el control de las pestañas abiertas apenas se activa, para poder llevarlas a la pantalla del aviso.
self.addEventListener("activate", (evento) => evento.waitUntil(self.clients.claim()));

self.addEventListener("push", (evento) => {
  let datos = {};
  try {
    datos = evento.data ? evento.data.json() : {};
  } catch {
    datos = { cuerpo: evento.data ? evento.data.text() : "" };
  }
  evento.waitUntil(
    self.registration.showNotification(datos.titulo || "Control de camiones", {
      body: datos.cuerpo || "",
      icon: "/icono-192.png",
      badge: "/icono-192.png",
      tag: "avisos", // un aviso nuevo reemplaza al anterior en vez de apilarse
      renotify: true,
      data: { url: datos.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (evento) => {
  evento.notification.close();
  const url = new URL(evento.notification.data?.url || "/", self.location.origin).href;
  evento.waitUntil(
    self.clients.matchAll({ type: "window" }).then((ventanas) => {
      const abierta = ventanas[0];
      if (!abierta) return self.clients.openWindow(url);
      return abierta
        .navigate(url)
        .then((v) => (v ?? abierta).focus())
        .catch(() => self.clients.openWindow(url));
    }),
  );
});
