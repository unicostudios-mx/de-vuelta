import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SightingForm } from "@/components/sighting-form";
import { createSighting } from "@/app/perdidos/actions";

// La Server Action de esta ruta llama a Claude vision (timeout de 25s en
// lib/matching.ts). El default de Vercel es más corto, así que la función
// moriría antes de tiempo — y el vecino vería un error con su avistamiento
// ya guardado.
export const maxDuration = 60;

export default async function AvistamientoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: report } = await supabase
    .from("active_reports_public")
    .select("id, pet_name")
    .eq("id", id)
    .single();

  if (!report) notFound();

  return (
    <main className="mx-auto max-w-lg px-4 py-8 md:px-6 md:py-10">
      <h1 className="mb-2 text-2xl font-bold text-foreground">
        ¿Viste a {report.pet_name}?
      </h1>
      <p className="mb-8 text-sm text-muted-foreground">
        Tu aviso le llega directo al dueño con la ubicación exacta que marques
        — solo él la verá.
      </p>
      <SightingForm action={createSighting.bind(null, id)} />
    </main>
  );
}
