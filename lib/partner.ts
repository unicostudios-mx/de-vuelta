import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export type Partner = Database["public"]["Tables"]["partners"]["Row"];

/**
 * El aliado activo vinculado a la sesión, o null. RLS (0008) solo deja
 * leer la fila propia, así que no hace falta filtrar por user_id — pero
 * se filtra igual para que el admin client también funcione.
 * Los aliados se dan de alta a mano en Supabase: `partners.user_id` es lo
 * que convierte una cuenta normal en cuenta de aliado.
 */
export async function getCurrentPartner(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<Partner | null> {
  const { data } = await supabase
    .from("partners")
    .select("*")
    .eq("user_id", userId)
    .eq("active", true)
    .maybeSingle();
  return data;
}
