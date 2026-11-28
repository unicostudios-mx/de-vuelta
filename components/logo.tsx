import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Símbolo de De Vuelta: una casa con un perro adentro y una flecha lila que
 * da la vuelta y regresa a casa. Versión simplificada (solo el perro, trazos
 * gruesos) porque en la app se ve a 24-40 px: con el gato se empastaba.
 * La versión completa (perro y gato) vive en `public/icons/icon.svg`.
 *
 * Casa y perro heredan `currentColor` (se pintan con clases de token); la
 * flecha usa `arrowClassName` (por defecto `text-community`, jacaranda).
 */
export function LogoMark({
  className,
  arrowClassName = "text-community",
}: {
  className?: string;
  arrowClassName?: string;
}) {
  const clip = useId();
  return (
    <svg
      viewBox="40 30 432 432"
      aria-hidden="true"
      className={cn("size-6", className)}
    >
      <defs>
        <clipPath id={clip}>
          <path d="M166 296V176l90-64 90 64v120a90 90 0 0 1-180 0z" />
        </clipPath>
      </defs>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={44}>
        <path stroke="currentColor" d="M64 214 256 74l192 140M386 164v32M126 164v132a130 130 0 0 0 38 92" />
        <path stroke="currentColor" className={arrowClassName} d="M164 388a130 130 0 0 0 222-92v-34" />
      </g>
      <path
        fill="currentColor"
        stroke="currentColor"
        strokeWidth={12}
        strokeLinejoin="round"
        className={arrowClassName}
        d="M386 204l42 62h-84z"
      />
      <path
        fill="currentColor"
        clipPath={`url(#${clip})`}
        d="M178 470c-8-86-6-166 12-224 10-56 38-90 72-90 22 0 38 12 46 28l22 6c16 4 22 16 18 28-4 12-14 16-28 16l-22 2c-10 10-18 24-24 40-12 40-16 114-14 194z"
      />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-display text-lg font-extrabold tracking-tight text-primary",
        className
      )}
    >
      <LogoMark className="size-[1.4em]" />
      De Vuelta
    </span>
  );
}
