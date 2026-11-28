import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
        <div className="grid gap-4 sm:grid-cols-2">
          {pets.map((pet) => (
            <Link key={pet.id} href={`/adopcion/${pet.id}`}>
              <Card className="h-full overflow-hidden pt-0 transition-shadow hover:shadow-md">
                <div className="relative aspect-video w-full bg-muted">
                  {pet.photo_urls?.[0] ? (
                    <Image
                      src={pet.photo_urls[0]}
                      alt={pet.name}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <span className="flex h-full items-center justify-center text-sm text-muted-foreground">
                      Sin foto
                    </span>
                  )}
                </div>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between gap-3">
                    {pet.name}
                    <span className="shrink-0 rounded-full bg-community px-2.5 py-0.5 text-xs font-semibold text-white">
                      En adopción
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1 text-sm text-muted-foreground">
                  <p>
                    {[
                      SPECIES_LABELS[pet.species] ?? pet.species,
                      pet.breed,
                      pet.sex !== "unknown" ? SEX_LABELS[pet.sex] : null,
                      pet.size ? SIZE_LABELS[pet.size] : null,
                      formatAge(pet.age_months),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <p>
                    Con {pet.partner_name}
                    {pet.distance_m != null
                      ? ` · ${formatDistance(pet.distance_m)}`
                      : ""}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
