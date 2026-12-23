import "server-only";

import { createHash } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { REMINDER_DAYS } from "@/lib/report-expiry";
import { SITE_URL } from "@/lib/site";

// Envíos push vía OneSignal. Todo aquí es fire-and-forget: una falla de
// notificación jamás debe tumbar la creación de un reporte o avistamiento
// (el flujo crítico es la base de datos, el push es amplificación).

const ONESIGNAL_APP_ID = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID;

type PushPayload = {
  headings: string;
  contents: string;
  url: string;
  /** Dos envíos con la misma llave (UUID) cuentan como uno en OneSignal. */
  idempotencyKey?: string;
  target:
    | { included_segments: string[] }
    | { include_aliases: { external_id: string[] }; target_channel: "push" };
};

async function sendPush(payload: PushPayload): Promise<void> {
  try {
    const res = await fetch("https://api.onesignal.com/notifications", {
      method: "POST",
      headers: {
        Authorization: `Key ${serverEnv.onesignalRestApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        app_id: ONESIGNAL_APP_ID,
        headings: { en: payload.headings, es: payload.headings },
        contents: { en: payload.contents, es: payload.contents },
        url: payload.url,
        ...(payload.idempotencyKey && { idempotency_key: payload.idempotencyKey }),
        ...payload.target,
      }),
    });
    const body = await res.json();
    if (!res.ok || body.errors) {
      console.error("[push] OneSignal respondió", res.status, body);
    } else {
      console.log("[push] enviado", body.id || "(sin destinatarios aún)");
    }
  } catch (err) {
    console.error("[push] fallo de red hacia OneSignal", err);
  }
}

// La DB guarda la especie en inglés; el push va a usuarios finales.
const SPECIES_ES: Record<string, string> = {
  dog: "perro",
  cat: "gato",
  rabbit: "conejo",
  bird: "ave",
  reptile: "reptil",
  rodent: "roedor",
  other: "mascota",
};

/**
 * Broadcast a todos los suscritos cuando se publica un reporte nuevo.
 * Solo se llama para reportes dentro de una zona piloto: el push todavía
 * no sabe dónde vive cada suscriptor.
 */
export async function notifyNewReport(args: {
  reportId: string;
  petName: string;
  species?: string | null;
  color?: string | null;
  zoneName: string;
}): Promise<void> {
  const especie = args.species ? SPECIES_ES[args.species] ?? args.species : null;
  const señas = [especie, args.color].filter(Boolean).join(", ");
  await sendPush({
    headings: "🔴 Mascota perdida cerca de ti",
    contents: `${args.petName}${señas ? ` (${señas})` : ""} se perdió en ${args.zoneName}. Si la ves, avisa.`,
    url: `${SITE_URL}/perdidos/${args.reportId}`,
    target: { included_segments: ["Total Subscriptions"] },
  });
}

/** Aviso dirigido al dueño del reporte cuando llega un avistamiento. */
export async function notifySightingToOwner(args: {
  ownerId: string;
  reportId: string;
  petName: string;
}): Promise<void> {
  await sendPush({
    headings: `👀 Alguien vio a ${args.petName}`,
    contents: "Un vecino reportó un avistamiento. Ve la ubicación exacta ahora.",
    url: `${SITE_URL}/reportes/${args.reportId}`,
    target: {
      include_aliases: { external_id: [args.ownerId] },
      target_channel: "push",
    },
  });
}

/** UUID estable a partir de un texto (OneSignal solo acepta v3 o v4). */
function stableUuid(text: string): string {
  const h = createHash("sha256").update(text).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Al dueño, unos días antes de que su reporte salga del mapa. */
export async function notifyReportExpiring(args: {
  ownerId: string;
  reportId: string;
  expiresAt: string;
  petName: string;
}): Promise<void> {
  await sendPush({
    headings: `¿Sigues buscando a ${args.petName}?`,
    contents: `En ${REMINDER_DAYS} días su reporte deja de verse en el mapa. Renuévalo con un toque o avisa si ya volvió.`,
    url: `${SITE_URL}/reportes/${args.reportId}`,
    // Incluye el vencimiento: si lo renueva, el siguiente aviso sí sale.
    idempotencyKey: stableUuid(`expiring:${args.reportId}:${args.expiresAt}`),
    target: {
      include_aliases: { external_id: [args.ownerId] },
      target_channel: "push",
    },
  });
}

// ── Fase 7: adopción y rescate ──────────────────────────────────────────

/** Al aliado, cuando alguien manda "Me interesa" sobre uno de sus animales. */
export async function notifyAdoptionInterest(args: {
  partnerUserId: string;
  petName: string;
}): Promise<void> {
  await sendPush({
    headings: `🏡 Alguien quiere adoptar a ${args.petName}`,
    contents: "Llegó una solicitud nueva. Revisa el mensaje y el contacto.",
    url: `${SITE_URL}/aliado`,
    target: {
      include_aliases: { external_id: [args.partnerUserId] },
      target_channel: "push",
    },
  });
}

/** A quien pidió, cuando el aliado mueve su solicitud. */
export async function notifyAdoptionStatus(args: {
  requesterId: string;
  petName: string;
  status: string;
}): Promise<void> {
  const contents: Record<string, string> = {
    in_contact: "El refugio revisó tu solicitud y se pondrá en contacto contigo.",
    adopted: "¡La adopción quedó registrada! Gracias por darle un hogar.",
    declined: "El refugio cerró tu solicitud. Hay más animales esperando.",
  };
  if (!contents[args.status]) return;
  await sendPush({
    headings: `Tu solicitud por ${args.petName}`,
    contents: contents[args.status],
    url: `${SITE_URL}/solicitudes`,
    target: {
      include_aliases: { external_id: [args.requesterId] },
      target_channel: "push",
    },
  });
}

/** A los aliados cercanos con cuenta, cuando un vecino reporta un rescate. */
export async function notifyRescueCase(args: {
  partnerUserIds: string[];
  caseId: string;
  conditionLabel: string;
}): Promise<void> {
  if (args.partnerUserIds.length === 0) return;
  await sendPush({
    headings: "🆘 Animal necesita ayuda cerca de ti",
    contents: `${args.conditionLabel}. Un vecino lo reportó; ve la ubicación exacta.`,
    url: `${SITE_URL}/aliado/rescates/${args.caseId}`,
    target: {
      include_aliases: { external_id: args.partnerUserIds },
      target_channel: "push",
    },
  });
}

/** A quien reportó, cuando un aliado toma o cierra su caso. */
export async function notifyRescueUpdate(args: {
  reporterId: string;
  partnerName: string;
  status: string;
}): Promise<void> {
  const contents: Record<string, string> = {
    in_progress: `${args.partnerName} ya está atendiendo el caso que reportaste.`,
    resolved: `${args.partnerName} atendió al animal que reportaste. Gracias por avisar.`,
    closed: `${args.partnerName} cerró el caso: no fue posible localizar al animal.`,
  };
  if (!contents[args.status]) return;
  await sendPush({
    headings: "Novedades de tu reporte de rescate",
    contents: contents[args.status],
    url: `${SITE_URL}/rescates`,
    target: {
      include_aliases: { external_id: [args.reporterId] },
      target_channel: "push",
    },
  });
}

// ── Reportes reenviados por WhatsApp ────────────────────────────────────

/**
 * Broadcast a todos los suscritos cuando un moderador publica un reporte de
 * la comunidad. Igual que notifyNewReport: solo dentro de una zona piloto.
 */
export async function notifyCommunityReport(args: {
  reportId: string;
  kind: string;
  species: string;
  colonia?: string | null;
  zoneName: string;
  petName?: string | null;
}): Promise<void> {
  const especie = SPECIES_ES[args.species] ?? "mascota";
  const zona = ` en ${args.colonia ?? args.zoneName}`;
  const lost = args.kind === "lost";
  await sendPush({
    headings: lost ? "🔴 Mascota perdida cerca de ti" : "🟢 Encontraron una mascota",
    contents: lost
      ? `${args.petName ?? `Un ${especie}`} se perdió${zona}. Si lo ves, avisa.`
      : `Alguien encontró un ${especie}${zona}. ¿Sabes de quién es?`,
    url: `${SITE_URL}/perdidos/comunidad/${args.reportId}`,
    target: { included_segments: ["Total Subscriptions"] },
  });
}
