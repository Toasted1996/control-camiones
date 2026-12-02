// Rendición del anticipo: lo que el conductor debe devolver al dueño.
// anticipo − gastos − comisión descontada. Solo se resta la comisión que el conductor se quedó del
// anticipo; la que está por pagar o se pagó aparte no entra. Si da negativo, falta dinero (el
// conductor puso de más).
export function rendicionAnticipo(
  anticipo: number,
  gastos: number,
  comisionDescontada: number,
): number {
  return anticipo - gastos - comisionDescontada;
}
