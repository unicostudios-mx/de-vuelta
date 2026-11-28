import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { InterestForm } from "@/components/interest-form";
import { createAdoptionRequest } from "@/app/adopcion/actions";

export default async function MeInteresaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/adopcion/${id}/me-interesa`)}`);

  const [{ data: pet }, { data: profile }, { data: existing }] = await Promise.all([
    supabase
      .from("adoptable_pets_public")
      .select("id, name, partner_name, requirements")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("users").select("display_name, phone").eq("id", user.id).maybeSingle(),
    supabase
      .from("adoption_requests")
      .select("id")
      .eq("adoptable_pet_id", id)
      .eq("requester_id", user.id)
      .maybeSingle(),
  ]);

  if (!pet) notFound();
  if (existing) redirect(`/adopcion/${id}`);

  return (
    <main className="mx-auto max-w-lg px-4 py-8 md:px-6 md:py-10">
      <h1 className="mb-2 text-2xl font-bold text-foreground">
        Me interesa adoptar a {pet.name}
      </h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Tu solicitud le llega a {pet.partner_name}. Ellos deciden y te
        contactan; De Vuelta solo los pone en contacto.
      </p>

      {pet.requirements && (
        <div className="mb-6 rounded-md border border-border bg-card px-4 py-3 text-sm">
          <p className="mb-1 font-medium text-foreground">Requisitos del refugio</p>
          <p className="whitespace-pre-line text-muted-foreground">{pet.requirements}</p>
        </div>
      )}

      <InterestForm
        action={createAdoptionRequest.bind(null, id)}
        defaultName={profile?.display_name ?? ""}
        defaultPhone={profile?.phone ?? ""}
      />
    </main>
  );
}
