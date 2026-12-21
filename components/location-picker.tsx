"use client";

import { useEffect, useRef, useState } from "react";
import { LocateFixed, LoaderCircle } from "lucide-react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { publicEnv } from "@/lib/env";
import { Button } from "@/components/ui/button";
import {
  isInMexico,
  OUTSIDE_COVERAGE_ERROR,
  PRIMARY_ZONE,
} from "@/lib/geo/coverage";

type Coords = { lat: number; lng: number };

/**
 * Mapa para elegir una ubicación en México. Arranca centrado en la zona
 * piloto; con "Usar mi ubicación actual" salta a donde esté el usuario.
 * Reutilizable: Fase 3 lo usa para "última vez vista"; Fase 4 lo usará
 * para avistamientos. Expone la coordenada elegida como inputs hidden
 * lat/lng para que el <form> padre la mande a la Server Action.
 * La validación aquí es UX inmediata; el invariante real se re-valida
 * server-side en la action.
 */
export function LocationPicker({
  initial,
  readOnly = false,
  markers = [],
  hint = "Toca el mapa donde la viste por última vez.",
}: {
  initial?: Coords;
  readOnly?: boolean;
  /** Pins secundarios (teal), p. ej. avistamientos sobre el pin original. */
  markers?: Coords[];
  /** Texto de ayuda mientras no hay punto marcado. */
  hint?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const placeRef = useRef<((lngLat: mapboxgl.LngLat) => void) | null>(null);
  const [coords, setCoords] = useState<Coords | null>(initial ?? null);
  const [outsideWarning, setOutsideWarning] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  // En la calle, con la mascota recién perdida, encontrar tu esquina en un
  // mapa a zoom de ciudad cuesta. El GPS del teléfono lo resuelve en un
  // toque; el punto se puede ajustar después tocando el mapa.
  const useMyLocation = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError("Tu navegador no comparte ubicación. Toca el mapa para marcarla.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const { latitude: lat, longitude: lng } = pos.coords;
        if (!isInMexico(lat, lng)) {
          setGeoError(
            "Tu ubicación está fuera de México. Toca el mapa para marcar el punto."
          );
          return;
        }
        const lngLat = new mapboxgl.LngLat(lng, lat);
        placeRef.current?.(lngLat);
        mapRef.current?.flyTo({ center: lngLat, zoom: 16 });
        setOutsideWarning(false);
        setCoords({ lat, lng });
      },
      () => {
        setLocating(false);
        setGeoError("No pudimos obtener tu ubicación. Toca el mapa para marcarla.");
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  };

  useEffect(() => {
    if (!containerRef.current) return;

    mapboxgl.accessToken = publicEnv.mapboxToken;
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: "mapbox://styles/mapbox/streets-v12",
      center: initial ? [initial.lng, initial.lat] : PRIMARY_ZONE.center,
      zoom: initial ? 15 : 12.5,
    });

    mapRef.current = map;
    map.addControl(new mapboxgl.NavigationControl(), "top-right");

    const placeMarker = (lngLat: mapboxgl.LngLat) => {
      if (!markerRef.current) {
        markerRef.current = new mapboxgl.Marker({ color: "#DC2626" })
          .setLngLat(lngLat)
          .addTo(map);
      } else {
        markerRef.current.setLngLat(lngLat);
      }
    };

    placeRef.current = placeMarker;

    if (initial) placeMarker(new mapboxgl.LngLat(initial.lng, initial.lat));

    const extraMarkers = markers.map((m) =>
      new mapboxgl.Marker({ color: "#0F766E" })
        .setLngLat([m.lng, m.lat])
        .addTo(map)
    );

    if (!readOnly) {
      map.on("click", (e) => {
        const { lat, lng } = e.lngLat;
        if (!isInMexico(lat, lng)) {
          setOutsideWarning(true);
          return;
        }
        setOutsideWarning(false);
        placeMarker(e.lngLat);
        setCoords({ lat, lng });
      });
    }

    return () => {
      extraMarkers.forEach((m) => m.remove());
      markerRef.current = null;
      mapRef.current = null;
      placeRef.current = null;
      map.remove();
    };
    // El mapa se monta una sola vez; initial/readOnly no cambian en vivo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-2">
      {!readOnly && (
        <Button
          type="button"
          variant="outline"
          onClick={useMyLocation}
          disabled={locating}
          className="w-full"
        >
          {locating ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : (
            <LocateFixed aria-hidden="true" />
          )}
          {locating ? "Buscando tu ubicación…" : "Usar mi ubicación actual"}
        </Button>
      )}
      <div
        ref={containerRef}
        className="h-72 w-full rounded-md border border-border"
        aria-label="Mapa para marcar la ubicación"
      />
      {!readOnly && (
        <>
          <p className="text-sm text-muted-foreground">
            {coords
              ? "Ubicación marcada. Puedes ajustarla con otro clic."
              : hint}
          </p>
          {geoError && <p className="text-sm text-destructive">{geoError}</p>}
          {outsideWarning && (
            <p className="text-sm text-destructive">{OUTSIDE_COVERAGE_ERROR}</p>
          )}
          <input type="hidden" name="lat" value={coords?.lat ?? ""} />
          <input type="hidden" name="lng" value={coords?.lng ?? ""} />
        </>
      )}
    </div>
  );
}
