"use server";

import { z } from "zod";
import { storageSafeName } from "@/lib/utils";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import {
  isInMexico,
  OUTSIDE_COVERAGE_ERROR,
  RESCUE_PARTNER_RADIUS_M,
} from "@/lib/geo/coverage";
import { notifyRescueCase } from "@/lib/notifications";
import { puedeReportarRescate } from "@/lib/rate-limit";
import { RESCUE_CONDITION_LABELS } from "@/lib/labels";

export type RescueActionState = { error: string | null };

const rescueSchema = z.object({
  condition: z.enum(["injured", "sick", "stray", "other"]),
  species: z.enum(["dog", "cat", "rabbit", "bird", "reptile", "rodent", "other"]),
  lat: z.coerce.number().refine(Number.isFinite, "Marca la ubicación en el mapa."),
  lng: z.coerce.number().refine(Number.isFinite, "Marca la ubicación en el mapa."),
  description: z
    .string()
    .trim()
    .min(10, "Describe al animal y su situación (al menos 10 caracteres).")
    .max(1000),
});

export async function createRescueCase(
  prevState: RescueActionState,
  formData: FormData
): Promise<RescueActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión expiró. Vuelve a iniciar sesión." };

  const raw = Object.fromEntries(formData);
  if (raw.lat === "" || raw.lng === "") {
    return { error: "Marca en el mapa dónde está el animal." };
  }

  const parsed = rescueSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  // Invariante geográfico: la validación del cliente es UX; esta protege la DB.
  if (!isInMexico(parsed.data.lat, parsed.data.lng)) {
    return { error: OUTSIDE_COVERAGE_ERROR };
  }

  // Antes de subir la foto, igual que los avistamientos.
  if (!(await puedeReportarRescate(supabase, user.id))) {
    return {
      error:
        "Recibimos varios reportes tuyos en la última hora. Espera un poco antes de mandar otro.",
    };
  }

  const photoUrls: string[] = [];
  const photo = formData.get("photo");
  if (photo instanceof File && photo.size > 0) {
    const path = `${user.id}/${crypto.randomUUID()}-${storageSafeName(photo.name)}`;
    const { error: uploadError } = await supabase.storage
      .from("rescue-photos")
      .upload(path, photo);
    if (uploadError) {
      return { error: "No se pudo subir la foto. Intenta de nuevo." };
    }
    photoUrls.push(
      supabase.storage.from("rescue-photos").getPublicUrl(path).data.publicUrl
    );
  }

  const { data: created, error } = await supabase
    .from("rescue_cases")
    .insert({
      reporter_id: user.id,
      condition: parsed.data.condition,
      species: parsed.data.species,
      description: parsed.data.description,
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      photo_urls: photoUrls,
    })
    .select("id")
    .single();

  if (error || !created) {
    return { error: "No se pudo enviar el reporte. Intenta de nuevo." };
  }

  // Push a los aliados cercanos después de responder. La lista de cuentas
  // de aliados se lee con el admin client: un vecino no puede leer partners.
  after(async () => {
    try {
      const admin = createAdminClient();
      const { data: nearby } = await admin.rpc("partners_nearby", {
        p_lat: parsed.data.lat,
        p_lng: parsed.data.lng,
        p_radius_m: RESCUE_PARTNER_RADIUS_M,
      });
      const ids = (nearby ?? []).map((p) => p.id);
      if (ids.length === 0) return;
      const { data: partners } = await admin
        .from("partners")
        .select("user_id")
        .in("id", ids)
        .eq("active", true)
        .not("user_id", "is", null);
      await notifyRescueCase({
        partnerUserIds: (partners ?? []).map((p) => p.user_id!),
        caseId: created.id,
        conditionLabel: RESCUE_CONDITION_LABELS[parsed.data.condition],
      });
    } catch (err) {
      console.error("[rescate] push a aliados falló", err);
    }
  });

  revalidatePath("/rescates");
  redirect("/rescates?reporte=ok");
}
