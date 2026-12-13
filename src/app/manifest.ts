import type { MetadataRoute } from "next";

// Manifiesto de la app (se sirve en /manifest.webmanifest): permite instalarla en el teléfono.
// En iPhone, los avisos push solo funcionan con la app instalada en la pantalla de inicio.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Control de camiones",
    short_name: "Camiones",
    description: "Registro y control de camiones",
    lang: "es",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f2ec",
    theme_color: "#14524a",
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
