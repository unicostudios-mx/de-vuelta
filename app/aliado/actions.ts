"use server";

import { z } from "zod";
import { storageSafeName } from "@/lib/utils";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPartner } from "@/lib/partner";
import { notifyAdoptionStatus, notifyRescueUpdate } from "@/lib/notifications";

// Todas las acciones del panel resuelven al aliado desde la sesión; RLS
// (0008) es la barrera real, esto solo da mensajes de error legibles.

export type AdoptablePetActionState = { error: string | null };

const petSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio.").max(80),
  species: z.enum(["dog", "cat", "rabbit", "bird", "reptile", "rodent", "other"]),
  breed: z.string().trim().max(80).optional().or(z.literal("")),
  sex: z.enum(["male", "female", "unknown"]),
  size: z.enum(["small", "medium", "large"]).optional().or(z.literal("")),
  ageYears: z.coerce.number().int().min(0).max(40).optional(),
  ageMonths: z.coerce.number().int().min(0).max(11).optional(),
  description: z
    .string()
    .trim()
    .min(1, "Cuenta su historia: es lo que más mueve a adoptar.")
    .max(2000),
  requirements: z.string().trim().max(2000).optional().or(z.literal("")),
});

async function requirePartner() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, partner: null };
  const partner = await getCurrentPartner(supabase, user.id);
  return { supabase, user, partner };
}

function parsePet(formData: FormData) {
  const raw = Object.fromEntries(formData);
  if (raw.ageYears === "") delete raw.ageYears;
  if (raw.ageMonths === "") delete raw.ageMonths;
  const parsed = petSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message } as const;
  const d = parsed.data;
  const hasAge = d.ageYears != null || d.ageMonths != null;
  return {
    values: {
      name: d.name,
      species: d.species,
      breed: d.breed || null,
      sex: d.sex,
      size: d.size || null,
      age_months: hasAge ? (d.ageYears ?? 0) * 12 + (d.ageMonths ?? 0) : null,
      description: d.description,
      requirements: d.requirements || null,
      sterilized: formData.get("sterilized") === "on",
      vaccinated: formData.get("vaccinated") === "on",
    },
  } as const;
}

async function uploadPhotos(
  supabase: Awaited<ReturnType<typeof createClient>>,
  partnerId: string,
  files: FormDataEntryValue[]
): Promise<string[]> {
  const urls: string[] = [];
  for (const entry of files) {
    if (!(entry instanceof File) || entry.size === 0) continue;
    // La carpeta es el id del ALIADO (no del usuario): así lo exige la
    // policy de storage de la 0008.
    const path = `${partnerId}/${crypto.randomUUID()}-${storageSafeName(entry.name)}`;
    const { error } = await supabase.storage.from("adoption-photos").upload(path, entry);
    if (error) throw new Error("upload failed");
    urls.push(supabase.storage.from("adoption-photos").getPublicUrl(path).data.publicUrl);
  }
  return urls;
}

export async function createAdoptablePet(
  prevState: AdoptablePetActionState,
  formData: FormData
): Promise<AdoptablePetActionState> {
  const { supabase, partner } = await requirePartner();
  if (!partner) return { error: "Tu cuenta no está vinculada a un aliado activo." };

  const parsed = parsePet(formData);
  if ("error" in parsed) return { error: parsed.error ?? "Datos inválidos." };

  let photoUrls: string[];
  try {
    photoUrls = await uploadPhotos(supabase, partner.id, formData.getAll("photos"));
  } catch {
    return { error: "No se pudieron subir las fotos. Intenta de nuevo." };
  }
  if (photoUrls.length === 0) {
    return { error: "Sube al menos una foto: sin foto casi nadie pregunta." };
  }

  const { error } = await supabase.from("adoptable_pets").insert({
    partner_id: partner.id,
    ...parsed.values,
    photo_urls: photoUrls,
  });
  if (error) return { error: "No se pudo publicar. Intenta de nuevo." };

  revalidatePath("/adopcion");
  revalidatePath("/aliado");
  redirect("/aliado?ok=publicado");
}

export async function updateAdoptablePet(
  petId: string,
  prevState: AdoptablePetActionState,
  formData: FormData
): Promise<AdoptablePetActionState> {
  const { supabase, partner } = await requirePartner();
  if (!partner) return { error: "Tu cuenta no está vinculada a un aliado activo." };

  const parsed = parsePet(formData);
  if ("error" in parsed) return { error: parsed.error ?? "Datos inválidos." };

  const { data: existing } = await supabase
    .from("adoptable_pets")
    .select("photo_urls")
    .eq("id", petId)
    .single();
  if (!existing) return { error: "No encontramos esa publicación." };

  let newUrls: string[];
  try {
    newUrls = await uploadPhotos(supabase, partner.id, formData.getAll("photos"));
  } catch {
    return { error: "No se pudieron subir las fotos. Intenta de nuevo." };
  }

  const { error } = await supabase
    .from("adoptable_pets")
    .update({ ...parsed.values, photo_urls: [...existing.photo_urls, ...newUrls] })
    .eq("id", petId);
  if (error) return { error: "No se pudo guardar. Intenta de nuevo." };

  revalidatePath("/adopcion");
  revalidatePath(`/adopcion/${petId}`);
  revalidatePath("/aliado");
  redirect("/aliado?ok=guardado");
}

/** Pausar / volver a publicar. Un animal ya adoptado no se republica. */
export async function setAdoptablePetAvailable(
  petId: string,
  available: boolean
): Promise<void> {
  const { supabase, partner } = await requirePartner();
  if (!partner) return;
  await supabase
    .from("adoptable_pets")
    .update({ available })
    .eq("id", petId)
    .is("adopted_at", null);
  revalidatePath("/adopcion");
  revalidatePath("/aliado");
}

const REQUEST_STATUSES = ["in_contact", "adopted", "declined"] as const;

export async function setAdoptionRequestStatus(
  requestId: string,
  status: (typeof REQUEST_STATUSES)[number]
): Promise<void> {
  if (!REQUEST_STATUSES.includes(status)) return;
  const { supabase, partner } = await requirePartner();
  if (!partner) return;

  // RLS limita el update a solicitudes de este aliado. Al pasar a
  // "adopted", un trigger (0008) retira al animal de la vitrina.
  const { data: updated } = await supabase
    .from("adoption_requests")
    .update({ status })
    .eq("id", requestId)
    .neq("status", "adopted")
    .select("requester_id, pet_name")
    .maybeSingle();

  if (updated?.requester_id) {
    const requesterId = updated.requester_id;
    after(() =>
      notifyAdoptionStatus({ requesterId, petName: updated.pet_name, status })
    );
  }

  revalidatePath("/aliado");
  revalidatePath("/adopcion");
}

const RESCUE_STATUSES = ["in_progress", "resolved", "closed"] as const;

export async function setRescueCaseStatus(
  caseId: string,
  status: (typeof RESCUE_STATUSES)[number]
): Promise<void> {
  if (!RESCUE_STATUSES.includes(status)) return;
  const { supabase, partner } = await requirePartner();
  if (!partner) return;

  const done = status === "resolved" || status === "closed";
  let query = supabase
    .from("rescue_cases")
    .update({
      status,
      taken_by_partner_id: partner.id,
      resolved_at: done ? new Date().toISOString() : null,
    })
    .eq("id", caseId);
  // Tomar un caso solo si nadie lo tomó; cerrarlo solo quien lo tomó (o
  // directo desde abierto). Evita que dos aliados se pisen.
  query =
    status === "in_progress"
      ? query.eq("status", "open")
      : query.or(
          `status.eq.open,and(status.eq.in_progress,taken_by_partner_id.eq.${partner.id})`
        );

  const { data: updated } = await query.select("reporter_id").maybeSingle();

  if (updated?.reporter_id) {
    const reporterId = updated.reporter_id;
    after(() =>
      notifyRescueUpdate({ reporterId, partnerName: partner.name, status })
    );
  }

  revalidatePath("/aliado");
  revalidatePath(`/aliado/rescates/${caseId}`);
  revalidatePath("/rescates");
}
