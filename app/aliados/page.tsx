import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NearFilter } from "@/components/near-filter";
import { PlacesMap, type PlacePin } from "@/components/places-map";
import { initialMapView } from "@/lib/geo/map-view";
import { parseNear, nearRpcArgs, type NearParams } from "@/lib/geo/near";
import { PARTNER_TYPE_LABELS, formatDistance } from "@/lib/labels";

export const metadata = { title: "Aliados — De Vuelta" };

const TYPE_FILTERS = [
  { value: undefined, label: "Todos" },
  { value: "vet", label: "Veterinarias" },
  { value: "shelter", label: "Refugios" },
  { value: "rescue", label: "Rescatistas" },
] as const;

export default async function AliadosPage({
  searchParams,
}: {
  searchParams: Promise<NearParams & { tipo?: string }>;
}) {
  const params = await searchParams;
  const filter = parseNear(params);
  const tipo = params.tipo && params.tipo in PARTNER_TYPE_LABELS ? params.tipo : undefined;

  const supabase = await createClient();
  const { data } = await supabase.rpc("partners_nearby", nearRpcArgs(filter));
  const partners = (data ?? []).filter((p) => !tipo || p.type === tipo);

  const pins: PlacePin[] = partners.map((p) => ({
    id: p.id,
    lat: p.lat,
    lng: p.lng,
    label: p.name,
    sublabel: `${PARTNER_TYPE_LABELS[p.type] ?? p.type}${p.location_is_approx ? " · zona aproximada" : ""}`,
  }));

  const hrefFor = (value: string | undefined) => {
    const qs = new URLSearchParams();
    if (value) qs.set("tipo", value);
    if (filter.active) {
      qs.set("lat", String(filter.lat));
      qs.set("lng", String(filter.lng));
      qs.set("km", String(filter.km));
    }
    const s = qs.toString();
    return s ? `/aliados?${s}` : "/aliados";
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 md:px-6 md:py-10">
      <h1 className="mb-2 text-2xl font-bold text-foreground">
        Veterinarias y refugios aliados
      </h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Veterinarias, refugios y rescatistas verificados por De Vuelta. Si
        encuentras un animal herido,{" "}
        <Link href="/rescates/nuevo" className="text-primary underline">
          repórtalo aquí
        </Link>{" "}
        y les avisamos a los más cercanos.
      </p>

      <NearFilter filter={filter} extraParams={{ tipo }} />

      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Tipo de aliado">
        {TYPE_FILTERS.map((t) => (
          <Link
            key={t.label}
            href={hrefFor(t.value)}
            aria-current={tipo === t.value ? "page" : undefined}
            className={
              tipo === t.value
                ? "rounded-full bg-community px-4 py-2 text-sm font-medium text-white"
                : "rounded-full border border-border bg-card px-4 py-2 text-sm text-foreground hover:border-community"
            }
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {partners.length === 0 ? (
        <p className="text-muted-foreground">
          {filter.active || tipo
            ? "No hay aliados con ese filtro. Prueba con un radio más amplio."
            : "Todavía no hay aliados publicados. Estamos sumando a las primeras veterinarias y refugios, empezando por Benito Juárez, CDMX."}
        </p>
      ) : (
        <>
          <div className="mb-8">
            <PlacesMap
              // El mapa se monta una vez; la key lo rehace al cambiar el filtro.
              key={JSON.stringify([params.lat, params.lng, params.km, tipo])}
              pins={pins}
              view={initialMapView(
                pins,
                filter.active ? { lat: filter.lat, lng: filter.lng } : undefined
              )}
              origin={filter.active ? { lat: filter.lat, lng: filter.lng } : undefined}
              ariaLabel="Mapa de aliados"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {partners.map((p) => (
              <Card key={p.id} className="h-full">
                <CardHeader>
                  <CardTitle className="flex items-start justify-between gap-3">
                    <span className="flex items-center gap-3">
                      {/* Monograma mientras los aliados no tengan logo: da a
                          cada tarjeta una seña propia sin pedir datos nuevos. */}
                      <span
                        aria-hidden="true"
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-community-soft font-display text-base font-extrabold text-community"
                      >
                        {p.name.trim().charAt(0).toUpperCase()}
                      </span>
                      {p.name}
                    </span>
                    <span className="shrink-0 rounded-full bg-community-soft px-2.5 py-0.5 text-xs font-semibold text-community">
                      {PARTNER_TYPE_LABELS[p.type] ?? p.type}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-muted-foreground">
                  {p.description && <p className="text-foreground">{p.description}</p>}
                  {p.address ? (
                    <p>{p.address}</p>
                  ) : (
                    <p>Rescatista independiente · zona aproximada</p>
                  )}
                  {p.hours && <p>Horario: {p.hours}</p>}
                  {p.distance_m != null && (
                    <p className="font-medium text-foreground">
                      {formatDistance(p.distance_m)} de tu punto
                    </p>
                  )}
                  <p className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
                    {p.phone && (
                      <a href={`tel:${p.phone}`} className="text-primary underline">
                        Llamar: {p.phone}
                      </a>
                    )}
                    {p.website && /^https?:\/\//.test(p.website) && (
                      <a
                        href={p.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline"
                      >
                        Sitio web
                      </a>
                    )}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
