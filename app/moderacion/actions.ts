"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isModerator } from "@/lib/moderator";
import { isInBenitoJuarez } from "@/lib/geo/validate-bj";
import { notifyCommunityReport } from "@/lib/notifications";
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
  // Invariante geográfico: nada fuera de BJ entra a la base.
  if (hasLocation && !isInBenitoJuarez(d.lat!, d.lng!)) {
    return { error: "La ubicación debe estar dentro de Benito Juárez." };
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
          }
        : {}),
    })
    .eq("id", id);
  if (error) {
    console.error("[moderacion] update", error);
    return { error: "No se pudo guardar. Intenta de nuevo." };
  }

  if (publishing && d.notify === "on") {
    after(() =>
      notifyCommunityReport({
        reportId: id,
        kind: d.kind,
        species: d.species,
        colonia: d.colonia,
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
  await setStatus(id, ["published"], {
    status: "resolved",
    resolved_at: new Date().toISOString(),
  });
}

/** Regresa un publicado a borrador (se publicó con un error). */
export async function unpublishCommunityReport(id: string) {
  await setStatus(id, ["published"], { status: "draft", published_at: null });
}
