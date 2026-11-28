import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ReportForm } from "@/components/report-form";
import { ExpressReportForm } from "@/components/express-report-form";

export default async function NuevoReportePage({
  searchParams,
}: {
  searchParams: Promise<{ pet?: string; express?: string }>;
}) {
  const { pet, express } = await searchParams;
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

      {!pets || pets.length === 0 || express === "1" ? (
        // Sin mascota registrada: todo en una pantalla, sin desvíos. En el
        // peor momento no se le puede pedir a nadie "primero ve a otra
        // sección y luego regresa".
        <ExpressReportForm />
      ) : (
        <>
          <ReportForm pets={pets} defaultPetId={pet} />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            ¿No está en la lista?{" "}
            <Link href="/reportes/nuevo?express=1" className="text-primary underline">
              Repórtala sin registrarla antes
            </Link>
          </p>
        </>
      )}
    </main>
  );
}
