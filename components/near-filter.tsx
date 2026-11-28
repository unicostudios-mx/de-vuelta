"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import dynamic from "next/dynamic";
import { isInBenitoJuarez } from "@/lib/geo/validate-bj";
import { RADIUS_OPTIONS_KM, type NearFilter as Filter } from "@/lib/geo/near";

// mapbox-gl pesa ~500 kB: solo se descarga si el usuario abre el mapa.
const LocationPicker = dynamic(
  () => import("@/components/location-picker").then((m) => m.LocationPicker),
  {
    ssr: false,
    loading: () => (
      <div className="h-72 w-full animate-pulse rounded-md border border-border bg-muted" />
    ),
  }
);

/**
 * Filtro "cerca de ti". El punto se elige con el GPS del teléfono o
 * tocando el mapa, y viaja solo en la URL (?lat=&lng=&km=): no se guarda.
 * Es un <form method="get">, así que LocationPicker aporta lat/lng con sus
 * inputs hidden igual que en los formularios de reporte.
 */
export function NearFilter({
  filter,
  extraParams = {},
}: {
  filter: Filter;
  /** Otros parámetros de la URL que deben sobrevivir al filtrar (p. ej. tipo). */
  extraParams?: Record<string, string | undefined>;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [showMap, setShowMap] = useState(false);
  const [km, setKm] = useState(filter.active ? filter.km : 2);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const extras = Object.entries(extraParams).filter(
    (e): e is [string, string] => Boolean(e[1])
  );

  const go = (lat: number, lng: number) => {
    const qs = new URLSearchParams(extras);
    qs.set("lat", lat.toFixed(5));
    qs.set("lng", lng.toFixed(5));
    qs.set("km", String(km));
    router.push(`${pathname}?${qs.toString()}`);
  };

  const useMyLocation = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError("Tu navegador no comparte ubicación. Elige el punto en el mapa.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const { latitude, longitude } = pos.coords;
        if (!isInBenitoJuarez(latitude, longitude)) {
          setGeoError(
            "Estás fuera de Benito Juárez. Elige en el mapa un punto dentro de la alcaldía."
          );
          setShowMap(true);
          return;
        }
        go(latitude, longitude);
      },
      () => {
        setLocating(false);
        setGeoError("No pudimos obtener tu ubicación. Elige el punto en el mapa.");
        setShowMap(true);
      },
      { enableHighAccuracy: false, timeout: 10_000 }
    );
  };

  const clearQs = new URLSearchParams(extras).toString();

  return (
    <section className="mb-6 rounded-md border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-foreground">
          Radio
          <select
            value={km}
            onChange={(e) => setKm(Number(e.target.value))}
            className="h-11 rounded-md border border-input bg-background px-2 text-sm md:h-9"
          >
            {RADIUS_OPTIONS_KM.map((r) => (
              <option key={r} value={r}>
                {r} km
              </option>
            ))}
          </select>
        </label>
        <Button type="button" size="sm" onClick={useMyLocation} disabled={locating}>
          {locating ? "Ubicando…" : "Cerca de mí"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setShowMap((v) => !v)}
        >
          {showMap ? "Ocultar mapa" : "Elegir punto en el mapa"}
        </Button>
        {filter.active && (
          <Link
            href={clearQs ? `${pathname}?${clearQs}` : pathname}
            className="text-sm text-primary underline"
          >
            Quitar filtro
          </Link>
        )}
      </div>

      {filter.active && (
        <p className="mt-3 text-sm text-muted-foreground">
          Mostrando resultados a {filter.km} km o menos de tu punto.
        </p>
      )}
      {!filter.active && filter.outside && (
        <p className="mt-3 text-sm text-destructive">
          Ese punto está fuera de Benito Juárez; se muestran todos los resultados.
        </p>
      )}
      {geoError && <p className="mt-3 text-sm text-destructive">{geoError}</p>}

      {showMap && (
        <form method="get" action={pathname} className="mt-4 space-y-3">
          {extras.map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <input type="hidden" name="km" value={km} />
          <LocationPicker
            initial={filter.active ? { lat: filter.lat, lng: filter.lng } : undefined}
            hint="Toca el mapa en el punto desde donde quieres buscar."
          />
          <Button type="submit" size="sm">
            Buscar desde este punto
          </Button>
        </form>
      )}
    </section>
  );
}
