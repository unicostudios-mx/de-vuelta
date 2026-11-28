import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { NearFilter } from "@/components/near-filter";
import { parseNear, nearRpcArgs, type NearParams } from "@/lib/geo/near";
import {
  SPECIES_LABELS,
  SEX_LABELS,
  SIZE_LABELS,
  formatAge,
  formatDistance,
} from "@/lib/labels";

export const metadata = { title: "En adopción — De Vuelta" };

export default async function AdopcionPage({
  searchParams,
}: {
  searchParams: Promise<NearParams>;
}) {
  const params = await searchParams;
  const filter = parseNear(params);

  const supabase = await createClient();
  const { data } = await supabase.rpc("adoptable_pets_nearby", nearRpcArgs(filter));
  const pets = data ?? [];

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 md:px-6 md:py-10">
      <h1 className="mb-2 text-2xl font-bold text-foreground">
        En adopción cerca de ti
      </h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Solo publican refugios y rescatistas verificados de Benito Juárez. No
        es un mercado: aquí nadie vende animales.
      </p>

      <NearFilter filter={filter} />

      {pets.length === 0 ? (
        <p className="text-muted-foreground">
          {filter.active
            ? "No hay animales en adopción en ese radio. Prueba con uno más amplio."
            : "Todavía no hay animales publicados. Los refugios aliados los irán subiendo pronto."}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
          {pets.map((pet) => (
            <Link
              key={pet.id}
              href={`/adopcion/${pet.id}`}
              className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-md"
            >
              {/* Foto vertical y protagonista: es lo que hace que alguien
                  se detenga. La rejilla de 2 columnas en el teléfono deja
                  ver varias de un vistazo, como un catálogo. */}
              <div className="relative aspect-[4/5] w-full bg-community-soft">
                {pet.photo_urls?.[0] ? (
                  <Image
                    src={pet.photo_urls[0]}
                    alt={pet.name}
                    fill
                    sizes="(max-width: 768px) 50vw, 300px"
                    className="object-cover transition-transform group-hover:scale-[1.02]"
                  />
                ) : (
                  <span className="flex h-full items-center justify-center text-sm text-community">
                    Sin foto
                  </span>
                )}
                {pet.distance_m != null && (
                  <span className="absolute top-2 left-2 rounded-full bg-background/90 px-2 py-0.5 text-xs font-medium text-foreground">
                    {formatDistance(pet.distance_m)}
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-0.5 p-3">
                <span className="font-display text-lg leading-tight font-bold text-foreground">
                  {pet.name}
                </span>
                <span className="text-xs text-muted-foreground sm:text-sm">
                  {[
                    SPECIES_LABELS[pet.species] ?? pet.species,
                    pet.sex !== "unknown" ? SEX_LABELS[pet.sex] : null,
                    pet.size ? SIZE_LABELS[pet.size] : null,
                    formatAge(pet.age_months),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                <span className="mt-auto pt-1 text-xs font-medium text-community">
                  Con {pet.partner_name}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
