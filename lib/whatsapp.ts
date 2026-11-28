import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env";

// Cliente mínimo de la WhatsApp Cloud API (oficial de Meta). Solo lo que
// usa el flujo de reportes reenviados: verificar la firma del webhook,
// bajar fotos y contestar al moderador.
//
// Meta mantiene cada versión de la Graph API unos dos años. Si un día
// responde "unsupported version", subir este número.
const GRAPH = "https://graph.facebook.com/v23.0";

/** Fotos más grandes que esto no se guardan (WhatsApp las comprime a <1 MB). */
const MAX_MEDIA_BYTES = 5 * 1024 * 1024;

/**
 * Valida X-Hub-Signature-256: HMAC-SHA256 del cuerpo CRUDO con el App
 * Secret. Sin esto, cualquiera que adivine la URL podría inyectar
 * borradores haciéndose pasar por un moderador.
 */
export function isValidSignature(rawBody: string, header: string | null): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", serverEnv.whatsappAppSecret)
    .update(rawBody, "utf8")
    .digest();
  const given = Buffer.from(header.slice("sha256=".length), "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// ── Forma del payload (solo los campos que usamos) ──────────────────────

export type WaMessage = {
  id: string;
  from: string;
  timestamp: string;
  type: string;
  text?: { body: string };
  image?: { id: string; mime_type?: string; caption?: string };
  location?: { latitude: number; longitude: number; name?: string; address?: string };
  context?: { forwarded?: boolean; frequently_forwarded?: boolean };
};

export type WaWebhook = {
  object?: string;
  entry?: {
    changes?: {
      field?: string;
      value?: {
        metadata?: { phone_number_id?: string };
        messages?: WaMessage[];
      };
    }[];
  }[];
};

/** Aplana el webhook a la lista de mensajes entrantes (ignora "statuses"). */
export function extractMessages(payload: WaWebhook): WaMessage[] {
  const out: WaMessage[] = [];
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field !== "messages") continue;
      // Un mismo app de Meta puede tener varios números: solo el nuestro.
      const pnid = change.value?.metadata?.phone_number_id;
      if (pnid && pnid !== serverEnv.whatsappPhoneNumberId) continue;
      out.push(...(change.value?.messages ?? []));
    }
  }
  return out;
}

/**
 * México tiene dos formas del mismo celular: Meta suele mandar
 * "521" + 10 dígitos en los webhooks, pero hay cuentas que llegan como
 * "52" + 10 y la API a veces solo entrega a una de las dos. Para la
 * lista de autorizados se aceptan ambas.
 */
export function phoneVariants(phone: string): string[] {
  const mx = phone.match(/^52(1?)(\d{10})$/);
  if (!mx) return [phone];
  return [`52${mx[2]}`, `521${mx[2]}`];
}

/** Para enviar a un celular de México se usa la forma sin el 1. */
function toRecipient(phone: string): string {
  const mx = phone.match(/^521(\d{10})$/);
  return mx ? `52${mx[1]}` : phone;
}

const authHeader = () => ({
  Authorization: `Bearer ${serverEnv.whatsappAccessToken}`,
});

/**
 * Baja una foto recibida. Dos pasos: el id da una URL temporal (~5 min) y
 * esa URL también exige el token. Devuelve null si algo falla.
 */
export async function downloadMedia(
  mediaId: string
): Promise<{ bytes: Buffer; mimeType: string } | null> {
  try {
    const meta = await fetch(`${GRAPH}/${mediaId}`, { headers: authHeader() });
    if (!meta.ok) {
      console.error("[whatsapp] media meta", meta.status, await meta.text());
      return null;
    }
    const { url, mime_type, file_size } = (await meta.json()) as {
      url: string;
      mime_type: string;
      file_size?: number;
    };
    if (file_size && file_size > MAX_MEDIA_BYTES) return null;

    const res = await fetch(url, { headers: authHeader() });
    if (!res.ok) {
      console.error("[whatsapp] media download", res.status);
      return null;
    }
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length > MAX_MEDIA_BYTES) return null;
    return { bytes, mimeType: mime_type };
  } catch (err) {
    console.error("[whatsapp] media fetch failed", err);
    return null;
  }
}

/**
 * Responde al moderador. Texto libre está permitido porque él nos acaba
 * de escribir (ventana de servicio de 24 h). Nunca lanza.
 */
export async function sendText(to: string, body: string): Promise<void> {
  try {
    const res = await fetch(`${GRAPH}/${serverEnv.whatsappPhoneNumberId}/messages`, {
      method: "POST",
      headers: { ...authHeader(), "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: toRecipient(to),
        type: "text",
        text: { body, preview_url: false },
      }),
    });
    if (!res.ok) console.error("[whatsapp] send", res.status, await res.text());
  } catch (err) {
    console.error("[whatsapp] send failed", err);
  }
}
