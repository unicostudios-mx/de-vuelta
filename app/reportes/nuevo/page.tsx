import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ReportForm } from "@/components/report-form";
import { Button } from "@/components/ui/button";

export default async function NuevoReportePage({
  searchParams,
}: {
  searchParams: Promise<{ pet?: string }>;
}) {
  const { pet } = await searchParams;
  const supabase = await createClient();
  const { data: pets } = await supabase
    .from("pets")
    .select("id, name")
    .order("created_at", { ascending: false });

  return (
    <main className="mx-auto max-w-lg px-4 py-8 md:px-6 md:py-10">
      <h1 className="mb-2 text-2xl font-bold text-foreground">Reportar pérdida</h1>
      <p className="mb-8 text-sm text-muted-foreground">
        Entre más precisa la información, más fácil es que un vecino la reconozca.
      </p>

      {!pets || pets.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="mb-4 text-sm text-foreground">
            Primero registra a tu mascota con una foto y sus señas. Toma un
            par de minutos y al terminar te traemos aquí para publicar el
            reporte.
          </p>
          <Button asChild variant="destructive" className="w-full">
            <Link href="/mascotas/nueva?para=reporte">Registrar a mi mascota</Link>
          </Button>
        </div>
      ) : (
        <ReportForm pets={pets} defaultPetId={pet} />
      )}
    </main>
  );
}
