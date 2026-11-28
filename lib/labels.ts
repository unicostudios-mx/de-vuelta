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

export const SIZE_LABELS: Record<string, string> = {
  small: "Chico",
  medium: "Mediano",
  large: "Grande",
};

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
