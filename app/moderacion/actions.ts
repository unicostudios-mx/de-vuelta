"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { fillDraftWithAI } from "@/lib/whatsapp-intake";
import { isModerator } from "@/lib/moderator";
import { isInMexico, OUTSIDE_COVERAGE_ERROR, pilotZoneFor } from "@/lib/geo/coverage";
import { notifyCommunityReport } from "@/lib/notifications";
import { COMMUNITY_REPORT_DAYS, expiresInDays } from "@/lib/report-expiry";
import type { Database } from "@/types/database";

type ReportUpdate = Database["public"]["Tables"]["community_reports"]["Update"];

export type CommunityReportActionState = { error: string | null };

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);

const schema = z.object({
  intent: z.enum(["save", "publish"]),
  kind: z.enum(["lost", "found"]),
  species: z.enum(["dog", "cat", "rabbit", "bird", "reptile", "rodent", "other"]),
  petName: optionalText(80),
  breed: optionalText(80),
  color: optionalText(120),
  sex: z.enum(["male", "female", "unknown"]).default("unknown"),
  size: z
    .enum(["small", "medium", "large", "unknown"])
    .default("unknown")
    .transform((v) => (v === "unknown" ? null : v)),
  description: optionalText(1000),
  colonia: optionalText(80),
  locationText: optionalText(300),
  contactName: optionalText(80),
  contactPhone: z
    .string()
    .trim()
    .max(30)
    .refine((v) => v === "" || /^[+\d\s()-]{8,30}$/.test(v), "Revisa el teléfono de contacto.")
    .transform((v) => v || null),
  seenAt: z
    .string()
    .transform((v) => (v ? new Date(v) : null))
    .refine(
      (d) => d === null || (!Number.isNaN(d.getTime()) && d.getTime() <= Date.now() + 60_000),
      "La fecha no puede ser futura."
    ),
  reward: z
    .string()
    .transform((v) => (v === "" ? null : Number(v)))
    .refine((v) => v === null || (Number.isFinite(v) && v >= 0), "Recompensa inválida."),
  lat: z.string().transform((v) => (v === "" ? null : Number(v))),
  lng: z.string().transform((v) => (v === "" ? null : Number(v))),
  notify: z.string().optional(),
});

async function requireModerator() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !(await isModerator(supabase, user.id))) return null;
  return { supabase, user };
}

export async function saveCommunityReport(
  id: string,
  prevState: CommunityReportActionState,
  formData: FormData
): Promise<CommunityReportActionState> {
  const ctx = await requireModerator();
  if (!ctx) return { error: "Solo los moderadores pueden editar estos reportes." };
  const { supabase, user } = ctx;

  const raw = Object.fromEntries(
    [...formData.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""])
  );
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  const hasLocation = d.lat !== null && d.lng !== null;
  // Invariante geográfico: nada fuera de México entra a la base.
  if (hasLocation && !isInMexico(d.lat!, d.lng!)) {
    return { error: OUTSIDE_COVERAGE_ERROR };
  }

  const { data: current } = await supabase
    .from("community_reports")
    .select("status")
    .eq("id", id)
    .single();
  if (!current) return { error: "No encontramos este reporte." };

  const publishing = d.intent === "publish" && current.status === "draft";
  if (publishing) {
    if (!hasLocation) return { error: "Marca en el mapa dónde fue, aunque sea aproximado." };
    if (!d.description && !d.color) {
      return { error: "Agrega al menos el color o las señas para que se pueda reconocer." };
    }
    if (!d.contactPhone) {
      return { error: "Sin teléfono de contacto nadie podrá avisar. Agrégalo antes de publicar." };
    }
  }

  const { error } = await supabase
    .from("community_reports")
    .update({
      kind: d.kind,
      species: d.species,
      pet_name: d.petName,
      breed: d.breed,
      color: d.color,
      sex: d.sex,
      size: d.size,
      description: d.description,
      colonia: d.colonia,
      location_text: d.locationText,
      contact_name: d.contactName,
      contact_phone: d.contactPhone,
      seen_at: d.seenAt?.toISOString() ?? null,
      reward_amount: d.reward,
      lat: d.lat,
      lng: d.lng,
      ...(publishing
        ? {
            status: "published",
            published_by: user.id,
            published_at: new Date().toISOString(),
            expires_at: expiresInDays(COMMUNITY_REPORT_DAYS),
          }
        : {}),
    })
    .eq("id", id);
  if (error) {
    console.error("[moderacion] update", error);
    return { error: "No se pudo guardar. Intenta de nuevo." };
  }

  // El push va a todos los suscritos: solo tiene sentido dentro de una zona
  // piloto (ahí están los vecinos). Fuera, el reporte se publica sin push.
  const zone = hasLocation ? pilotZoneFor(d.lat!, d.lng!) : null;
  if (publishing && d.notify === "on" && zone) {
    after(() =>
      notifyCommunityReport({
        reportId: id,
        kind: d.kind,
        species: d.species,
        colonia: d.colonia,
        zoneName: zone.name,
        petName: d.petName,
      })
    );
  }

  revalidatePath("/moderacion");
  revalidatePath("/perdidos");
  redirect(publishing ? `/perdidos/comunidad/${id}` : "/moderacion");
}

async function setStatus(id: string, from: string[], patch: ReportUpdate) {
  const ctx = await requireModerator();
  if (!ctx) return;
  await ctx.supabase
    .from("community_reports")
    .update(patch)
    .eq("id", id)
    .in("status", from);
  revalidatePath("/moderacion");
  revalidatePath("/perdidos");
  redirect("/moderacion");
}

/** Descartar un borrador (duplicado, no es mascota, sin datos). */
export async function rejectCommunityReport(id: string) {
  await setStatus(id, ["draft"], { status: "rejected" });
}

/** El animal volvió a casa: sale de /perdidos. */
export async function resolveCommunityReport(id: string) {
  await setStatus(id, ["published", "expired"], {
    status: "resolved",
    resolved_at: new Date().toISOString(),
  });
}

/** Venció pero sigue vigente: vuelve a /perdidos. */
export async function renewCommunityReport(id: string) {
  await setStatus(id, ["expired"], {
    status: "published",
    expires_at: expiresInDays(COMMUNITY_REPORT_DAYS),
  });
}

/** Regresa un publicado a borrador (se publicó con un error). */
export async function unpublishCommunityReport(id: string) {
  await setStatus(id, ["published"], { status: "draft", published_at: null });
}

const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_PHOTOS = 6;

/**
 * Alta manual de un reporte de la comunidad: el moderador sube la captura
 * o el cartel (de un grupo de WhatsApp, de Facebook, de la calle) y, si
 * quiere, pega el texto. Pasa por el mismo camino que WhatsApp: la IA lo
 * llena y se publica solo si está completo; si no, queda en borrador.
 */
export async function createCommunityReport(
  prevState: CommunityReportActionState,
  formData: FormData
): Promise<CommunityReportActionState> {
  const ctx = await requireModerator();
  if (!ctx) return { error: "Solo los moderadores pueden agregar reportes." };

  const text = String(formData.get("text") ?? "").trim().slice(0, 4000) || null;
  const photos = formData
    .getAll("photos")
    .filter((f): f is File => f instanceof File && f.size > 0);
  if (photos.length > MAX_PHOTOS) return { error: `Máximo ${MAX_PHOTOS} fotos por reporte.` };
  if (photos.some((f) => !PHOTO_TYPES.has(f.type))) {
    return { error: "Solo fotos JPEG, PNG o WebP." };
  }
  if (!text && photos.length === 0) {
    return { error: "Sube la captura o pega el texto de la publicación." };
  }

  // Sin policy de insert para authenticated (0010): escribe el service
  // role, ya verificado arriba que quien llama es moderador.
  const admin = createAdminClient();
  const { data: created, error } = await admin
    .from("community_reports")
    .insert({ forwarded_by: ctx.user.id, original_text: text })
    .select("id")
    .single();
  if (error || !created) {
    console.error("[moderacion] insert", error);
    return { error: "No se pudo crear el borrador. Intenta de nuevo." };
  }

  const urls: string[] = [];
  for (const photo of photos) {
    const ext = photo.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${created.id}/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await admin.storage
      .from("community-photos")
      .upload(path, photo, { contentType: photo.type });
    if (upErr) {
      console.error("[moderacion] foto", upErr);
      continue;
    }
    urls.push(admin.storage.from("community-photos").getPublicUrl(path).data.publicUrl);
  }
  if (urls.length) {
    await admin.from("community_reports").update({ photo_urls: urls }).eq("id", created.id);
  }

  // La IA tarda ~10-20 s; el moderador espera en el botón.
  const result = await fillDraftWithAI(admin, created.id, ctx.user.id);
  const published = typeof result === "object" && result.outcome.published;

  revalidatePath("/moderacion");
  redirect(published ? `/perdidos/comunidad/${created.id}` : `/moderacion/${created.id}`);
}
