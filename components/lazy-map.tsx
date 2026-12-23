"use client";

import { useEffect, useRef, useState } from "react";
import type mapboxgl from "mapbox-gl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type MapboxGL = typeof mapboxgl;

/**
 * Contenedor de todos los mapas. La página pinta primero y mapbox-gl se
 * descarga aparte, solo cuando el mapa está en pantalla o por entrar.
 * `setup` corre una vez, con la librería lista, y devuelve su limpieza.
 */
export function LazyMap({
  setup,
  className,
  ariaLabel,
}: {
  setup: (mapboxgl: MapboxGL, container: HTMLDivElement) => () => void;
  /** Alto del mapa (h-…). Reserva el espacio para que nada brinque. */
  className: string;
  ariaLabel: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let cleanup: (() => void) | undefined;

    const load = async () => {
      try {
        const { default: mapboxgl } = await import("@/lib/mapbox");
        if (cancelled) return;
        cleanup = setup(mapboxgl, container);
        setStatus("ready");
      } catch (err) {
        if (cancelled) return;
        console.error("[map] no cargó", err);
        setStatus("error");
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        void load();
      },
      { rootMargin: "300px" }
    );
    observer.observe(container);

    return () => {
      cancelled = true;
      observer.disconnect();
      cleanup?.();
    };
    // El mapa se monta una sola vez por intento; setup no cambia en vivo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-md border border-border",
        className
      )}
    >
      {/* Mapbox exige un contenedor vacío: los avisos van encima, no dentro. */}
      <div ref={containerRef} className="h-full w-full" aria-label={ariaLabel} />
      {status === "loading" && (
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-muted text-sm text-muted-foreground motion-safe:animate-pulse"
          role="status"
        >
          Cargando mapa…
        </div>
      )}
      {status === "error" && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-muted p-4 text-center text-sm text-muted-foreground"
          role="alert"
        >
          No pudimos cargar el mapa. Revisa tu conexión.
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setStatus("loading");
              setAttempt((n) => n + 1);
            }}
          >
            Reintentar
          </Button>
        </div>
      )}
    </div>
  );
}
