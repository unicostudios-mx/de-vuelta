import { LoaderCircle } from "lucide-react";

// Sin esto, en una conexión lenta la pantalla anterior se queda congelada
// mientras el servidor consulta Supabase y parece que el toque no sirvió.
export default function Loading() {
  return (
    <main
      className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-muted-foreground"
      aria-busy="true"
    >
      <LoaderCircle className="size-8 animate-spin text-primary" aria-hidden="true" />
      <p className="text-sm" role="status">
        Cargando…
      </p>
    </main>
  );
}
