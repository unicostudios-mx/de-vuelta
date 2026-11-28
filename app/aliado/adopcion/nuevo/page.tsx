import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPartner } from "@/lib/partner";
import { AdoptablePetForm } from "@/components/adoptable-pet-form";
import { createAdoptablePet } from "@/app/aliado/actions";

export const metadata = { title: "Publicar animal en adopción — De Vuelta" };

export default async function NuevoAdoptablePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/aliado/adopcion/nuevo");
  if (!(await getCurrentPartner(supabase, user.id))) redirect("/aliado");

  return (
    <main className="mx-auto max-w-lg px-4 py-8 md:px-6 md:py-10">
      <h1 className="mb-8 text-2xl font-bold text-foreground">
        Publicar animal en adopción
      </h1>
      <AdoptablePetForm action={createAdoptablePet} submitLabel="Publicar" />
    </main>
  );
}
