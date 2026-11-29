import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Logo de De Vuelta tal cual se diseñó en Canva ("Propuestas de logotipo
 * para De Vuelta", página 1): casa con perro y gato y una flecha lila que
 * regresa a casa. Es una imagen (PNG), no un SVG: no hereda color de texto.
 * `tone="blanco"` es la versión para fondos teal.
 */
export function LogoMark({
  className,
  tone = "color",
}: {
  className?: string;
  tone?: "color" | "blanco";
}) {
  return (
    <Image
      src={tone === "blanco" ? "/icons/logo-blanco.png" : "/icons/logo-color.png"}
      alt=""
      aria-hidden="true"
      width={256}
      height={256}
      className={cn("size-6 shrink-0", className)}
    />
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
      <LogoMark className="size-[1.6em]" />
      De Vuelta
    </span>
  );
}
