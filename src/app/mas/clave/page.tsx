import Link from "next/link";
import FormularioClave from "./FormularioClave";

// Cambiar la clave. Una clave olvidada no se recupera aquí: la restablece el administrador.
export default function CambiarClave() {
  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <Link href="/mas" className="text-sm text-primario">← Más</Link>
      <h1 className="text-2xl font-semibold">Cambiar la clave</h1>
      <p className="text-sm text-tinta/70">Al cambiarla se cierra la sesión en los demás dispositivos.</p>
      <FormularioClave />
    </main>
  );
}
