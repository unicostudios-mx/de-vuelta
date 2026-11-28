"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { notifyAdoptionInterest } from "@/lib/notifications";
import { puedePedirAdopcion } from "@/lib/rate-limit";

export type AdoptionActionState = { error: string | null };

const requestSchema = z.object({
  requesterName: z.string().trim().min(1, "Escribe tu nombre.").max(80),
  contactPhone: z
    .string()
    .trim()
    .regex(/^[0-9+()\s-]{8,20}$/, "Escribe un teléfono válido (8 a 20 dígitos)."),
  message: z
    .string()
    .trim()
    .min(20, "Cuéntale un poco más al refugio (al menos 20 caracteres).")
    .max(1000),
});

export async function createAdoptionRequest(
  adoptablePetId: string,
  prevState: AdoptionActionState,
  formData: FormData
): Promise<AdoptionActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión expiró. Vuelve a iniciar sesión." };

  const parsed = requestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  if (!(await puedePedirAdopcion(supabase, user.id))) {
    return {
      error:
        "Ya enviaste varias solicitudes hoy. Dale tiempo a los refugios de responder antes de mandar otra.",
    };
  }

  // partner_id lo fija un trigger a partir del animal (0008); el valor que
  // va aquí solo satisface el tipo y se sobrescribe en la base.
  const { data: created, error } = await supabase
    .from("adoption_requests")
    .insert({
      adoptable_pet_id: adoptablePetId,
      requester_id: user.id,
      requester_name: parsed.data.requesterName,
      contact_phone: parsed.data.contactPhone,
      message: parsed.data.message,
    })
    .select("id")
    .single();

  if (error || !created) {
    // 23505 = unique (adoptable_pet_id, requester_id)
    if (error?.code === "23505") {
      return { error: "Ya enviaste una solicitud por este animal." };
    }
    // RLS rechaza si el animal ya no está disponible.
    return {
      error: "No se pudo enviar la solicitud. Puede que ya no esté disponible.",
    };
  }

  // Push al aliado fuera del camino crítico. El user_id del aliado se lee
  // con el admin client: quien pide no puede leer partners (RLS) y ese
  // dato nunca llega al cliente.
  after(async () => {
    try {
      const admin = createAdminClient();
      const { data: pet } = await admin
        .from("adoptable_pets")
        .select("name, partners(user_id)")
        .eq("id", adoptablePetId)
        .single();
      if (pet?.partners?.user_id) {
        await notifyAdoptionInterest({
          partnerUserId: pet.partners.user_id,
          petName: pet.name,
        });
      }
    } catch (err) {
      console.error("[adopcion] push al aliado falló", err);
    }
  });

  revalidatePath(`/adopcion/${adoptablePetId}`);
  revalidatePath("/solicitudes");
  redirect(`/adopcion/${adoptablePetId}?solicitud=ok`);
}
