import "server-only";
import { storageSafeName } from "@/lib/utils";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

// Alta de mascotas compartida entre /mascotas (createPet) y el reporte
// exprés de /reportes/nuevo, que crea mascota y reporte en un solo envío.

const SPECIES_VALUES = ["dog", "cat", "rabbit", "bird", "reptile", "rodent", "other"] as const;

export const petSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio.").max(80),
  species: z.enum(SPECIES_VALUES),
  breed: z.string().trim().max(80).optional().or(z.literal("")),
  color: z.string().trim().min(1, "El color es obligatorio.").max(80),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  sex: z.enum(["male", "female", "unknown"]).optional(),
  size: z.enum(["small", "medium", "large", "unknown"]).optional(),
});

/**
 * Sexo y tamaño como los guarda la DB: el formulario manda "unknown" en
 * los dos cuando no se sabe (Radix Select no acepta ""), y el tamaño
 * desconocido es null.
 */
export function sexSizeColumns(d: { sex?: string; size?: string }) {
  return {
    sex: (d.sex ?? "unknown") as "male" | "female" | "unknown",
    size:
      d.size && d.size !== "unknown"
        ? (d.size as "small" | "medium" | "large")
        : null,
  };
}

export async function uploadPhotos(
  supabase: SupabaseClient<Database>,
  ownerId: string,
  files: FormDataEntryValue[]
): Promise<string[]> {
  const urls: string[] = [];
  for (const entry of files) {
    if (!(entry instanceof File) || entry.size === 0) continue;
    const path = `${ownerId}/${crypto.randomUUID()}-${storageSafeName(entry.name)}`;
    const { error } = await supabase.storage.from("pet-photos").upload(path, entry);
    if (error) throw new Error("No se pudo subir una de las fotos.");
    const { data } = supabase.storage.from("pet-photos").getPublicUrl(path);
    urls.push(data.publicUrl);
  }
  return urls;
}

export async function insertPet(
  formData: FormData
): Promise<{ error: string } | { id: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión expiró. Vuelve a iniciar sesión." };

  const parsed = petSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  let photoUrls: string[];
  try {
    photoUrls = await uploadPhotos(supabase, user.id, formData.getAll("photos"));
  } catch {
    return { error: "No se pudieron subir las fotos. Intenta de nuevo." };
  }

  const { data, error } = await supabase
    .from("pets")
    .insert({
      owner_id: user.id,
      name: parsed.data.name,
      species: parsed.data.species,
      breed: parsed.data.breed || null,
      color: parsed.data.color,
      description: parsed.data.description || null,
      ...sexSizeColumns(parsed.data),
      photo_urls: photoUrls,
    })
    .select("id")
    .single();

  if (error || !data) return { error: "No se pudo guardar la mascota. Intenta de nuevo." };

  revalidatePath("/mascotas");
  return { id: data.id };
}

