import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { REQUEST_STATUS_LABELS } from "@/lib/labels";

export const metadata = { title: "Mis solicitudes — De Vuelta" };

const dateFmt = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeZone: "America/Mexico_City",
});

const STATUS_HELP: Record<string, string> = {
  pending: "El refugio todavía no la revisa.",
  in_contact: "El refugio la revisó y te contactará al teléfono que dejaste.",
  adopted: "¡Felicidades! Gracias por darle un hogar.",
  declined: "El refugio cerró esta solicitud.",
};

export default async function SolicitudesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/solicitudes");

  // El filtro explícito importa: una cuenta de aliado también puede leer
  // (por RLS) las solicitudes que recibe, y esas van en su panel.
  const { data: requests } = await supabase
    .from("adoption_requests")
    .select("id, status, created_at, adoptable_pet_id, pet_name")
    .eq("requester_id", user.id)
    .order("created_at", { ascending: false });

  // El refugio sale de la view pública; un animal ya adoptado o pausado no
  // aparece ahí, así que el nombre viene copiado en la solicitud.
  const ids = (requests ?? []).map((r) => r.adoptable_pet_id);
  const { data: pets } = ids.length
    ? await supabase
        .from("adoptable_pets_public")
        .select("id, name, partner_name")
        .in("id", ids)
    : { data: [] };
  const petById = new Map((pets ?? []).map((p) => [p.id, p]));

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 md:px-6 md:py-10">
      <h1 className="mb-8 text-2xl font-bold text-foreground">
        Mis solicitudes de adopción
      </h1>

      {!requests || requests.length === 0 ? (
        <p className="text-muted-foreground">
          No has enviado solicitudes.{" "}
          <Link href="/adopcion" className="text-primary underline">
            Conoce a los animales en adopción
          </Link>
          .
        </p>
      ) : (
        <div className="space-y-4">
          {requests.map((r) => {
            const pet = petById.get(r.adoptable_pet_id);
            return (
              <Card key={r.id}>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between gap-3">
                    {pet ? (
                      <Link href={`/adopcion/${pet.id}`} className="hover:text-primary">
                        {r.pet_name}
                      </Link>
                    ) : (
                      <span>{r.pet_name}</span>
                    )}
                    <span className="shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
                      {REQUEST_STATUS_LABELS[r.status] ?? r.status}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1 text-sm text-muted-foreground">
                  {pet?.partner_name && <p>Con {pet.partner_name}</p>}
                  <p>Enviada el {dateFmt.format(new Date(r.created_at))}</p>
                  <p>{STATUS_HELP[r.status]}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </main>
  );
}
