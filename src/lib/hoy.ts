// "Hoy" en Colombia como fecha ISO (YYYY-MM-DD). Una sola regla de zona horaria para toda la app.
export const hoyBogota = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });

// La hora actual en Colombia (0 a 23), para enviar los avisos a la hora de config.hora_aviso.
export const horaBogota = (ahora = new Date()) =>
  Number(ahora.toLocaleString("en-US", { timeZone: "America/Bogota", hour: "numeric", hourCycle: "h23" }));
