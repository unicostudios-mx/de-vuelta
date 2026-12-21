// Etiquetas en español para valores que la DB guarda en inglés.
// Compartidas por las superficies de Fase 7.

export const SPECIES_LABELS: Record<string, string> = {
  dog: "Perro",
  cat: "Gato",
  rabbit: "Conejo",
  bird: "Ave",
  reptile: "Reptil",
  rodent: "Roedor",
  other: "Otro",
};

export const SPECIES_OPTIONS = Object.entries(SPECIES_LABELS).map(
  ([value, label]) => ({ value, label })
);

export const PARTNER_TYPE_LABELS: Record<string, string> = {
  vet: "Veterinaria",
  shelter: "Refugio",
  rescue: "Rescatista",
};

export const SEX_LABELS: Record<string, string> = {
  male: "Macho",
  female: "Hembra",
  unknown: "Sexo sin definir",
};

/** "Macho", "Hembra" o null si no se sabe: en un reporte, "Sexo sin
 * definir" no ayuda a reconocer a nadie. */
export function sexLabel(sex: string | null | undefined): string | null {
  return sex === "male" ? "Macho" : sex === "female" ? "Hembra" : null;
}

export const SIZE_LABELS: Record<string, string> = {
  small: "Chico",
  medium: "Mediano",
  large: "Grande",
};

/** "Mediano" → "Tamaño mediano", para que se lea solo en una lista. */
export function sizeLabel(size: string | null | undefined): string | null {
  const l = size ? SIZE_LABELS[size] : undefined;
  return l ? `Tamaño ${l.toLowerCase()}` : null;
}

export const REQUEST_STATUS_LABELS: Record<string, string> = {
  pending: "Enviada",
  in_contact: "En contacto",
  adopted: "Adopción concretada",
  declined: "No procedió",
};

export const RESCUE_CONDITION_LABELS: Record<string, string> = {
  injured: "Herido",
  sick: "Enfermo",
  stray: "Callejero sin dueño aparente",
  other: "Otra situación",
};

export const RESCUE_STATUS_LABELS: Record<string, string> = {
  open: "Sin atender",
  in_progress: "Un aliado lo está atendiendo",
  resolved: "Atendido",
  closed: "Cerrado sin localizar",
};

export function formatAge(months: number | null | undefined): string | null {
  if (months == null) return null;
  if (months < 12) return months === 1 ? "1 mes" : `${months} meses`;
  const years = Math.floor(months / 12);
  return years === 1 ? "1 año" : `${years} años`;
}

export function formatDistance(meters: number | null | undefined): string | null {
  if (meters == null) return null;
  if (meters < 1000) return `a ${Math.round(meters / 50) * 50} m`;
  return `a ${(meters / 1000).toFixed(1)} km`;
}

const relativeFmt = new Intl.RelativeTimeFormat("es-MX", { numeric: "auto" });

/**
 * "hace 3 horas", "ayer", "hace 2 días". En una mascota perdida lo que
 * genera urgencia es cuánto tiempo lleva fuera, no la fecha absoluta.
 * Se calcula al renderizar en el servidor (las páginas son dinámicas).
 */
export function formatRelative(iso: string, now: Date = new Date()): string {
  const diffMin = Math.round((new Date(iso).getTime() - now.getTime()) / 60000);
  const abs = Math.abs(diffMin);
  if (abs < 1) return "hace un momento";
  if (abs < 60) return relativeFmt.format(diffMin, "minute");
  const diffH = Math.round(diffMin / 60);
  if (Math.abs(diffH) < 24) return relativeFmt.format(diffH, "hour");
  return relativeFmt.format(Math.round(diffH / 24), "day");
}

/**
 * Tiempo transcurrido para la píldora de las tarjetas: minutos y horas
 * hasta las 24 h ("Hace 10 h"), días después ("Hace 3 días"). Más
 * preciso que formatRelative, que redondea "ayer" y "anteayer".
 */
export function formatElapsed(iso: string, now: Date = new Date()): string {
  const min = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60000));
  if (min < 60) return min < 1 ? "Hace un momento" : `Hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Hace ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "Hace 1 día" : `Hace ${d} días`;
}
