import { describe, expect, it } from "vitest";
import { validarAvisos } from "./config-avisos";

const bueno = { hora: "7", diasDeuda: "3", diasPapeles: "30" };

describe("validarAvisos", () => {
  it("arma la fila de config: la hora queda en punto, porque la tarea corre cada hora", () => {
    expect(validarAvisos(bueno)).toEqual({
      ok: true,
      datos: { hora_aviso: "07:00", dias_recordatorio_deuda: 3, dias_aviso_papeles: 30 },
    });
    expect(validarAvisos({ ...bueno, hora: "19" })).toMatchObject({ datos: { hora_aviso: "19:00" } });
  });

  it.each([
    ["una hora que no existe", { hora: "24" }],
    ["una hora que no es número", { hora: "mañana" }],
    ["cero días de recordatorio", { diasDeuda: "0" }],
    ["días con decimales", { diasDeuda: "2,5" }],
    ["días de papeles vacíos", { diasPapeles: "" }],
    ["más de un año de aviso", { diasPapeles: "366" }],
  ])("rechaza %s", (_, cambio) => {
    expect(validarAvisos({ ...bueno, ...cambio }).ok).toBe(false);
  });
});
