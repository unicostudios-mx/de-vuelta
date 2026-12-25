// URL pública canónica. Se usa en pushes, links para compartir, códigos
// QR e imágenes OG: todo lo que sale de la app debe apuntar a producción,
// no al dominio de una preview. Dominio propio desde 2026-11-28; el viejo
// de-vuelta.vercel.app redirige aquí (ver `redirects` en next.config.ts).
export const SITE_URL = "https://de-vuelta.mx";

// Responsable y contacto del aviso de privacidad (/privacidad). El correo
// recibe solicitudes ARCO: tiene que ser un buzón que alguien lea.
export const PRIVACY_OWNER = "Unico Studios";
export const PRIVACY_EMAIL = "de.vuelta.us@gmail.com";

/**
 * Titular legal de De Vuelta, tal como aparece en su constancia del SAT (sin
 * acentos). Meta exige verlo en el sitio para verificar el negocio: no
 * quitarlo ni reescribirlo sin revisar esa verificación.
 */
export const LEGAL_NAME = "Jose Alberto Nicolas Urbina Cabarga";
