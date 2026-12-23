import "server-only";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/server";
import { downloadMedia, phoneVariants, sendText, type WaMessage } from "@/lib/whatsapp";
import { extractCommunityReport, type Extraction } from "@/lib/community-extract";
import { geocodeInMexico } from "@/lib/geo/geocode";
import { coloniaCenter } from "@/lib/geo/colonias-bj";
import { isInMexico, pilotZoneFor } from "@/lib/geo/coverage";
import { notifyCommunityReport } from "@/lib/notifications";
import { COMMUNITY_REPORT_DAYS, expiresInDays } from "@/lib/report-expiry";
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

/** Una ubicación suelta corrige el pin de lo publicado hace menos de esto. */
const PIN_FIX_WINDOW_MS = 10 * 60 * 1000;

/** Push automático: solo si se perdió o encontró hace menos de esto. */
const PUSH_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;

/** Con este número de publicados en la última hora, los siguientes salen sin push. */
const MAX_PUSH_POR_HORA = 3;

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
        if (await movePublishedPin(admin, reportId, moderator.user_id, msg.from, lat, lng)) {
          return;
        }
        await admin.from("community_reports").update({ lat, lng }).eq("id", reportId);
      }
    }

    // 6. Esperar al resto del lote; si llegó otro mensaje después de este,
    //    ese se encarga.
    await new Promise((r) => setTimeout(r, DEBOUNCE_MS));
    if (!(await isLatestMessage(admin, reportId, msg.id))) return;

    let result = await fillDraftWithAI(admin, reportId, { publishAs: moderator.user_id });
    // Algo cambió mientras la IA leía. Si fue un mensaje nuevo, ese vuelve
    // a leer todo; si fue una foto rezagada de este lote, nos toca a nosotros.
    if (result === "stale") {
      if (!(await isLatestMessage(admin, reportId, msg.id))) return;
      result = await fillDraftWithAI(admin, reportId, { publishAs: moderator.user_id });
    }
    await reply(reportId, msg.from, result);
  } catch (err) {
    console.error("[whatsapp] error procesando mensaje", err);
  }
}

async function isLatestMessage(admin: Admin, reportId: string, messageId: string) {
  const { data: latest } = await admin
    .from("whatsapp_messages")
    .select("id")
    .eq("report_id", reportId)
    .order("received_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return !latest || latest.id === messageId;
}

/**
 * Una ubicación que llega sola justo después de publicar corrige el pin de
 * ese reporte. Como ya no es borrador, la función SQL le abrió uno vacío:
 * se borra. Devuelve false si no era el caso.
 */
async function movePublishedPin(
  admin: Admin,
  draftId: string,
  userId: string,
  sender: string,
  lat: number,
  lng: number
): Promise<boolean> {
  const { data: draft } = await admin
    .from("community_reports")
    .select("original_text, photo_urls")
    .eq("id", draftId)
    .single();
  if (!draft || draft.original_text || draft.photo_urls.length > 0) return false;

  const { data: last } = await admin
    .from("community_reports")
    .select("id, kind, species, pet_name")
    .eq("published_by", userId)
    .eq("status", "published")
    .gte("published_at", new Date(Date.now() - PIN_FIX_WINDOW_MS).toISOString())
    .order("published_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!last) return false;

  const { error } = await admin
    .from("community_reports")
    .update({ lat, lng })
    .eq("id", last.id);
  if (error) {
    console.error("[whatsapp] no se pudo mover el pin", error);
    return false;
  }
  await admin
    .from("community_reports")
    .delete()
    .eq("id", draftId)
    .eq("status", "draft")
    .is("original_text", null)
    .filter("photo_urls", "eq", "{}");
  revalidatePath("/perdidos");
  await sendText(
    sender,
    `Moví el pin de ${last.pet_name ?? describe(last)} a la ubicación que mandaste: ${publicUrl(last.id)}`
  );
  return true;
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

const publicUrl = (id: string) => `${SITE_URL}/perdidos/comunidad/${id}`;

function describe(r: { species: string; kind: string }): string {
  return `${SPECIES_ES[r.species] ?? "Animal"} ${KIND_ES[r.kind as keyof typeof KIND_ES]}`;
}

async function reply(reportId: string, sender: string, result: FillResult) {
  const reviewUrl = `${SITE_URL}/moderacion/${reportId}`;

  if (result === "empty" || result === "skipped") return;
  if (result === "located-only") {
    await sendText(sender, "Ubicación guardada. Ahora mándame la foto y el texto del reporte.");
    return;
  }
  if (result === "failed" || result === "stale") {
    await sendText(
      sender,
      `Recibí el reporte pero no pude leerlo, así que NO se publicó. Complétalo aquí: ${reviewUrl}`
    );
    return;
  }

  const { extraction, outcome } = result;
  const resumen = describe(extraction) + (extraction.colonia ? ` en ${extraction.colonia}` : "");

  if (outcome.published) {
    await sendText(
      sender,
      [
        `Publicado: ${resumen}. ${publicUrl(reportId)}`,
        outcome.notified ? "Se avisó por notificación a los vecinos." : null,
        outcome.approximatePin
          ? "El pin quedó en el centro de la colonia. Si sabes el punto, mándame la ubicación."
          : null,
        `Corregir o quitar: ${reviewUrl}`,
      ]
        .filter(Boolean)
        .join("\n\n")
    );
    return;
  }
  if (outcome.duplicateOf) {
    await sendText(
      sender,
      `No lo publiqué porque ya está publicado: ${publicUrl(outcome.duplicateOf)}\n\nSi es otro animal, publícalo aquí: ${reviewUrl}`
    );
    return;
  }
  if (!extraction.is_pet_report) {
    await sendText(
      sender,
      `No lo publiqué: no parece un reporte de mascota perdida o encontrada. Si sí lo es, publícalo aquí: ${reviewUrl}`
    );
    return;
  }
  await sendText(
    sender,
    `NO se publicó (${resumen}). ${outcome.problems.join(" ")}\n\nTambién puedes completarlo aquí: ${reviewUrl}`
  );
}

type Outcome = {
  published: boolean;
  notified: boolean;
  approximatePin: boolean;
  duplicateOf: string | null;
  /** Por qué no se publicó, en frases para el moderador. */
  problems: string[];
};

type FillResult =
  | { extraction: Extraction; outcome: Outcome }
  | "empty"
  | "located-only"
  | "skipped"
  | "stale"
  | "failed";

/**
 * Llena un borrador con lo que la IA lee de su texto y sus fotos, y le
 * pone un primer pin. Con `publishAs` (WhatsApp) además lo publica si está
 * completo; el alta manual en /moderacion/nuevo no lo pasa y siempre deja
 * borrador. Nunca lanza.
 */
export async function fillDraftWithAI(
  admin: Admin,
  reportId: string,
  { publishAs }: { publishAs?: string } = {}
): Promise<FillResult> {
  const { data: draft } = await admin
    .from("community_reports")
    .select("status, original_text, photo_urls, lat, lng, created_at, updated_at, published_by")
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
  const coords =
    draft.lat != null && draft.lng != null
      ? { lat: Number(draft.lat), lng: Number(draft.lng) }
      : (located?.coords ?? null);
  const seenAt = parseSeenAt(extraction.seen_at);

  const problems = publishProblems(extraction, coords, seenAt);
  // published_by con valor en un borrador = alguien lo despublicó a mano:
  // un mensaje suelto no debe volver a subirlo.
  const candidate = Boolean(publishAs) && problems.length === 0 && !draft.published_by;
  const duplicateOf = candidate ? await findDuplicate(admin, reportId, extraction) : null;
  const publish = candidate && !duplicateOf;
  if (publishAs && draft.published_by) problems.push("Ya lo habías despublicado.");

  const notes = [
    extraction.is_pet_report
      ? null
      : "La IA cree que esto NO es un reporte de mascota perdida o encontrada.",
    extraction.publish_blocker,
    extraction.notes_for_moderator,
    located?.note ?? null,
    coords ? null : "No se pudo ubicar en el mapa: marca el punto a mano.",
    duplicateOf ? `Parece duplicado de ${publicUrl(duplicateOf)}` : null,
  ].filter(Boolean);

  // updated_at es el candado: si entró otra foto, texto o edición mientras
  // la IA leía, no se escribe (ni se publica) una lectura incompleta.
  const { data: written, error } = await admin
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
      seen_at: seenAt,
      contact_name: extraction.contact_name,
      contact_phone: extraction.contact_phone,
      reward_amount: extraction.reward_amount,
      sex: extraction.sex,
      size: extraction.size === "unknown" ? null : extraction.size,
      ai_notes: notes.length ? notes.join(" ") : null,
      ...(coords ?? {}),
      ...(publish
        ? {
            status: "published",
            published_by: publishAs,
            published_at: new Date().toISOString(),
            expires_at: expiresInDays(COMMUNITY_REPORT_DAYS),
          }
        : {}),
    })
    .eq("id", reportId)
    .eq("status", "draft")
    .eq("updated_at", draft.updated_at)
    .select("id");
  if (error) {
    console.error("[whatsapp] no se pudo guardar la lectura", error);
    return "failed";
  }
  if (written.length === 0) return "stale";

  let notified = false;
  if (publish && coords) {
    revalidatePath("/perdidos");
    notified = await notifyIfFresh(admin, reportId, extraction, coords, seenAt);
  }

  return {
    extraction,
    outcome: {
      published: publish,
      notified,
      approximatePin: Boolean(located?.note),
      duplicateOf,
      problems,
    },
  };
}

/**
 * Qué le falta a un reporte para salir solo. Son los mismos mínimos que
 * exige el botón Publicar de /moderacion (ubicación, señas y teléfono)
 * más lo que antes notaba la persona que revisaba.
 */
function publishProblems(
  e: Extraction,
  coords: { lat: number; lng: number } | null,
  seenAt: string | null
): string[] {
  const problems: string[] = [];
  if (!e.is_pet_report) problems.push("No parece un reporte de mascota perdida o encontrada.");
  if (e.publish_blocker) problems.push(e.publish_blocker);
  const digits = phoneDigits(e.contact_phone);
  if (digits.length < 10 || digits.length > 13) {
    problems.push("Falta un teléfono de contacto: mándame solo el número (10 dígitos).");
  }
  if (!coords || !isInMexico(coords.lat, coords.lng)) {
    problems.push("No pude ubicarlo en el mapa: mándame la ubicación (clip → Ubicación).");
  }
  if (!e.color && !e.description) problems.push("Faltan el color o las señas.");
  // Dice una fecha pero es futura o de hace más de 90 días: suele ser una
  // cadena vieja que sigue circulando.
  if (e.seen_at && !seenAt) problems.push("La fecha es muy vieja o no cuadra.");
  return problems;
}

const phoneDigits = (phone: string | null) => (phone ?? "").replace(/\D/g, "");

/**
 * El mismo reporte suele circular en varios grupos y reenviarse dos veces.
 * Mismo teléfono, especie y tipo = el mismo, salvo que los nombres digan
 * que son animales distintos.
 */
async function findDuplicate(
  admin: Admin,
  reportId: string,
  e: Extraction
): Promise<string | null> {
  const { data } = await admin
    .from("community_reports")
    .select("id, pet_name, contact_phone")
    .eq("status", "published")
    .eq("kind", e.kind)
    .eq("species", e.species)
    .neq("id", reportId)
    .not("contact_phone", "is", null)
    .order("published_at", { ascending: false })
    .limit(500);

  const phone = phoneDigits(e.contact_phone).slice(-10);
  const name = e.pet_name?.trim().toLowerCase();
  const match = (data ?? []).find((r) => {
    if (phoneDigits(r.contact_phone).slice(-10) !== phone) return false;
    const other = r.pet_name?.trim().toLowerCase();
    return !name || !other || name === other;
  });
  return match?.id ?? null;
}

/**
 * El push va a TODOS los suscritos y ya nadie decide caso por caso, así que
 * solo sale si sirve de algo: dentro de una zona piloto, visto hace poco, y
 * sin convertir una tanda de reenvíos en una ráfaga de avisos.
 */
async function notifyIfFresh(
  admin: Admin,
  reportId: string,
  e: Extraction,
  coords: { lat: number; lng: number },
  seenAt: string | null
): Promise<boolean> {
  const zone = pilotZoneFor(coords.lat, coords.lng);
  if (!zone || !seenAt) return false;
  if (Date.now() - new Date(seenAt).getTime() > PUSH_MAX_AGE_MS) return false;

  const { count, error } = await admin
    .from("community_reports")
    .select("id", { count: "exact", head: true })
    .neq("id", reportId)
    .gte("published_at", new Date(Date.now() - 60 * 60 * 1000).toISOString());
  if (error || (count ?? 0) >= MAX_PUSH_POR_HORA) return false;

  await notifyCommunityReport({
    reportId,
    kind: e.kind,
    species: e.species,
    colonia: e.colonia,
    zoneName: zone.name,
    petName: e.pet_name,
  });
  return true;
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
  // La tabla de colonias es de la zona piloto. Si el mensaje nombra otra
  // ciudad, un homónimo ("Del Valle" en Monterrey) no debe caer aquí.
  const colonia = extraction.outside_cdmx
    ? null
    : (coloniaCenter(extraction.colonia) ?? coloniaCenter(extraction.location_text));

  if (extraction.has_street_reference && extraction.location_text) {
    const query = [extraction.location_text, extraction.colonia].filter(Boolean).join(", ");
    const coords = await geocodeInMexico(query);
    if (coords) return { coords, note: null };
  }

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
