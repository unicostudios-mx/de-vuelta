import { sexLabel, sizeLabel } from "@/lib/labels";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { LocationPicker } from "@/components/location-picker";
import { formatRelative } from "@/lib/labels";
import { placeSuffix } from "@/lib/geo/coverage";
import { ShareReport } from "@/components/share-report";
import { SITE_URL } from "@/lib/site";

const dateFmt = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

const mxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

const SPECIES_LABELS: Record<string, string> = {
  dog: "Perro",
  cat: "Gato",
  rabbit: "Conejo",
  bird: "Ave",
  reptile: "Reptil",
  rodent: "Roedor",
  other: "Otro",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data: report } = await supabase
    .from("active_reports_public")
    .select("pet_name, species, breed, color, approx_lat, approx_lng")
    .eq("id", id)
    .maybeSingle();
  if (!report) return { title: "Reporte no disponible — De Vuelta" };
  const place = placeSuffix(report.approx_lat, report.approx_lng);

  const title = `Se busca a ${report.pet_name} — De Vuelta`;
  const description = [
    SPECIES_LABELS[report.species ?? ""] ?? report.species,
    report.breed,
    report.color,
  ]
    .filter(Boolean)
    .concat(`${place ? `Perdida${place}. ` : ""}Si la viste, avisa al dueño desde aquí.`)
    .join(" · ");
  return {
    title,
    description,
    openGraph: { title, description, type: "article", locale: "es_MX" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function PerdidoDetallePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aviso?: string }>;
}) {
  const { id } = await params;
  const { aviso } = await searchParams;
  const supabase = await createClient();

  const [{ data: report }, { data: { user } }] = await Promise.all([
    supabase.from("active_reports_public").select("*").eq("id", id).single(),
    supabase.auth.getUser(),
  ]);

  // Solo reportes activos viven en la view — resueltos/inexistentes → 404.
  if (!report) notFound();

  const sightingHref = `/perdidos/${id}/avistamiento`;

  return (
    <main className="mx-auto max-w-lg px-4 py-8 md:px-6 md:py-10">
      {aviso === "ok" && (
        <p className="mb-6 rounded-md bg-accent px-4 py-3 text-sm text-accent-foreground">
          Aviso enviado. El dueño ya puede ver tu reporte. Gracias por ayudar. 🐾
        </p>
      )}

      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-foreground">{report.pet_name}</h1>
        <span className="rounded-full bg-destructive px-2.5 py-0.5 text-xs font-semibold text-white">
          Perdido
        </span>
      </div>

      {report.photo_urls?.[0] && (
        <Image
          src={report.photo_urls[0]}
          alt={report.pet_name ?? ""}
          width={640}
          height={360}
          className="mb-6 aspect-video w-full rounded-md object-cover"
        />
      )}

      <dl className="mb-6 space-y-3 text-sm">
        <div>
          <dt className="font-medium text-foreground">Señas</dt>
          <dd className="text-muted-foreground">
            {[
              SPECIES_LABELS[report.species ?? ""] ?? report.species,
              sexLabel(report.sex),
              sizeLabel(report.size),
              report.breed,
              report.color,
            ]
              .filter(Boolean)
              .join(" · ")}
          </dd>
        </div>
        {report.last_seen_at && (
          <div>
            <dt className="font-medium text-foreground">Última vez vista</dt>
            <dd className="text-muted-foreground">
              <span className="font-medium text-foreground">
                {formatRelative(report.last_seen_at)}
              </span>{" "}
              · {dateFmt.format(new Date(report.last_seen_at))}
            </dd>
          </div>
        )}
        {report.notes && (
          <div>
            <dt className="font-medium text-foreground">Detalles del dueño</dt>
            <dd className="text-muted-foreground">{report.notes}</dd>
          </div>
        )}
        {report.reward_amount != null && (
          <div>
            <dt className="font-medium text-foreground">Recompensa</dt>
            <dd className="text-muted-foreground">{mxn.format(report.reward_amount)}</dd>
          </div>
        )}
      </dl>

      {report.approx_lat != null && report.approx_lng != null && (
        <div className="mb-2">
          <LocationPicker
            readOnly
            initial={{ lat: report.approx_lat, lng: report.approx_lng }}
          />
        </div>
      )}
      <p className="mb-6 text-xs text-muted-foreground">
        Ubicación aproximada (~300 m) por privacidad del dueño.
      </p>

      <section className="mb-6 rounded-xl border border-border bg-card p-4">
        <h2 className="mb-1 text-base font-semibold text-foreground">
          ¿No la has visto? Igual puedes ayudar
        </h2>
        <p className="mb-3 text-sm text-muted-foreground">
          Compártelo en el grupo de tu colonia o pega un cartel en tu calle.
        </p>
        <ShareReport
          url={`${SITE_URL}/perdidos/${id}`}
          petName={report.pet_name ?? "esta mascota"}
          posterHref={`/perdidos/${id}/cartel`}
        />
      </section>

      {/* En móvil el botón queda fijo sobre la barra de pestañas: quien
          reconoce a la mascota no debería tener que bajar hasta el final. */}
      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom)+0.75rem)] md:static">
        <Button asChild size="lg" className="w-full shadow-lg md:shadow-none">
          <Link href={user ? sightingHref : `/login?next=${encodeURIComponent(sightingHref)}`}>
            La vi — avisar al dueño
          </Link>
        </Button>
      </div>
    </main>
  );
}
