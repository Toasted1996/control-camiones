// Formateador de pesos colombianos: sin decimales y con punto de miles.
const cop = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

// Texto escrito por el usuario → pesos enteros (ignora puntos, comas y letras; vacío = 0).
export const aPesos = (texto: string): number => Number(texto.replace(/\D/g, "")) || 0;

// Convierte un entero de pesos en texto para mostrar, p. ej. 1200000 → "$ 1.200.000".
export function formatoCOP(n: number): string {
  return cop.format(n);
}

// Texto escrito → el mismo número con punto de miles, para mostrarlo mientras se escribe ("1500000" → "1.500.000").
// aPesos lo lee igual con o sin puntos, así que el estado del formulario puede guardar cualquiera de los dos.
export const conPuntos = (texto: string): string => texto.replace(/\D/g, "").replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
