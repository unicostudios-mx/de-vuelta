import { after, type NextRequest } from "next/server";
import { serverEnv } from "@/lib/env";
import { extractMessages, isValidSignature, type WaWebhook } from "@/lib/whatsapp";
import { processWhatsAppMessage } from "@/lib/whatsapp-intake";

// Webhook de la WhatsApp Cloud API. Meta exige un 200 rápido (si tarda,
// reintenta y duplica), así que todo el trabajo va en after().
// La extracción con IA + la espera del lote caben holgadas en 60 s.
export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Verificación inicial: Meta llama con hub.challenge al guardar la URL. */
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  if (
    params.get("hub.mode") === "subscribe" &&
    params.get("hub.verify_token") === serverEnv.whatsappVerifyToken
  ) {
    return new Response(params.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (!isValidSignature(raw, request.headers.get("x-hub-signature-256"))) {
    return new Response("Invalid signature", { status: 401 });
  }

  let payload: WaWebhook;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  const messages = extractMessages(payload);
  if (messages.length > 0) {
    after(() => Promise.all(messages.map(processWhatsAppMessage)));
  }
  return new Response("OK", { status: 200 });
}
