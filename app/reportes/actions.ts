"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isInMexico, OUTSIDE_COVERAGE_ERROR, pilotZoneFor } from "@/lib/geo/coverage";
import { notifyNewReport } from "@/lib/notifications";
import { insertPet } from "@/lib/pets";
import { expiresInDays, LOST_REPORT_DAYS } from "@/lib/report-expiry";

export type ReportActionState = { error: string | null };

const createReportSchema = z.object({
  petId: z.string().uuid("Elige una mascota."),
  lat: z.coerce.number().refine(Number.isFinite, "Marca la ubicación en el mapa."),
  lng: z.coerce.number().refine(Number.isFinite, "Marca la ubicación en el mapa."),
  // refine (no .max(new Date())): el schema vive a nivel de módulo, así que
  // un new Date() aquí se congelaría al cargar el server. +60s de tolerancia
  // por desfase de reloj entre cliente y servidor.
  lastSeenAt: z.coerce
    .date()
    .refine((d) => d.getTime() <= Date.now() + 60_000, "La fecha no puede ser futura."),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
  reward: z.coerce.number().min(0, "La recompensa no puede ser negativa").optional(),
});

type ReportFields = Omit<z.infer<typeof createReportSchema>, "petId">;

/**
 * Valida lo que describe la pérdida (dónde, cuándo, señas, recompensa).
 * Va antes de crear nada: el reporte exprés no debe dejar una mascota
 * huérfana porque el punto quedó fuera de México.
 */
function parseReportFields(
  formData: FormData
): { error: string } | { data: ReportFields } {
  const raw = Object.fromEntries(formData);
  if (raw.lat === "" || raw.lng === "") {
    return { error: "Marca en el mapa dónde la viste por última vez." };
  }
  if (raw.reward === "") delete raw.reward;

  const parsed = createReportSchema.omit({ petId: true }).safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  // Invariante geográfico del proyecto: la validación del cliente es solo
  // UX — esta es la que protege la base de datos.
  if (!isInMexico(parsed.data.lat, parsed.data.lng)) {
    return { error: OUTSIDE_COVERAGE_ERROR };
  }
  return { data: parsed.data };
}

/** Inserta el reporte, avisa a los vecinos y lleva al dueño a difundirlo. */
async function publishReport(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  petId: string,
  fields: ReportFields
): Promise<ReportActionState> {
  const { data: created, error } = await supabase
    .from("lost_reports")
    .insert({
      pet_id: petId,
      reporter_id: userId,
      last_seen_lat: fields.lat,
      last_seen_lng: fields.lng,
      last_seen_at: fields.lastSeenAt.toISOString(),
      notes: fields.notes || null,
      reward_amount: fields.reward ?? null,
    })
    .select("id, pets(name, species, color)")
    .single();

  // RLS rechaza el insert si la mascota no es del usuario.
  if (error || !created) {
    return { error: "No se pudo crear el reporte. Intenta de nuevo." };
  }

  // Amplificación: broadcast a los vecinos suscritos. Nunca bloquea el flujo.
  // Hoy el push llega a todos los suscritos, así que solo sale para reportes
  // dentro de una zona piloto; fuera, el reporte se publica y se difunde a mano.
  const zone = pilotZoneFor(fields.lat, fields.lng);
  if (zone) {
    await notifyNewReport({
      reportId: created.id,
      petName: created.pets?.name ?? "Una mascota",
      species: created.pets?.species,
      color: created.pets?.color,
      zoneName: zone.name,
    });
  }

  revalidatePath("/reportes");
  revalidatePath("/perdidos");
  // Directo al reporte con el panel de "¿y ahora qué?": lo primero que
  // sirve después de publicar es difundirlo.
  redirect(`/reportes/${created.id}?nuevo=1`);
}

export async function createReport(
  prevState: ReportActionState,
  formData: FormData
): Promise<ReportActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión expiró. Vuelve a iniciar sesión." };

  const petId = createReportSchema.shape.petId.safeParse(formData.get("petId"));
  if (!petId.success) return { error: petId.error.issues[0].message };

  const fields = parseReportFields(formData);
  if ("error" in fields) return fields;

  return publishReport(supabase, user.id, petId.data, fields.data);
}

/**
 * Reporte exprés: para quien perdió a su mascota sin tenerla registrada.
 * Un solo envío crea la mascota (con foto) y su reporte. Primero se valida
 * el reporte, después se crea la mascota y al final el reporte.
 */
export async function createExpressReport(
  prevState: ReportActionState,
  formData: FormData
): Promise<ReportActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión expiró. Vuelve a iniciar sesión." };

  const fields = parseReportFields(formData);
  if ("error" in fields) return fields;

  // `notes` es del reporte; la mascota se crea sin descripción para no
  // duplicar el texto (el dueño puede completarla después).
  const petData = new FormData();
  for (const key of ["name", "species", "breed", "color", "sex", "size"]) {
    petData.set(key, String(formData.get(key) ?? ""));
  }
  for (const photo of formData.getAll("photos")) petData.append("photos", photo);

  const pet = await insertPet(petData);
  if ("error" in pet) return { error: pet.error };

  const result = await publishReport(supabase, user.id, pet.id, fields.data);
  // publishReport solo regresa si falló (si no, redirige). La mascota ya
  // quedó guardada: el reintento normal la ofrece en la lista.
  return {
    error: `${result.error} ${String(formData.get("name"))} ya quedó registrada; recarga la página y publica el reporte desde ahí.`,
  };
}

/**
 * El dueño revisa un avistamiento. `confirmed_at` marca que ya lo revisó;
 * `confirmed` distingue "sí es mi mascota" de "no es". Confirmar NO resuelve
 * el reporte: verla no es tenerla de vuelta.
 */
async function reviewMatch(matchId: string, confirmed: boolean): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Sesión expirada.");

  // RLS restringe el update a los matches de reportes propios. El select
  // devuelve las filas afectadas: sin él, un update bloqueado por RLS
  // responde "ok" con cero filas y el dueño creería que se guardó.
  const { data, error } = await supabase
    .from("matches")
    .update({
      confirmed,
      confirmed_by: user.id,
      confirmed_at: new Date().toISOString(),
    })
    .eq("id", matchId)
    .select("id");

  if (error || !data || data.length === 0) {
    throw new Error("No se pudo guardar tu respuesta.");
  }

  revalidatePath("/reportes", "layout");
}

export async function confirmMatch(matchId: string): Promise<void> {
  await reviewMatch(matchId, true);
}

export async function rejectMatch(matchId: string): Promise<void> {
  await reviewMatch(matchId, false);
}

/** La mascota sigue perdida: el reporte vuelve (o sigue) en público. */
export async function renewReport(reportId: string): Promise<void> {
  const supabase = await createClient();
  // El select devuelve las filas afectadas: sin él, un update bloqueado por
  // RLS responde "ok" con cero filas.
  const { data, error } = await supabase
    .from("lost_reports")
    .update({ status: "active", expires_at: expiresInDays(LOST_REPORT_DAYS) })
    .eq("id", reportId)
    .in("status", ["active", "expired"])
    .select("id");

  if (error || !data || data.length === 0) {
    throw new Error("No se pudo renovar el reporte.");
  }

  revalidatePath("/reportes");
  revalidatePath(`/reportes/${reportId}`);
  revalidatePath("/perdidos");
  revalidatePath("/");
}

export async function resolveReport(reportId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("lost_reports")
    .update({ status: "resolved", resolved_at: new Date().toISOString() })
    .eq("id", reportId)
    .in("status", ["active", "expired"]);

  if (error) throw new Error("No se pudo marcar el reporte como resuelto.");

  revalidatePath("/reportes");
  revalidatePath(`/reportes/${reportId}`);
  redirect("/reportes");
}
