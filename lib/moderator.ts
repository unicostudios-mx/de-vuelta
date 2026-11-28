import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/**
 * ¿La sesión es de un moderador activo? RLS (0010) solo deja leer la fila
 * propia de `moderators`. Se dan de alta a mano: docs/whatsapp-setup.md.
 */
export async function isModerator(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("moderators")
    .select("user_id")
    .eq("user_id", userId)
    .eq("active", true)
    .maybeSingle();
  return data !== null;
}
