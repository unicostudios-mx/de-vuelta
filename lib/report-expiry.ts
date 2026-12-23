// Vencimiento de reportes. El job diario vive en la base (migración 0012);
// los plazos de aquí deben coincidir con los defaults de esa migración.
const DAY_MS = 24 * 60 * 60 * 1000;

export const LOST_REPORT_DAYS = 60;
export const COMMUNITY_REPORT_DAYS = 30;
/** Desde cuántos días antes se le ofrece al dueño renovar. */
const RENEWAL_WINDOW_DAYS = 7;

/** Fecha de vencimiento contada desde ahora: al publicar o renovar. */
export function expiresInDays(days: number): string {
  return new Date(Date.now() + days * DAY_MS).toISOString();
}

export function isExpiringSoon(expiresAt: string): boolean {
  return new Date(expiresAt).getTime() - Date.now() <= RENEWAL_WINDOW_DAYS * DAY_MS;
}
