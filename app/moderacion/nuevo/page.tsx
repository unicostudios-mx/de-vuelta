import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isModerator } from "@/lib/moderator";
import { NewCommunityReportForm } from "@/components/new-community-report-form";
import { createCommunityReport } from "@/app/moderacion/actions";

export const metadata = { title: "Nuevo reporte — De Vuelta" };
// La extracción con IA corre dentro de la acción.
export const maxDuration = 60;

export default async function NuevoReportePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/moderacion/nuevo");
  if (!(await isModerator(supabase, user.id))) redirect("/cuenta");

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 md:px-6 md:py-10">
      <Link href="/moderacion" className="text-sm text-primary underline">
        ← Volver a moderación
      </Link>
      <h1 className="mt-4 mb-2 text-2xl font-bold text-foreground">Nuevo reporte</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Para publicaciones que viste en otro grupo, en Facebook o en un cartel en la calle.
        Sube un reporte a la vez: solo mascotas perdidas o encontradas en Benito Juárez.
      </p>
      <NewCommunityReportForm action={createCommunityReport} />
    </main>
  );
}
