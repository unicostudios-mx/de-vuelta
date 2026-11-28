"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <h1 className="mb-2 text-2xl font-bold text-foreground">Algo salió mal</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        No pudimos cargar esta pantalla. Puede ser la conexión; intenta de
        nuevo en un momento. Si estabas enviando algo, revisa antes de
        mandarlo otra vez para no duplicarlo.
      </p>
      <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
        <Button onClick={reset}>
          <RotateCcw aria-hidden="true" />
          Reintentar
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Ir al inicio</Link>
        </Button>
      </div>
    </main>
  );
}
