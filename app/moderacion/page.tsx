import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { MessageCircle, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { isModerator } from "@/lib/moderator";
import { SPECIES_LABELS, formatRelative } from "@/lib/labels";

export const metadata = { title: "Moderación — De Vuelta" };

const KIND = { lost: "Perdido", found: "Encontrado" } as Record<string, string>;

export default async function ModeracionPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/moderacion");
  if (!(await isModerator(supabase, user.id))) redirect("/cuenta");

  const { data: reports } = await supabase
    .from("community_reports")
    .select("id, status, kind, species, pet_name, colonia, photo_urls, ai_notes, created_at")
    .in("status", ["draft", "published", "expired"])
    .order("created_at", { ascending: false })
    .limit(100);

  const drafts = (reports ?? []).filter((r) => r.status === "draft");
  const published = (reports ?? []).filter((r) => r.status === "published");
  const expired = (reports ?? []).filter((r) => r.status === "expired");

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 md:px-6 md:py-10">
      <h1 className="mb-2 text-2xl font-bold text-foreground">Moderación</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        Lo que reenvías por WhatsApp se publica solo cuando está completo. Aquí corriges o quitas
        lo publicado, y completas lo que quedó pendiente o subiste desde una captura.
      </p>
      <Button asChild className="mb-6">
        <Link href="/moderacion/nuevo">
          <Plus aria-hidden />
          Nuevo reporte desde captura
        </Link>
      </Button>

      <Section title={`Por revisar (${drafts.length})`} empty="No hay borradores pendientes.">
        {drafts.map((r) => (
          <Row key={r.id} r={r} />
        ))}
      </Section>

      <Section title={`Publicados (${published.length})`} empty="Nada publicado todavía.">
        {published.map((r) => (
          <Row key={r.id} r={r} />
        ))}
      </Section>

      {expired.length > 0 && (
        <Section title={`Vencidos (${expired.length})`} empty="">
          {expired.map((r) => (
            <Row key={r.id} r={r} />
          ))}
        </Section>
      )}
    </main>
  );
}

function Section({
  title,
  empty,
  children,
}: {
  title: string;
  empty: string;
  children: React.ReactNode[];
}) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-lg font-semibold text-foreground">{title}</h2>
      {children.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {children}
        </ul>
      )}
    </section>
  );
}

function Row({
  r,
}: {
  r: {
    id: string;
    kind: string;
    species: string;
    pet_name: string | null;
    colonia: string | null;
    photo_urls: string[];
    ai_notes: string | null;
    created_at: string;
  };
}) {
  return (
    <li>
      <Link href={`/moderacion/${r.id}`} className="flex min-h-16 items-center gap-4 px-4 py-3 hover:bg-accent">
        <span className="relative size-14 shrink-0 overflow-hidden rounded-md bg-muted">
          {r.photo_urls[0] ? (
            <Image src={r.photo_urls[0]} alt="" fill className="object-cover" />
          ) : (
            <MessageCircle className="m-auto mt-4 size-6 text-muted-foreground" aria-hidden="true" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-foreground">
            {r.pet_name ?? SPECIES_LABELS[r.species] ?? "Animal"} · {KIND[r.kind]}
          </span>
          <span className="block text-sm text-muted-foreground">
            {r.colonia ?? "Sin colonia"} · llegó {formatRelative(r.created_at)}
          </span>
          {r.ai_notes && (
            <span className="block truncate text-xs text-destructive">{r.ai_notes}</span>
          )}
        </span>
      </Link>
    </li>
  );
}
