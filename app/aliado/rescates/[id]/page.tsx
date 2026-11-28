import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPartner } from "@/lib/partner";
import { LocationPicker } from "@/components/location-picker";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { RescueStatusBadge } from "@/components/rescue-status-badge";
import { setRescueCaseStatus } from "@/app/aliado/actions";
import { RESCUE_CONDITION_LABELS, SPECIES_LABELS } from "@/lib/labels";

const dateFmt = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

export default async function AliadoRescatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/aliado/rescates/${id}`)}`);

  const partner = await getCurrentPartner(supabase, user.id);
  if (!partner) redirect("/aliado");

  const { data: c } = await supabase
    .from("rescue_cases")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();

  const mine = c.taken_by_partner_id === partner.id;
  const takenByOther = c.status === "in_progress" && !mine;

  return (
    <main className="mx-auto max-w-lg px-4 py-8 md:px-6 md:py-10">
      <Link href="/aliado" className="mb-4 inline-block text-sm text-primary underline">
        ← Volver al panel
      </Link>

      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-foreground">
          {SPECIES_LABELS[c.species] ?? c.species} ·{" "}
          {RESCUE_CONDITION_LABELS[c.condition] ?? c.condition}
        </h1>
        <RescueStatusBadge status={c.status} />
      </div>

      {c.photo_urls[0] && (
        <a href={c.photo_urls[0]} target="_blank" rel="noopener noreferrer">
          <Image
            src={c.photo_urls[0]}
            alt="Foto del animal reportado"
            width={640}
            height={360}
            className="mb-6 aspect-video w-full rounded-md object-cover"
          />
        </a>
      )}

      <dl className="mb-6 space-y-3 text-sm">
        <div>
          <dt className="font-medium text-foreground">Lo que reportó el vecino</dt>
          <dd className="whitespace-pre-line text-muted-foreground">{c.description}</dd>
        </div>
        <div>
          <dt className="font-medium text-foreground">Reportado</dt>
          <dd className="text-muted-foreground">
            {dateFmt.format(new Date(c.created_at))}
          </dd>
        </div>
      </dl>

      <div className="mb-2">
        <LocationPicker readOnly initial={{ lat: c.lat, lng: c.lng }} />
      </div>
      <p className="mb-6 text-sm">
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline"
        >
          Abrir ubicación exacta en Google Maps
        </a>
        <span className="block text-xs text-muted-foreground">
          Solo los aliados ven este punto. No lo compartas fuera de tu equipo.
        </span>
      </p>

      {takenByOther && (
        <p className="rounded-md bg-accent px-4 py-3 text-sm text-accent-foreground">
          Otro aliado ya está atendiendo este caso.
        </p>
      )}

      {c.status === "open" && (
        <div className="flex flex-wrap gap-2">
          <ConfirmActionButton
            action={setRescueCaseStatus.bind(null, c.id, "in_progress")}
            size="default"
          >
            Lo atiendo yo
          </ConfirmActionButton>
          <ConfirmActionButton
            action={setRescueCaseStatus.bind(null, c.id, "closed")}
            confirmText="¿Cerrar el caso porque no se localizó al animal? Se le avisará a quien lo reportó."
            variant="outline"
            size="default"
          >
            No se localizó
          </ConfirmActionButton>
        </div>
      )}

      {c.status === "in_progress" && mine && (
        <div className="flex flex-wrap gap-2">
          <ConfirmActionButton
            action={setRescueCaseStatus.bind(null, c.id, "resolved")}
            confirmText="¿Marcar el caso como atendido? Se le avisará a quien lo reportó."
            size="default"
            className="bg-success text-white hover:bg-success/90"
          >
            Animal atendido
          </ConfirmActionButton>
          <ConfirmActionButton
            action={setRescueCaseStatus.bind(null, c.id, "closed")}
            confirmText="¿Cerrar el caso porque no se localizó al animal?"
            variant="outline"
            size="default"
          >
            No se localizó
          </ConfirmActionButton>
        </div>
      )}
    </main>
  );
}
