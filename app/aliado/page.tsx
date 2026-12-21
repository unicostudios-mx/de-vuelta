import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPartner } from "@/lib/partner";
import { distanceMeters, RESCUE_PARTNER_RADIUS_M } from "@/lib/geo/coverage";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { RescueStatusBadge } from "@/components/rescue-status-badge";
import {
  setAdoptablePetAvailable,
  setAdoptionRequestStatus,
} from "@/app/aliado/actions";
import {
  PARTNER_TYPE_LABELS,
  REQUEST_STATUS_LABELS,
  RESCUE_CONDITION_LABELS,
  SPECIES_LABELS,
} from "@/lib/labels";

export const metadata = { title: "Panel de aliado — De Vuelta" };

const dateFmt = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

const OK_MESSAGES: Record<string, string> = {
  publicado: "Publicado. Ya aparece en la sección de adopción.",
  guardado: "Cambios guardados.",
};

export default async function AliadoPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>;
}) {
  const { ok } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/aliado");

  const partner = await getCurrentPartner(supabase, user.id);
  if (!partner) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16 text-center">
        <h1 className="mb-3 text-2xl font-bold text-foreground">Panel de aliados</h1>
        <p className="text-muted-foreground">
          Esta sección es para veterinarias, refugios y rescatistas
          verificados. Tu cuenta no está vinculada a ninguno. Si representas
          a uno y quieres sumarte, escríbenos y te damos de alta.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link href="/aliados">Ver aliados actuales</Link>
        </Button>
      </main>
    );
  }

  const [{ data: requests }, { data: rescues }, { data: pets }] = await Promise.all([
    supabase
      .from("adoption_requests")
      .select("*")
      .eq("partner_id", partner.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("rescue_cases")
      .select("id, condition, species, description, photo_urls, status, taken_by_partner_id, created_at, lat, lng")
      .in("status", ["open", "in_progress"])
      .order("created_at", { ascending: false }),
    supabase
      .from("adoptable_pets")
      .select("id, name, species, photo_urls, available, adopted_at")
      .eq("partner_id", partner.id)
      .order("created_at", { ascending: false }),
  ]);

  const openRequests = (requests ?? []).filter(
    (r) => r.status === "pending" || r.status === "in_contact"
  );
  const closedRequests = (requests ?? []).filter(
    (r) => r.status === "adopted" || r.status === "declined"
  );
  // Los que tomó OTRO aliado no estorban aquí: ya tienen responsable. Los
  // abiertos, solo los que quedan a su alcance (el mismo radio del push).
  const visibleRescues = (rescues ?? []).filter(
    (c) =>
      c.taken_by_partner_id === partner.id ||
      (c.status === "open" &&
        distanceMeters(partner, { lat: Number(c.lat), lng: Number(c.lng) }) <=
          RESCUE_PARTNER_RADIUS_M)
  );

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 md:px-6 md:py-10">
      {ok && OK_MESSAGES[ok] && (
        <p className="mb-6 rounded-md bg-accent px-4 py-3 text-sm text-accent-foreground">
          {OK_MESSAGES[ok]}
        </p>
      )}

      <h1 className="text-2xl font-bold text-foreground">{partner.name}</h1>
      <p className="mb-10 text-sm text-muted-foreground">
        Panel de aliado · {PARTNER_TYPE_LABELS[partner.type] ?? partner.type} verificado
      </p>

      {/* ── Solicitudes ─────────────────────────────────────────────── */}
      <section className="mb-12">
        <h2 className="mb-4 text-lg font-semibold text-foreground">
          Solicitudes de adopción{" "}
          <span className="text-muted-foreground">({openRequests.length} abiertas)</span>
        </h2>
        {openRequests.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No hay solicitudes abiertas. Cuando alguien toque “Me interesa” te
            llega una notificación y aparece aquí.
          </p>
        ) : (
          <div className="space-y-4">
            {openRequests.map((r) => (
              <Card key={r.id}>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between gap-3">
                    <span>
                      {r.requester_name} · por {r.pet_name}
                    </span>
                    <span className="shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
                      {r.status === "pending" ? "Nueva" : REQUEST_STATUS_LABELS[r.status]}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <p className="whitespace-pre-line text-foreground">{r.message}</p>
                  <p className="text-muted-foreground">
                    <a href={`tel:${r.contact_phone}`} className="text-primary underline">
                      {r.contact_phone}
                    </a>{" "}
                    · {dateFmt.format(new Date(r.created_at))}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {r.status === "pending" && (
                      <ConfirmActionButton
                        action={setAdoptionRequestStatus.bind(null, r.id, "in_contact")}
                      >
                        Ya la contacté
                      </ConfirmActionButton>
                    )}
                    <ConfirmActionButton
                      action={setAdoptionRequestStatus.bind(null, r.id, "adopted")}
                      confirmText={`¿Registrar que ${r.requester_name} adoptó a ${r.pet_name}? La publicación se retira de la vitrina y no se puede deshacer.`}
                      className="bg-success text-white hover:bg-success/90"
                    >
                      Adopción concretada
                    </ConfirmActionButton>
                    <ConfirmActionButton
                      action={setAdoptionRequestStatus.bind(null, r.id, "declined")}
                      confirmText="¿Cerrar esta solicitud? Se le avisará a la persona."
                      variant="outline"
                    >
                      No procede
                    </ConfirmActionButton>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
        {closedRequests.length > 0 && (
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer text-muted-foreground">
              Ver {closedRequests.length} cerradas
            </summary>
            <ul className="mt-2 space-y-1 text-muted-foreground">
              {closedRequests.map((r) => (
                <li key={r.id}>
                  {r.requester_name} · {r.pet_name} ·{" "}
                  {REQUEST_STATUS_LABELS[r.status]}
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {/* ── Rescates ────────────────────────────────────────────────── */}
      <section className="mb-12">
        <h2 className="mb-4 text-lg font-semibold text-foreground">
          Animales que necesitan ayuda{" "}
          <span className="text-muted-foreground">({visibleRescues.length})</span>
        </h2>
        {visibleRescues.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No hay casos abiertos cerca de ti ahora mismo.
          </p>
        ) : (
          <div className="space-y-4">
            {visibleRescues.map((c) => (
              <Link key={c.id} href={`/aliado/rescates/${c.id}`} className="block">
                <Card className="transition-shadow hover:shadow-md">
                  <CardHeader className="flex flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      {c.photo_urls[0] && (
                        <Image
                          src={c.photo_urls[0]}
                          alt=""
                          width={48}
                          height={48}
                          className="size-12 rounded-full object-cover"
                        />
                      )}
                      <CardTitle>
                        {SPECIES_LABELS[c.species] ?? c.species} ·{" "}
                        {RESCUE_CONDITION_LABELS[c.condition] ?? c.condition}
                      </CardTitle>
                    </div>
                    <RescueStatusBadge status={c.status} />
                  </CardHeader>
                  <CardContent className="space-y-1 text-sm text-muted-foreground">
                    <p className="line-clamp-2 text-foreground">{c.description}</p>
                    <p>Reportado: {dateFmt.format(new Date(c.created_at))}</p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* ── Animales en adopción ────────────────────────────────────── */}
      <section>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-foreground">Mis animales en adopción</h2>
          <Button asChild size="sm">
            <Link href="/aliado/adopcion/nuevo">Publicar animal</Link>
          </Button>
        </div>
        {!pets || pets.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aún no publicas ninguno. Una buena foto y su historia hacen casi
            todo el trabajo.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border bg-card">
            {pets.map((pet) => (
              <li key={pet.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                {pet.photo_urls[0] && (
                  <Image
                    src={pet.photo_urls[0]}
                    alt=""
                    width={48}
                    height={48}
                    className="size-12 rounded-md object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground">{pet.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {pet.adopted_at
                      ? "Adoptado 🎉"
                      : pet.available
                        ? "Publicado"
                        : "Pausado (no se muestra)"}
                  </p>
                </div>
                {!pet.adopted_at && (
                  <div className="flex gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/aliado/adopcion/${pet.id}/editar`}>Editar</Link>
                    </Button>
                    <ConfirmActionButton
                      action={setAdoptablePetAvailable.bind(null, pet.id, !pet.available)}
                      variant="outline"
                    >
                      {pet.available ? "Pausar" : "Volver a publicar"}
                    </ConfirmActionButton>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
