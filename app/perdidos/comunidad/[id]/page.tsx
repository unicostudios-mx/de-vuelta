import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { MessageCircle, Phone } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { LocationPicker } from "@/components/location-picker";
import { SPECIES_LABELS, formatRelative, sexLabel, sizeLabel } from "@/lib/labels";

const dateFmt = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

const mxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

function titleFor(r: { kind: string | null; pet_name: string | null; species: string | null }) {
  const especie = (SPECIES_LABELS[r.species ?? ""] ?? "Animal").toLowerCase();
  if (r.kind === "found") return `Encontraron un ${especie}`;
  return r.pet_name ? `Se busca a ${r.pet_name}` : `Se busca ${especie}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("community_reports_public")
    .select("kind, pet_name, species, colonia")
    .eq("id", id)
    .maybeSingle();
  if (!r) return { title: "Reporte no disponible — De Vuelta" };
  const title = `${titleFor(r)} — De Vuelta`;
  const description = `${r.colonia ? `${r.colonia}. ` : ""}Reporte compartido por vecinos.`;
  return { title, description, openGraph: { title, description, locale: "es_MX" } };
}

/** Solo dígitos, con 52 por delante si viene a 10 dígitos (México). */
function waNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10 ? `52${digits}` : digits;
}

export default async function ReporteComunidadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: r }, { data: { user } }] = await Promise.all([
    supabase.from("community_reports_public").select("*").eq("id", id).maybeSingle(),
    supabase.auth.getUser(),
  ]);
  if (!r) notFound();

  // El contacto solo se pide con sesión: la función lo niega a anon.
  const contact = user
    ? (await supabase.rpc("community_report_contact", { rid: id })).data?.[0] ?? null
    : null;

  const found = r.kind === "found";
  const señas = [
    SPECIES_LABELS[r.species ?? ""] ?? r.species,
    sexLabel(r.sex),
    sizeLabel(r.size),
    r.breed,
    r.color,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <main className="mx-auto max-w-lg px-4 py-8 md:px-6 md:py-10">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-foreground">{titleFor(r)}</h1>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold text-white ${
            found ? "bg-success" : "bg-destructive"
          }`}
        >
          {found ? "Encontrado" : "Perdido"}
        </span>
      </div>
      <p className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground">
        <MessageCircle className="size-3.5" aria-hidden="true" />
        Compartido en un grupo vecinal de WhatsApp y verificado por De Vuelta.
      </p>

      {r.photo_urls?.[0] && (
        <Image
          src={r.photo_urls[0]}
          alt={r.pet_name ?? "Foto del animal"}
          width={640}
          height={360}
          className="mb-6 aspect-video w-full rounded-md object-cover"
        />
      )}

      <dl className="mb-6 space-y-3 text-sm">
        {señas && (
          <div>
            <dt className="font-medium text-foreground">Señas</dt>
            <dd className="text-muted-foreground">{señas}</dd>
          </div>
        )}
        {r.description && (
          <div>
            <dt className="font-medium text-foreground">Detalles</dt>
            <dd className="text-muted-foreground">{r.description}</dd>
          </div>
        )}
        {(r.colonia || r.seen_at) && (
          <div>
            <dt className="font-medium text-foreground">
              {found ? "Dónde y cuándo lo encontraron" : "Dónde y cuándo se perdió"}
            </dt>
            <dd className="text-muted-foreground">
              {[
                r.colonia,
                r.seen_at && `${formatRelative(r.seen_at)} (${dateFmt.format(new Date(r.seen_at))})`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </dd>
          </div>
        )}
        {r.reward_amount != null && (
          <div>
            <dt className="font-medium text-foreground">Recompensa</dt>
            <dd className="text-muted-foreground">{mxn.format(r.reward_amount)}</dd>
          </div>
        )}
      </dl>

      {r.approx_lat != null && r.approx_lng != null && (
        <div className="mb-2">
          <LocationPicker readOnly initial={{ lat: r.approx_lat, lng: r.approx_lng }} />
        </div>
      )}
      <p className="mb-6 text-xs text-muted-foreground">Ubicación aproximada (~300 m).</p>

      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="mb-1 text-base font-semibold text-foreground">
          {found ? "¿Es tuyo o sabes de quién es?" : "¿Lo viste?"}
        </h2>
        {contact?.contact_phone ? (
          <>
            <p className="mb-3 text-sm text-muted-foreground">
              Contacta directo a {contact.contact_name ?? "quien lo publicó"}.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild className="flex-1">
                <a
                  href={`https://wa.me/${waNumber(contact.contact_phone)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle className="size-4" aria-hidden="true" />
                  WhatsApp
                </a>
              </Button>
              <Button asChild variant="outline" className="flex-1">
                <a href={`tel:${contact.contact_phone.replace(/[^\d+]/g, "")}`}>
                  <Phone className="size-4" aria-hidden="true" />
                  {contact.contact_phone}
                </a>
              </Button>
            </div>
          </>
        ) : user ? (
          <p className="text-sm text-muted-foreground">
            Este reporte no trae un contacto. Revisa el grupo de tu colonia.
          </p>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted-foreground">
              Para proteger a quien lo publicó, el teléfono solo se muestra a vecinos con
              cuenta.
            </p>
            <Button asChild className="w-full">
              <Link href={`/login?next=${encodeURIComponent(`/perdidos/comunidad/${id}`)}`}>
                Inicia sesión para ver el contacto
              </Link>
            </Button>
          </>
        )}
      </section>
    </main>
  );
}
