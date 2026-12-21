import Link from "next/link";
import Image from "next/image";
import { CalendarClock, Clock, HandCoins, MapPin } from "lucide-react";
import { Card } from "@/components/ui/card";
import { formatElapsed } from "@/lib/labels";

// "sáb 20 dic, 18:30"
const dateTimeFmt = new Intl.DateTimeFormat("es-MX", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "America/Mexico_City",
});

const mxn = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  maximumFractionDigits: 0,
});

export type LostCardProps = {
  href: string;
  name: string;
  kind: "lost" | "found";
  photo?: string | null;
  /** "Gato · Siamés · Blanco con manchas" */
  description?: string | null;
  /** Cuándo se perdió o se encontró. */
  when?: string | null;
  /** Cuándo se publicó: respaldo de la píldora si no hay `when`. */
  publishedAt?: string | null;
  /** "Narvarte Poniente, Benito Juárez" */
  place?: string | null;
  reward?: number | null;
  /** Señas particulares, recortadas a dos líneas. */
  marks?: string | null;
  source?: string | null;
};

/**
 * Tarjeta de /perdidos. Lo que un vecino necesita para decidir si vio a
 * ese animal, de un vistazo: estado y recompensa sobre la foto, y abajo
 * cuándo y dónde, con íconos, antes que el resto.
 */
export function LostCard({
  href,
  name,
  kind,
  photo,
  description,
  when,
  publishedAt,
  place,
  reward,
  marks,
  source,
}: LostCardProps) {
  const found = kind === "found";
  const whenLabel = found ? "Encontrado el" : "Se perdió el";
  // La píldora dice cuánto lleva fuera. Si el reporte no trae fecha (pasa
  // con carteles de WhatsApp), al menos cuánto lleva publicado.
  const elapsed = when
    ? formatElapsed(when)
    : publishedAt
      ? `Publicado ${formatElapsed(publishedAt).toLowerCase()}`
      : null;

  return (
    <Link href={href} className="group block h-full">
      <Card className="h-full gap-0 overflow-hidden py-0 transition-shadow group-hover:shadow-md">
        {/* La caja va siempre, con foto o sin ella: en una rejilla, la
            tarjeta sin foto se estira para igualar a su vecina y el hueco
            se lee como imagen rota. */}
        <div className="relative aspect-video w-full bg-muted">
          {photo ? (
            <Image
              src={photo}
              alt={name}
              fill
              sizes="(min-width: 640px) 50vw, 100vw"
              className="object-cover"
            />
          ) : (
            <span className="flex h-full items-center justify-center text-sm text-muted-foreground">
              Sin foto
            </span>
          )}
          <span
            className={`absolute top-3 left-3 rounded-full px-3 py-1 text-xs font-bold text-white shadow-sm ${
              found ? "bg-success" : "bg-destructive"
            }`}
          >
            {found ? "Encontrado" : "Perdido"}
          </span>
          {elapsed && (
            <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/75 px-3 py-1 text-xs font-bold text-white shadow-sm">
              <Clock className="size-3.5" aria-hidden />
              {elapsed}
            </span>
          )}
          {reward != null && reward > 0 && (
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-bold text-foreground shadow-md">
              <HandCoins className="size-4 text-success" aria-hidden />
              Recompensa {mxn.format(reward)}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-3 p-4">
          <div>
            <h2 className="font-display text-lg leading-tight font-bold">
              {name}
            </h2>
            {description && (
              <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                {description}
              </p>
            )}
          </div>

          <ul className="space-y-1.5 text-sm font-medium text-foreground">
            <li className="flex items-start gap-2">
              <CalendarClock
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden
              />
              {when ? (
                <span>
                  {whenLabel}{" "}
                  <time dateTime={when}>
                    {dateTimeFmt.format(new Date(when))}
                  </time>
                </span>
              ) : (
                <span className="font-normal text-muted-foreground">
                  El reporte no dice cuándo{" "}
                  {found ? "lo encontraron" : "se perdió"}
                </span>
              )}
            </li>
            {place && (
              <li className="flex items-start gap-2">
                <MapPin
                  className="mt-0.5 size-4 shrink-0 text-primary"
                  aria-hidden
                />
                <span>{place}</span>
              </li>
            )}
          </ul>

          {marks && (
            <p className="line-clamp-2 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">Señas: </span>
              {marks}
            </p>
          )}

          {source && (
            <p className="mt-auto text-xs text-muted-foreground">{source}</p>
          )}
        </div>
      </Card>
    </Link>
  );
}
