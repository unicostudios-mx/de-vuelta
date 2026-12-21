import "server-only";

import { publicEnv } from "@/lib/env";
import { coloniaCenter } from "@/lib/geo/colonias-bj";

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
    // El resultado mismo puede ser la colonia; su contexto trae los
    // niveles de arriba.
    const colonia =
      (props.feature_type === "neighborhood" ? props.name : undefined) ??
      ctx.neighborhood?.name ??
      null;
    // En la CDMX Mapbox pone la ciudad en `place` y la alcaldía en
    // `locality` (sin acentos: "Benito Juarez"). En el resto del país,
    // `place` es el municipio. Verificado 2026-12-21.
    const inCdmx = ctx.place?.name === "Ciudad de México";
    const municipio = inCdmx
      ? fixAlcaldia(ctx.locality?.name) ?? "CDMX"
      : ctx.place?.name ?? null;
    return { colonia, municipio };
  } catch (err) {
    console.error("[reverse-geocode] falló", err);
    return EMPTY;
  }
}

const ALCALDIAS = [
  "Álvaro Obregón", "Azcapotzalco", "Benito Juárez", "Coyoacán",
  "Cuajimalpa de Morelos", "Cuauhtémoc", "Gustavo A. Madero", "Iztacalco",
  "Iztapalapa", "La Magdalena Contreras", "Miguel Hidalgo", "Milpa Alta",
  "Tláhuac", "Tlalpan", "Venustiano Carranza", "Xochimilco",
];
const strip = (x: string) =>
  x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const ALCALDIA_BY_KEY = new Map(ALCALDIAS.map((a) => [strip(a), a]));

function fixAlcaldia(name: string | undefined): string | null {
  if (!name) return null;
  return ALCALDIA_BY_KEY.get(strip(name)) ?? name;
}

/**
 * "Narvarte Poniente, Benito Juárez". La colonia escrita por la gente
 * (reportes de WhatsApp) gana a la de Mapbox cuando existe.
 */
export function formatPlace(
  place: Place,
  coloniaOverride?: string | null
): string | null {
  const written = coloniaOverride?.trim();
  const colonia = written || place.colonia;
  // El punto aproximado puede caer del otro lado del límite (Atenor Salas
  // junto a la Cuauhtémoc): si la colonia escrita es de BJ, manda ella.
  const municipio =
    written && coloniaCenter(written) ? "Benito Juárez" : place.municipio;
  const parts = [colonia, municipio].filter(
    (x, i, arr): x is string =>
      !!x && arr.findIndex((y) => y?.toLowerCase() === x.toLowerCase()) === i
  );
  return parts.length ? parts.join(", ") : null;
}
