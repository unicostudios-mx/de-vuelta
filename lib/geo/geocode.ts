import "server-only";

import { publicEnv } from "@/lib/env";
import { isInMexico, PRIMARY_ZONE } from "@/lib/geo/coverage";

/**
 * Convierte una referencia escrita ("Uxmal y Av. Universidad, Narvarte")
 * en coordenadas en México. Los reportes de WhatsApp se publican con este
 * pin sin que nadie lo revise: si el resultado cae fuera de México, es tan
 * vago como un estado entero o algo falla, devuelve null y el reporte
 * espera a que alguien marque el punto.
 *
 * La búsqueda abarca todo el país, con preferencia por la zona piloto
 * principal: casi todo lo que llega viene de ahí, y una referencia sin
 * ciudad ("Uxmal y Universidad") debe caer en la Narvarte y no en otro
 * estado. Si el texto nombra otra ciudad, Mapbox la respeta.
 */
export async function geocodeInMexico(
  query: string
): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = new URL("https://api.mapbox.com/search/geocode/v6/forward");
    url.searchParams.set("q", query);
    url.searchParams.set("proximity", PRIMARY_ZONE.center.join(","));
    url.searchParams.set("country", "mx");
    url.searchParams.set("language", "es");
    url.searchParams.set("limit", "1");
    url.searchParams.set("access_token", publicEnv.mapboxToken);

    const res = await fetch(url);
    if (!res.ok) {
      console.error("[geocode] Mapbox respondió", res.status);
      return null;
    }
    const body = (await res.json()) as {
      features?: {
        geometry?: { coordinates?: [number, number] };
        properties?: { feature_type?: string };
      }[];
    };
    const feature = body.features?.[0];
    const coords = feature?.geometry?.coordinates;
    if (!coords) return null;
    // "CDMX" o "Jalisco" a secas: el centro del estado no ubica a nadie.
    if (["country", "region"].includes(feature.properties?.feature_type ?? "")) return null;
    const [lng, lat] = coords;
    return isInMexico(lat, lng) ? { lat, lng } : null;
  } catch (err) {
    console.error("[geocode] falló", err);
    return null;
  }
}
