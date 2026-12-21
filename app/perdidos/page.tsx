import { createClient } from "@/lib/supabase/server";
import { ReportsMap, type ReportPin } from "@/components/reports-map";
import { LostCard, type LostCardProps } from "@/components/lost-card";
import { formatRelative, SPECIES_LABELS, sexLabel, sizeLabel } from "@/lib/labels";
import { formatPlace, placeForPoint } from "@/lib/geo/reverse-geocode";

function describe(...parts: (string | null | undefined)[]): string {
  return parts.filter(Boolean).join(" · ");
}

export default async function PerdidosPage() {
  const supabase = await createClient();
  const [{ data: reports }, { data: community }] = await Promise.all([
    supabase
      .from("active_reports_public")
      .select("*")
      .order("last_seen_at", { ascending: false }),
    // Reportes que llegaron reenviados por WhatsApp y un moderador publicó.
    supabase
      .from("community_reports_public")
      .select("*")
      .order("published_at", { ascending: false })
      .limit(100),
  ]);

  const rows = (reports ?? []).filter(
    (r) => r.id && r.approx_lat != null && r.approx_lng != null
  );
  const communityRows = (community ?? []).filter(
    (r) => r.id && r.approx_lat != null && r.approx_lng != null
  );

  const pins: ReportPin[] = [
    ...rows.map((r) => ({
      id: r.id!,
      lat: r.approx_lat!,
      lng: r.approx_lng!,
      label: r.pet_name ?? "Mascota",
      sublabel: r.last_seen_at
        ? `Vista ${formatRelative(r.last_seen_at)}`
        : undefined,
    })),
    ...communityRows.map((r) => ({
      id: r.id!,
      lat: r.approx_lat!,
      lng: r.approx_lng!,
      label:
        r.pet_name ??
        `${SPECIES_LABELS[r.species ?? ""] ?? "Animal"} ${r.kind === "found" ? "encontrado" : "perdido"}`,
      sublabel: r.colonia ?? undefined,
      href: `/perdidos/comunidad/${r.id}`,
      found: r.kind === "found",
    })),
  ];

  // Colonia y alcaldía/municipio desde el punto APROXIMADO (el mismo del
  // mapa público). Los reportes de WhatsApp traen su colonia escrita y
  // esa gana; de Mapbox solo se toma la alcaldía/municipio.
  const [places, communityPlaces] = await Promise.all([
    Promise.all(rows.map((r) => placeForPoint(r.approx_lat, r.approx_lng))),
    Promise.all(
      communityRows.map((r) => placeForPoint(r.approx_lat, r.approx_lng))
    ),
  ]);

  type Item = LostCardProps & { key: string; sortAt: string };
  const cards: Item[] = [
    ...rows.map((r, i) => ({
      key: `app-${r.id}`,
      sortAt: r.last_seen_at ?? r.created_at ?? "",
      href: `/perdidos/${r.id}`,
      name: r.pet_name ?? "Mascota",
      kind: "lost" as const,
      photo: r.photo_urls?.[0],
      description: describe(
        SPECIES_LABELS[r.species ?? ""] ?? r.species,
        sexLabel(r.sex),
        sizeLabel(r.size),
        r.breed,
        r.color
      ),
      when: r.last_seen_at,
      place: formatPlace(places[i]),
      reward: r.reward_amount,
      marks: r.notes,
    })),
    ...communityRows.map((r, i) => ({
      key: `wa-${r.id}`,
      sortAt: r.seen_at ?? r.published_at ?? r.created_at ?? "",
      href: `/perdidos/comunidad/${r.id}`,
      name: r.pet_name ?? SPECIES_LABELS[r.species ?? ""] ?? "Animal",
      kind: r.kind === "found" ? ("found" as const) : ("lost" as const),
      photo: r.photo_urls?.[0],
      // Sin nombre, la especie ya es el título: no repetirla abajo.
      description: describe(
        r.pet_name ? SPECIES_LABELS[r.species ?? ""] ?? r.species : null,
        sexLabel(r.sex),
        sizeLabel(r.size),
        r.breed,
        r.color
      ),
      when: r.seen_at,
      place: formatPlace(communityPlaces[i], r.colonia),
      reward: r.reward_amount,
      marks: r.description,
      source: "Vía grupo vecinal de WhatsApp",
    })),
  ].sort((a, b) => b.sortAt.localeCompare(a.sortAt));

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 md:px-6 md:py-10">
      <h1 className="mb-2 text-2xl font-bold text-foreground">
        Mascotas perdidas
      </h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Las ubicaciones son aproximadas por privacidad. Si reconoces a alguna,
        entra al reporte y avisa — las primeras horas son las que más cuentan.
      </p>

      {rows.length === 0 && communityRows.length === 0 ? (
        <p className="text-muted-foreground">
          No hay reportes activos ahora mismo. Buena señal para el barrio. 🐾
        </p>
      ) : (
        <>
          <div className="mb-8">
            <ReportsMap pins={pins} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {cards.map(({ key, ...card }) => (
              <LostCard key={key} {...card} />
            ))}
          </div>
        </>
      )}
    </main>
  );
}
