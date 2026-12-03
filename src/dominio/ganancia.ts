// Ganancia real de un camión: lo que facturó (viajes, sin esperar a cobrarlos) menos la comisión de
// los conductores y los gastos (combustible, peajes, neumáticos, aceite y mantenimiento). El costo de un mantenimiento
// hecho ya está en los gastos (lo registra marcar_mantenimiento): no se suma aparte.
export function gananciaReal(ingresos: number, comisiones: number, gastos: number): number {
  return ingresos - comisiones - gastos;
}
