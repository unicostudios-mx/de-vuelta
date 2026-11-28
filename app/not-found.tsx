import Link from "next/link";
import { MapPinOff } from "lucide-react";
import { Button } from "@/components/ui/button";

// Los reportes resueltos salen de la view pública, así que un link viejo
// compartido por WhatsApp cae aquí: el texto lo explica en positivo.
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <MapPinOff className="mb-4 size-10 text-muted-foreground" aria-hidden="true" />
      <h1 className="mb-2 text-2xl font-bold text-foreground">
        No encontramos esta página
      </h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Si llegaste desde un reporte de mascota perdida, puede que ya se haya
        cerrado. Muchas veces eso significa que volvió a casa.
      </p>
      <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
        <Button asChild>
          <Link href="/perdidos">Ver mascotas perdidas</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Ir al inicio</Link>
        </Button>
      </div>
    </main>
  );
}
