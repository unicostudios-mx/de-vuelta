// Vencimiento de reportes. El job diario vive en la base (migración 0012);
// los plazos de aquí deben coincidir con los defaults de esa migración.
const DAY_MS = 24 * 60 * 60 * 1000;

export const LOST_REPORT_DAYS = 60;
export const COMMUNITY_REPORT_DAYS = 30;
/** Desde cuántos días antes se le ofrece al dueño renovar. */
const RENEWAL_WINDOW_DAYS = 7;
/** Con cuántos días de anticipación se le avisa por push. */
export const REMINDER_DAYS = 3;

/** Fecha de vencimiento contada desde ahora: al publicar o renovar. */
export function expiresInDays(days: number): string {
  return new Date(Date.now() + days * DAY_MS).toISOString();
}

export function isExpiringSoon(expiresAt: string): boolean {
  return new Date(expiresAt).getTime() - Date.now() <= RENEWAL_WINDOW_DAYS * DAY_MS;
}

/**
 * Reportes a los que hoy les toca aviso: los que vencen dentro de
 * REMINDER_DAYS días. Va por día calendario (UTC), no por horas desde ahora:
 * el cron de Vercel puede correr hasta una hora tarde y así ningún reporte
 * se queda entre dos corridas ni cae en ambas.
 */
export function reminderWindow(now: Date = new Date()): { from: string; to: string } {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const from = today + REMINDER_DAYS * DAY_MS;
  return {
    from: new Date(from).toISOString(),
    to: new Date(from + DAY_MS).toISOString(),
  };
}
