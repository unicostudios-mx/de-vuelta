import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPartner } from "@/lib/partner";
import { AdoptablePetForm } from "@/components/adoptable-pet-form";
import { updateAdoptablePet } from "@/app/aliado/actions";

export default async function EditarAdoptablePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/aliado");
  if (!(await getCurrentPartner(supabase, user.id))) redirect("/aliado");

  // RLS: solo devuelve animales de este aliado.
  const { data: pet } = await supabase
    .from("adoptable_pets")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!pet || pet.adopted_at) notFound();

  return (
    <main className="mx-auto max-w-lg px-4 py-8 md:px-6 md:py-10">
      <h1 className="mb-8 text-2xl font-bold text-foreground">Editar a {pet.name}</h1>
      <AdoptablePetForm
        action={updateAdoptablePet.bind(null, pet.id)}
        pet={pet}
        submitLabel="Guardar cambios"
      />
    </main>
  );
}
