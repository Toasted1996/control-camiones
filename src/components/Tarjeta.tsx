import Link from "next/link";

// Fila de lista: enlace a su edición, o solo la tarjeta cuando quien mira no puede editar (href = null).
export default function Tarjeta({ href, children }: { href: string | null; children: React.ReactNode }) {
  const clase = "block space-y-1 rounded-lg bg-white p-4 shadow-sm";
  return href ? <Link href={href} className={clase}>{children}</Link> : <div className={clase}>{children}</div>;
}
