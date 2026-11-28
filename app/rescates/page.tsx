import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RescueStatusBadge } from "@/components/rescue-status-badge";
import { RESCUE_CONDITION_LABELS, SPECIES_LABELS } from "@/lib/labels";

export const metadata = { title: "Mis reportes de rescate — De Vuelta" };

const dateFmt = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

export default async function RescatesPage({
  searchParams,
}: {
  searchParams: Promise<{ reporte?: string }>;
}) {
  const { reporte } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/rescates");

  // Filtro explícito: una cuenta de aliado puede leer TODOS los casos por
  // RLS; aquí solo van los que reportó esta persona.
  const { data: cases } = await supabase
    .from("rescue_cases")
    .select("id, condition, species, description, photo_urls, status, created_at")
    .eq("reporter_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 md:px-6 md:py-10">
      {reporte === "ok" && (
        <p className="mb-6 rounded-md bg-accent px-4 py-3 text-sm text-accent-foreground">
          Reporte enviado. Ya les avisamos a los aliados; te notificaremos
          cuando alguno lo atienda. Gracias por no pasar de largo. 🐾
        </p>
      )}

      <div className="mb-8 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-foreground">Mis reportes de rescate</h1>
        <Button asChild>
          <Link href="/rescates/nuevo">Reportar animal</Link>
        </Button>
      </div>

      {!cases || cases.length === 0 ? (
        <p className="text-muted-foreground">
          No has reportado ningún caso. Si ves un animal herido o abandonado
          en Benito Juárez,{" "}
          <Link href="/rescates/nuevo" className="text-primary underline">
            repórtalo aquí
          </Link>{" "}
          y les avisamos a los refugios y veterinarias aliados.
        </p>
      ) : (
        <div className="space-y-4">
          {cases.map((c) => (
            <Card key={c.id}>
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
                <p className="text-foreground">{c.description}</p>
                <p>Reportado: {dateFmt.format(new Date(c.created_at))}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
