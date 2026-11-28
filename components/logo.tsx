import { cn } from "@/lib/utils";

/**
 * Símbolo de De Vuelta: una flecha que da la vuelta y regresa al punto de
 * partida (la casa). Reemplaza la huella genérica. Hereda el color del
 * texto (`currentColor`), así que se pinta con clases de token.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-6", className)}
    >
      <path d="M4 12a8 8 0 1 0 2.4-5.7" />
      <path d="M4 4v4.5h4.5" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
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
      <LogoMark className="size-[1.3em]" />
      De Vuelta
    </span>
  );
}
