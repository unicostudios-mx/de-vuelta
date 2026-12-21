import "server-only";

import { publicEnv } from "@/lib/env";

export type Place = {
  /** Colonia (o barrio/localidad), si Mapbox la conoce. */
  colonia: string | null;
  /** Alcaldía en la CDMX, municipio en el resto del país. */
  municipio: string | null;
};

const EMPTY: Place = { colonia: null, municipio: null };

// Un mes: las colonias no se mudan. Además de la caché de datos de Next,
// un Map en memoria ahorra la vuelta dentro de la misma instancia.
const REVALIDATE_S = 60 * 60 * 24 * 30;
const memo = new Map<string, Promise<Place>>();

type Ctx = { name?: string };
type ReverseBody = {
  features?: {
    properties?: {
      feature_type?: string;
      name?: string;
      context?: {
        neighborhood?: Ctx;
        locality?: Ctx;
        place?: Ctx;
        district?: Ctx;
      };
    };
  }[];
};

/**
 * Colonia y alcaldía/municipio de un punto, para las etiquetas públicas.
 *
 * Se llama SOLO con la ubicación aproximada de las views públicas (rejilla
 * de ~300 m), nunca con la exacta: así no revela nada que el mapa público
 * no muestre ya. Por lo mismo, cerca del borde de una colonia puede dar
 * la vecina; para una etiqueta de "por dónde fue" basta.
 *
 * Si Mapbox falla, devuelve campos vacíos y la tarjeta sale sin lugar.
 */
export function placeForPoint(
  lat: number | null | undefined,
  lng: number | null | undefined
): Promise<Place> {
  if (lat == null || lng == null) return Promise.resolve(EMPTY);
  const key = `${Number(lat).toFixed(4)},${Number(lng).toFixed(4)}`;
  let p = memo.get(key);
  if (!p) {
    p = lookup(Number(lat), Number(lng));
    memo.set(key, p);
    // Un fallo no se queda pegado en memoria: el siguiente render reintenta.
    p.then((r) => {
      if (r === EMPTY) memo.delete(key);
    });
  }
  return p;
}

async function lookup(lat: number, lng: number): Promise<Place> {
  try {
    const url = new URL("https://api.mapbox.com/search/geocode/v6/reverse");
    url.searchParams.set("longitude", String(lng));
    url.searchParams.set("latitude", String(lat));
    url.searchParams.set("types", "neighborhood,locality,place");
    url.searchParams.set("country", "mx");
    url.searchParams.set("language", "es");
    url.searchParams.set("limit", "1");
    url.searchParams.set("access_token", publicEnv.mapboxToken);

    const res = await fetch(url, { next: { revalidate: REVALIDATE_S } });
    if (!res.ok) {
      console.error("[reverse-geocode] Mapbox respondió", res.status);
      return EMPTY;
    }
    const body = (await res.json()) as ReverseBody;
    const props = body.features?.[0]?.properties;
    if (!props) return EMPTY;
    const ctx = props.context ?? {};
    // El resultado mismo puede ser la colonia o la alcaldía; su contexto
    // trae los niveles de arriba.
    const self = (t: string) =>
      props.feature_type === t ? props.name : undefined;
    const colonia =
      self("neighborhood") ?? ctx.neighborhood?.name ??
      self("locality") ?? ctx.locality?.name ?? null;
    const municipio = self("place") ?? ctx.place?.name ?? null;
    return {
      colonia: colonia && colonia !== municipio ? colonia : null,
      municipio,
    };
  } catch (err) {
    console.error("[reverse-geocode] falló", err);
    return EMPTY;
  }
}

/**
 * "Narvarte Poniente, Benito Juárez". La colonia escrita por la gente
 * (reportes de WhatsApp) gana a la de Mapbox cuando existe.
 */
export function formatPlace(
  place: Place,
  coloniaOverride?: string | null
): string | null {
  const colonia = coloniaOverride?.trim() || place.colonia;
  const parts = [colonia, place.municipio].filter(
    (x, i, arr): x is string =>
      !!x && arr.findIndex((y) => y?.toLowerCase() === x.toLowerCase()) === i
  );
  return parts.length ? parts.join(", ") : null;
}
