import { readdirSync, readFileSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { armarRespaldo, FUERA, TABLAS } from "./respaldo";

// Base de datos falsa: entrega como máximo `tope` filas por petición, como hace el servidor.
function base(filas: Record<string, number>, tope = 700, falla?: string) {
  return {
    from: (tabla: string) => ({
      select: () => ({
        order: () => ({
          range: async (desde: number, hasta: number) => {
            if (tabla === falla) return { data: null, error: { message: "sin permiso" } };
            const fin = Math.min(filas[tabla] ?? 0, hasta + 1, desde + tope);
            return { data: Array.from({ length: Math.max(0, fin - desde) }, (_, i) => ({ id: desde + i })), error: null };
          },
        }),
      }),
    }),
  } as unknown as SupabaseClient;
}

describe("armarRespaldo", () => {
  it("trae todas las filas aunque el servidor entregue por partes", async () => {
    const r = await armarRespaldo(base({ gastos: 2500 }));
    expect(r.gastos).toHaveLength(2500);
    expect(r.gastos.at(-1)).toEqual({ id: 2499 });
  });

  it("trae las 12 tablas y no las suscripciones", async () => {
    const r = await armarRespaldo(base({}));
    expect(TABLAS).toHaveLength(12);
    expect(Object.keys(r)).toEqual([...TABLAS]);
    expect(r).not.toHaveProperty("push_suscripciones");
  });

  it("si una tabla falla, no devuelve un respaldo a medias", async () => {
    await expect(armarRespaldo(base({ viajes: 3 }, 700, "pagos"))).rejects.toThrow("pagos: sin permiso");
  });

  it("ninguna tabla de las migraciones se queda sin decidir", () => {
    const sql = readdirSync("supabase/migrations").map((f) => readFileSync(`supabase/migrations/${f}`, "utf8")).join("\n");
    const creadas = [...sql.matchAll(/^create table (?:if not exists )?public\.(\w+)/gim)].map((m) => m[1]);
    expect(creadas.sort()).toEqual([...TABLAS, ...FUERA].sort());
  });
});
