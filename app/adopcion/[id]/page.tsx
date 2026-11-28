import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Heart } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import {
  SPECIES_LABELS,
  SEX_LABELS,
  SIZE_LABELS,
  PARTNER_TYPE_LABELS,
  REQUEST_STATUS_LABELS,
  formatAge,
} from "@/lib/labels";

export default async function AdopcionDetallePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ solicitud?: string }>;
}) {
  const { id } = await params;
  const { solicitud } = await searchParams;
  const supabase = await createClient();

  const [{ data: pet }, { data: { user } }] = await Promise.all([
    supabase.from("adoptable_pets_public").select("*").eq("id", id).maybeSingle(),
    supabase.auth.getUser(),
  ]);

  // Solo animales disponibles de aliados activos viven en la view.
  if (!pet) notFound();

  // RLS: cada quien solo ve su propia solicitud.
  const { data: myRequest } = user
    ? await supabase
        .from("adoption_requests")
        .select("status")
        .eq("adoptable_pet_id", id)
        .eq("requester_id", user.id)
        .maybeSingle()
    : { data: null };

  const interestHref = `/adopcion/${id}/me-interesa`;
  const facts = [
    SPECIES_LABELS[pet.species ?? ""] ?? pet.species,
    pet.breed,
    pet.sex && pet.sex !== "unknown" ? SEX_LABELS[pet.sex] : null,
    pet.size ? SIZE_LABELS[pet.size] : null,
    formatAge(pet.age_months),
    pet.sterilized ? "Esterilizado" : null,
    pet.vaccinated ? "Vacunado" : null,
  ].filter(Boolean);

  return (
    <main className="mx-auto max-w-lg px-4 py-8 md:px-6 md:py-10">
      {solicitud === "ok" && (
        <p className="mb-6 rounded-md bg-community-soft px-4 py-3 text-sm text-community">
          Solicitud enviada. {pet.partner_name} la revisará y te contactará al
          teléfono que dejaste. 🐾
        </p>
      )}

      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-foreground">{pet.name}</h1>
        <span className="shrink-0 rounded-full bg-community px-2.5 py-0.5 text-xs font-semibold text-white">
          En adopción
        </span>
      </div>

      {pet.photo_urls && pet.photo_urls.length > 0 && (
        <div className="mb-6 space-y-2">
          <a href={pet.photo_urls[0]} target="_blank" rel="noopener noreferrer">
            {/* Vertical: en adopción la foto es lo que enamora, y casi
                todas se toman con el teléfono en vertical. */}
            <Image
              src={pet.photo_urls[0]}
              alt={pet.name ?? ""}
              width={640}
              height={800}
              sizes="(max-width: 512px) 100vw, 512px"
              className="aspect-[4/5] w-full rounded-xl object-cover"
              priority
            />
          </a>
          {pet.photo_urls.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {pet.photo_urls.slice(1).map((url) => (
                <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                  <Image
                    src={url}
                    alt=""
                    width={80}
                    height={80}
                    className="size-20 rounded-md object-cover"
                  />
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      <dl className="mb-8 space-y-4 text-sm">
        <div>
          <dt className="font-medium text-foreground">Datos</dt>
          <dd className="text-muted-foreground">{facts.join(" · ")}</dd>
        </div>
        {pet.description && (
          <div>
            <dt className="font-medium text-foreground">Su historia</dt>
            <dd className="whitespace-pre-line text-muted-foreground">
              {pet.description}
            </dd>
          </div>
        )}
        {pet.requirements && (
          <div>
            <dt className="font-medium text-foreground">Requisitos para adoptar</dt>
            <dd className="whitespace-pre-line text-muted-foreground">
              {pet.requirements}
            </dd>
          </div>
        )}
        <div>
          <dt className="font-medium text-foreground">Responsable</dt>
          <dd className="text-muted-foreground">
            {pet.partner_name} ·{" "}
            {PARTNER_TYPE_LABELS[pet.partner_type ?? ""] ?? pet.partner_type}{" "}
            verificado ·{" "}
            <Link href="/aliados" className="text-primary underline">
              ver aliados
            </Link>
          </dd>
        </div>
      </dl>

      {myRequest ? (
        <div className="rounded-md border border-border bg-card px-4 py-3 text-sm">
          <p className="font-medium text-foreground">
            Ya enviaste tu solicitud · {REQUEST_STATUS_LABELS[myRequest.status]}
          </p>
          <Link href="/solicitudes" className="text-primary underline">
            Ver mis solicitudes
          </Link>
        </div>
      ) : (
        <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom)+0.75rem)] rounded-xl bg-background/95 pt-2 backdrop-blur md:static md:bg-transparent md:pt-0">
          <Button asChild size="lg" className="w-full shadow-lg md:shadow-none">
            <Link
              href={user ? interestHref : `/login?next=${encodeURIComponent(interestHref)}`}
            >
              <Heart aria-hidden="true" />
              Me interesa adoptar a {pet.name}
            </Link>
          </Button>
          <p className="mt-2 pb-1 text-center text-xs text-muted-foreground">
            Tu mensaje y tu teléfono solo los ve {pet.partner_name}.
          </p>
        </div>
      )}
    </main>
  );
}
