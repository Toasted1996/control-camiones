import { diasEntre } from "@/dominio/fechas";
import { estadoMantenimiento } from "@/dominio/mantenimiento";
import { estadoPapel } from "@/lib/papeles";

// Lo que Inicio le muestra al dueño: papeles por vencer o vencidos, mantenimientos que tocan y km sin actualizar.
export type Aviso = { clave: string; titulo: string; texto: string; rojo: boolean; href: string };

type EntradaAvisos = {
  papeles: { id: string; titulo: string; vence: string }[];
  camiones: { id: string; placa: string; km_actual: number; km_actualizado_en: string | null }[];
  programados: {
    id: string;
    camion_id: string;
    descripcion: string;
    cada_km: number | null;
    cada_dias: number | null;
    ultimo_km: number | null;
    ultima_fecha: string | null;
  }[];
  diasPapel?: number; // ventana de aviso de los papeles (config.dias_aviso_papeles); por defecto 30
};

const DIAS_KM = 15; // pedir actualizar el km si la última lectura tiene más días que estos

export function armarAvisos(e: EntradaAvisos, hoy: string): Aviso[] {
  const avisos: Aviso[] = [];

  for (const p of e.papeles) {
    const estado = estadoPapel(p.vence, hoy, e.diasPapel);
    if (estado === "vigente") continue;
    avisos.push({
      clave: `papel-${p.id}`,
      titulo: p.titulo,
      texto: estado === "vencido" ? "Vencido" : `Vence ${p.vence}`,
      rojo: estado === "vencido",
      href: "/vencimientos",
    });
  }

  for (const c of e.camiones) {
    const suyos = e.programados.filter((p) => p.camion_id === c.id);
    const href = `/camiones/${c.id}?vista=mantenimientos`;

    for (const p of suyos) {
      const m = estadoMantenimiento(
        { cadaKm: p.cada_km, cadaDias: p.cada_dias, ultimoKm: p.ultimo_km, ultimaFecha: p.ultima_fecha },
        c.km_actual,
        hoy,
      );
      if (m.estado === "vencido" || m.estado === "pronto") {
        avisos.push({ clave: `mant-${p.id}`, titulo: `${p.descripcion} · ${c.placa}`, texto: m.texto, rojo: m.estado === "vencido", href });
      }
    }

    // El km solo importa si hay algo programado por km; sin lecturas nunca se enteraría la app.
    if (suyos.some((p) => p.cada_km !== null)) {
      const dias = c.km_actualizado_en ? diasEntre(c.km_actualizado_en, hoy) : null;
      if (dias === null || dias > DIAS_KM) {
        avisos.push({
          clave: `km-${c.id}`,
          titulo: `Km · ${c.placa}`,
          texto: dias === null ? "Sin lecturas todavía" : `Sin actualizar hace ${dias} días`,
          rojo: false,
          href,
        });
      }
    }
  }

  return avisos;
}
