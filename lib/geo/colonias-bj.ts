// Centro de cada colonia de la Alcaldía Benito Juárez.
//
// Fuente: "Colonias del IECM - 2019" (datos.cdmx.gob.mx, dataset
// coloniascdmx, recurso GeoJSON 8070ee81-9111-437e-a3dd-0c3cc6dce9f4),
// filtrado a NOMDT = "BENITO JUAREZ" (64 unidades territoriales).
// Calculado el 2026-11-28: centroide de área de cada polígono; las
// colonias que el IECM parte en secciones (Del Valle I-VII, Narvarte I-VI,
// Álamos I-II, Portales I-IV) se juntan con un promedio ponderado por área.
// Todos los centroides caen dentro de su polígono y dentro de BJ.
//
// Se usa cuando un reporte solo dice la colonia, sin calles: el pin va al
// centro de la colonia y el moderador lo ajusta si sabe más.

type Colonia = { name: string; lat: number; lng: number; aliases?: string[] };

export const COLONIAS_BJ: Colonia[] = [
  { name: "Acacias", lat: 19.36411, lng: -99.17406 },
  { name: "Actipan", lat: 19.36988, lng: -99.17817 },
  { name: "Álamos", lat: 19.39801, lng: -99.1415 },
  { name: "Albert", lat: 19.37057, lng: -99.13939 },
  {
    name: "Américas Unidas",
    lat: 19.38185,
    lng: -99.14168,
    aliases: ["Americas Unidas Del Lago", "Del Lago"],
  },
  { name: "Atenor Salas", lat: 19.40315, lng: -99.14786 },
  {
    name: "Centro Urbano Presidente Alemán",
    lat: 19.37097,
    lng: -99.17208,
    aliases: ["CUPA", "Multifamiliar Miguel Aleman", "Centro Urbano Presidente Aleman U Hab"],
  },
  { name: "Ciudad de los Deportes", lat: 19.38339, lng: -99.18006 },
  { name: "Crédito Constructor", lat: 19.36493, lng: -99.18032 },
  { name: "Del Valle", lat: 19.38345, lng: -99.16741 },
  { name: "Ermita", lat: 19.35827, lng: -99.14182 },
  { name: "Extremadura Insurgentes", lat: 19.37703, lng: -99.17987 },
  {
    name: "General Pedro María Anaya",
    lat: 19.36048,
    lng: -99.15877,
    aliases: ["General Anaya", "Gral Anaya", "Pedro Maria Anaya"],
  },
  { name: "Independencia", lat: 19.37977, lng: -99.1481 },
  { name: "Insurgentes Mixcoac", lat: 19.37273, lng: -99.18341 },
  { name: "Insurgentes San Borja", lat: 19.38353, lng: -99.17405 },
  { name: "Iztaccíhuatl", lat: 19.39017, lng: -99.13566 },
  { name: "Josefa Ortiz de Domínguez", lat: 19.38766, lng: -99.14069 },
  { name: "Letrán Valle", lat: 19.37613, lng: -99.15507 },
  { name: "María del Carmen", lat: 19.37569, lng: -99.13818 },
  { name: "Merced Gómez", lat: 19.36564, lng: -99.18993 },
  { name: "Miguel Alemán", lat: 19.38979, lng: -99.14453 },
  { name: "Miravalle", lat: 19.3613, lng: -99.14109 },
  { name: "Mixcoac", lat: 19.37288, lng: -99.19 },
  { name: "Moderna", lat: 19.39525, lng: -99.13465 },
  { name: "Nápoles", lat: 19.39369, lng: -99.17644 },
  {
    name: "Ampliación Nápoles",
    lat: 19.3873,
    lng: -99.17773,
    aliases: ["Napoles Ampl", "Napoles Ampliacion", "Ampl Napoles"],
  },
  { name: "Narvarte", lat: 19.39281, lng: -99.15387 },
  { name: "Nativitas", lat: 19.38166, lng: -99.13728 },
  { name: "Niños Héroes de Chapultepec", lat: 19.38628, lng: -99.14409, aliases: ["Ninos Heroes"] },
  { name: "Noche Buena", lat: 19.38069, lng: -99.17885, aliases: ["Nochebuena"] },
  { name: "Nonoalco", lat: 19.38176, lng: -99.18823 },
  { name: "Ocho de Agosto", lat: 19.39412, lng: -99.18706, aliases: ["8 de Agosto"] },
  { name: "Periodista Francisco Zarco", lat: 19.38244, lng: -99.1462, aliases: ["Periodista"] },
  { name: "Piedad Narvarte", lat: 19.4027, lng: -99.15623 },
  { name: "Portales", lat: 19.36576, lng: -99.14918 },
  { name: "Portales Oriente", lat: 19.36592, lng: -99.14021 },
  { name: "Postal", lat: 19.3908, lng: -99.14197 },
  { name: "Residencial Emperadores", lat: 19.36842, lng: -99.15752, aliases: ["Emperadores"] },
  { name: "San José Insurgentes", lat: 19.36651, lng: -99.18547 },
  { name: "San Juan", lat: 19.37836, lng: -99.18468 },
  { name: "San Pedro de los Pinos", lat: 19.39043, lng: -99.18476 },
  { name: "San Simón Ticumac", lat: 19.37489, lng: -99.14464, aliases: ["San Simon"] },
  { name: "Santa Cruz Atoyac", lat: 19.36816, lng: -99.16076, aliases: ["Sta Cruz Atoyac"] },
  { name: "Tlacoquemécatl del Valle", lat: 19.37632, lng: -99.17482, aliases: ["Tlacoquemecatl"] },
  { name: "Vértiz Narvarte", lat: 19.382, lng: -99.15369 },
  { name: "Villa de Cortés", lat: 19.38748, lng: -99.13619 },
  { name: "Xoco", lat: 19.36183, lng: -99.16677 },
  { name: "Zacahuitzco", lat: 19.37321, lng: -99.13876 },
];

/** "Col. Narvarte Pte." → "narvarte pte" (sin acentos, prefijos ni signos). */
function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ ]+/g, " ")
    .replace(/\b(colonia|col|fracc|fraccionamiento|u hab|unidad habitacional)\b/g, " ")
    .replace(/\b(alc|alcaldia|benito juarez|b juarez|cdmx|ciudad de mexico|mexico)\b.*$/, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Las secciones que la gente sí usa ("Narvarte Poniente", "Del Valle
// Centro", "Portales Norte") no existen sueltas en la fuente: se quitan
// para caer en la colonia completa.
const QUALIFIERS = /\b(norte|sur|centro|oriente|poniente|pte|ote|nte)\b/g;

const INDEX = new Map<string, Colonia>();
for (const c of COLONIAS_BJ) {
  for (const n of [c.name, ...(c.aliases ?? [])]) INDEX.set(normalize(n), c);
}

/**
 * Centro de una colonia de BJ a partir del nombre como venga escrito.
 * Devuelve null si no se reconoce (el llamador cae al geocodificador).
 */
export function coloniaCenter(raw: string | null | undefined): Colonia | null {
  if (!raw) return null;
  const n = normalize(raw);
  if (!n) return null;
  const exact = INDEX.get(n);
  if (exact) return exact;
  const base = n.replace(QUALIFIERS, " ").replace(/\s+/g, " ").trim();
  // "Portales Oriente" sí existe; solo se quita el calificativo si la
  // forma completa no está.
  return INDEX.get(base) ?? null;
}
