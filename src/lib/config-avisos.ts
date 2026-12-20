export type AvisosEntrada = { hora: string; diasDeuda: string; diasPapeles: string };

const entero = (s: string, min: number, max: number) => {
  const n = Number(s);
  return /^\d+$/.test(s.trim()) && n >= min && n <= max ? n : null;
};

// Valida los ajustes de avisos y arma la fila de `config`. La tarea de avisos corre cada hora,
// así que solo importa la hora en punto: se guarda como "07:00".
export function validarAvisos(e: AvisosEntrada) {
  const error = (mensaje: string) => ({ ok: false as const, error: mensaje });

  const hora = entero(e.hora, 0, 23);
  if (hora === null) return error("La hora no es válida");
  const diasDeuda = entero(e.diasDeuda, 1, 365);
  if (diasDeuda === null) return error("Los días entre recordatorios de una deuda deben ser de 1 a 365");
  const diasPapeles = entero(e.diasPapeles, 1, 365);
  if (diasPapeles === null) return error("Los días de aviso de los papeles deben ser de 1 a 365");

  return {
    ok: true as const,
    datos: {
      hora_aviso: `${String(hora).padStart(2, "0")}:00`,
      dias_recordatorio_deuda: diasDeuda,
      dias_aviso_papeles: diasPapeles,
    },
  };
}
