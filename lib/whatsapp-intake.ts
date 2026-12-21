import "server-only";

import { createAdminClient } from "@/lib/supabase/server";
import { downloadMedia, phoneVariants, sendText, type WaMessage } from "@/lib/whatsapp";
import { extractCommunityReport, type Extraction } from "@/lib/community-extract";
import { geocodeInMexico } from "@/lib/geo/geocode";
import { coloniaCenter } from "@/lib/geo/colonias-bj";
import { isInMexico } from "@/lib/geo/coverage";
import { SITE_URL } from "@/lib/site";

type Admin = ReturnType<typeof createAdminClient>;

/**
 * Techo de mensajes por moderador y por hora. Cada lote dispara una
 * extracción con IA (~$0.01-0.02): si un número autorizado se ve
 * comprometido o alguien reenvía un chat entero por error, esto corta.
 */
const MAX_MENSAJES_POR_HORA = 60;

/**
 * Un reporte reenviado llega como varios webhooks (cada foto es un
 * mensaje). Cada uno espera esto y solo el ÚLTIMO del lote corre la
 * extracción y contesta: un análisis y una respuesta por reporte.
 */
const DEBOUNCE_MS = 8_000;

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

const KIND_ES = { lost: "perdido", found: "encontrado" } as const;
const SPECIES_ES: Record<string, string> = {
  dog: "Perro",
  cat: "Gato",
  rabbit: "Conejo",
  bird: "Ave",
  reptile: "Reptil",
  rodent: "Roedor",
  other: "Animal",
};

/**
 * Procesa un mensaje entrante. Corre en after() del webhook, así que
 * nunca debe lanzar: Meta ya recibió su 200.
 */
export async function processWhatsAppMessage(msg: WaMessage): Promise<void> {
  try {
    const admin = createAdminClient();

    // 1. Lista de remitentes autorizados. A un número desconocido no se le
    //    contesta ni se le guarda nada: ni siquiera su teléfono.
    const { data: moderator } = await admin
      .from("moderators")
      .select("user_id")
      .in("whatsapp_phone", phoneVariants(msg.from))
      .eq("active", true)
      .limit(1)
      .maybeSingle();
    if (!moderator) {
      console.warn("[whatsapp] remitente no autorizado, ignorado");
      return;
    }

    const text = (msg.text?.body ?? msg.image?.caption ?? "").trim() || null;
    if (!["text", "image", "location"].includes(msg.type)) {
      await sendText(
        msg.from,
        "Por ahora solo leo texto, fotos y ubicaciones. Reenvíame el reporte con su foto y su texto."
      );
      return;
    }

    // 2. Techo horario (antes de gastar en IA o Storage).
    const desde = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count } = await admin
      .from("whatsapp_messages")
      .select("*", { count: "exact", head: true })
      .eq("sender_phone", msg.from)
      .gte("received_at", desde);
    if ((count ?? 0) >= MAX_MENSAJES_POR_HORA) {
      await sendText(
        msg.from,
        "Llegaste al límite de reenvíos por hora. Espera un rato y vuelve a intentar."
      );
      return;
    }

    // 3. Pegarse al borrador abierto o abrir uno nuevo (atómico en SQL).
    //    Un id repetido (Meta reintenta) choca con la llave primaria y se
    //    descarta sin efectos.
    const { data: reportId, error: attachError } = await admin.rpc(
      "whatsapp_attach_message",
      {
        p_user: moderator.user_id,
        p_message_id: msg.id,
        p_sender: msg.from,
        p_type: msg.type,
        p_text: text,
      }
    );
    if (attachError) {
      if (attachError.code === "23505") return; // reintento de Meta
      console.error("[whatsapp] no se pudo registrar el mensaje", attachError);
      return;
    }

    // 4. Foto → Storage.
    if (msg.type === "image" && msg.image?.id) {
      await savePhoto(admin, reportId, msg.image.id);
    }

    // 5. Ubicación compartida → pin exacto (si cae en México).
    if (msg.type === "location" && msg.location) {
      const { latitude: lat, longitude: lng } = msg.location;
      if (isInMexico(lat, lng)) {
        await admin.from("community_reports").update({ lat, lng }).eq("id", reportId);
      }
    }

    // 6. Esperar al resto del lote; si llegó otro mensaje después de este,
    //    ese se encarga.
    await new Promise((r) => setTimeout(r, DEBOUNCE_MS));
    const { data: latest } = await admin
      .from("whatsapp_messages")
      .select("id")
      .eq("report_id", reportId)
      .order("received_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (latest && latest.id !== msg.id) return;

    await extractAndReply(admin, reportId, msg.from);
  } catch (err) {
    console.error("[whatsapp] error procesando mensaje", err);
  }
}

async function savePhoto(admin: Admin, reportId: string, mediaId: string) {
  const media = await downloadMedia(mediaId);
  if (!media || !IMAGE_TYPES.has(media.mimeType)) return;

  const ext = media.mimeType.split("/")[1].replace("jpeg", "jpg");
  const path = `${reportId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await admin.storage
    .from("community-photos")
    .upload(path, media.bytes, { contentType: media.mimeType });
  if (error) {
    console.error("[whatsapp] no se pudo subir la foto", error);
    return;
  }
  const url = admin.storage.from("community-photos").getPublicUrl(path).data.publicUrl;
  await admin.rpc("community_report_add_photo", { rid: reportId, url });
}

async function extractAndReply(admin: Admin, reportId: string, sender: string) {
  const reviewUrl = `${SITE_URL}/moderacion/${reportId}`;
  const result = await fillDraftWithAI(admin, reportId);

  if (result === "empty") return;
  if (result === "located-only") {
    await sendText(sender, `Ubicación guardada en el borrador: ${reviewUrl}`);
    return;
  }
  if (result === "skipped") return;
  if (result === "failed") {
    await sendText(
      sender,
      `Recibí el reporte pero no pude leerlo automáticamente. Complétalo a mano antes de publicar: ${reviewUrl}`
    );
    return;
  }

  const resumen = result.is_pet_report
    ? `${SPECIES_ES[result.species] ?? "Animal"} ${KIND_ES[result.kind]}` +
      (result.colonia ? ` en ${result.colonia}` : "")
    : "Esto no parece un reporte de mascota";
  await sendText(
    sender,
    `Borrador listo: ${resumen}. Revísalo y publícalo aquí: ${reviewUrl}`
  );
}

/**
 * Llena un borrador con lo que la IA lee de su texto y sus fotos, y le
 * pone un primer pin. Lo usan el webhook de WhatsApp y el alta manual en
 * /moderacion/nuevo. Nunca lanza.
 */
export async function fillDraftWithAI(
  admin: Admin,
  reportId: string
): Promise<Extraction | "empty" | "located-only" | "skipped" | "failed"> {
  const { data: draft } = await admin
    .from("community_reports")
    .select("status, original_text, photo_urls, lat, lng, created_at")
    .eq("id", reportId)
    .single();
  // Si un moderador ya lo tocó en la app mientras tanto, no lo pisamos.
  if (!draft || draft.status !== "draft") return "skipped";

  if (!draft.original_text && draft.photo_urls.length === 0) {
    return draft.lat != null ? "located-only" : "empty";
  }

  const photos = await Promise.all(draft.photo_urls.slice(0, 4).map(fetchAsBase64));
  const extraction = await extractCommunityReport({
    texts: draft.original_text ? [draft.original_text] : [],
    photos: photos.filter((p): p is NonNullable<typeof p> => p !== null),
    receivedAt: new Date(draft.created_at),
  });
  if (!extraction) return "failed";

  const located = draft.lat == null ? await locate(extraction) : null;
  const coords = located?.coords ?? null;

  const notes = [
    extraction.is_pet_report
      ? null
      : "La IA cree que esto NO es un reporte de mascota perdida o encontrada.",
    extraction.notes_for_moderator,
    located?.note ?? null,
    draft.lat == null && !coords
      ? "No se pudo ubicar en el mapa: marca el punto a mano."
      : null,
  ].filter(Boolean);

  await admin
    .from("community_reports")
    .update({
      kind: extraction.kind,
      species: extraction.species,
      pet_name: extraction.pet_name,
      breed: extraction.breed,
      color: extraction.color,
      description: extraction.description,
      colonia: extraction.colonia,
      location_text: extraction.location_text,
      seen_at: parseSeenAt(extraction.seen_at),
      contact_name: extraction.contact_name,
      contact_phone: extraction.contact_phone,
      reward_amount: extraction.reward_amount,
      sex: extraction.sex,
      size: extraction.size === "unknown" ? null : extraction.size,
      ai_notes: notes.length ? notes.join(" ") : null,
      ...(coords ?? {}),
    })
    .eq("id", reportId)
    .eq("status", "draft");

  return extraction;
}

/**
 * Primer pin del borrador. Con calles o un punto concreto, se geocodifica
 * la referencia. Si solo dice la colonia (o el geocodificador no la
 * encuentra), el pin va al centro de la colonia, que viene de una tabla
 * oficial y no depende de cómo Mapbox interprete "Col Moderna".
 */
async function locate(
  extraction: Extraction
): Promise<{ coords: { lat: number; lng: number } | null; note: string | null }> {
  const colonia = coloniaCenter(extraction.colonia) ?? coloniaCenter(extraction.location_text);

  if (extraction.has_street_reference && extraction.location_text) {
    const query = [extraction.location_text, extraction.colonia].filter(Boolean).join(", ");
    const coords = await geocodeInMexico(query);
    if (coords) return { coords, note: null };
  }

  // La tabla de colonias es de la zona piloto (de ahí llega casi todo). Un
  // homónimo de otra ciudad ("Del Valle" en Monterrey) caería aquí: el
  // moderador ve la nota y mueve el pin.
  if (colonia) {
    return {
      coords: { lat: colonia.lat, lng: colonia.lng },
      note: `Pin en el centro de la colonia ${colonia.name}: el reporte no da calles. Muévelo si sabes más.`,
    };
  }

  // Colonia que no está en la tabla (nombre raro o de otra parte de
  // México): último intento con el geocodificador.
  const query = [extraction.location_text, extraction.colonia].filter(Boolean).join(", ");
  return { coords: query ? await geocodeInMexico(query) : null, note: null };
}

async function fetchAsBase64(url: string) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const mediaType = res.headers.get("content-type") ?? "";
    if (!IMAGE_TYPES.has(mediaType)) return null;
    const data = Buffer.from(await res.arrayBuffer()).toString("base64");
    return {
      data,
      mediaType: mediaType as "image/jpeg" | "image/png" | "image/webp" | "image/gif",
    };
  } catch {
    return null;
  }
}

/** Acepta solo fechas válidas, no futuras y de los últimos 90 días. */
function parseSeenAt(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  const t = d.getTime();
  if (Number.isNaN(t)) return null;
  if (t > Date.now() + 60 * 60 * 1000) return null;
  if (t < Date.now() - 90 * 24 * 60 * 60 * 1000) return null;
  return d.toISOString();
}
