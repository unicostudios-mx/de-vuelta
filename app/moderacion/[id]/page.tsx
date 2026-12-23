import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isModerator } from "@/lib/moderator";
import { CommunityReportForm } from "@/components/community-report-form";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import {
  saveCommunityReport,
  rejectCommunityReport,
  renewCommunityReport,
  resolveCommunityReport,
  unpublishCommunityReport,
} from "@/app/moderacion/actions";
import { COMMUNITY_REPORT_DAYS } from "@/lib/report-expiry";

export const metadata = { title: "Revisar reporte — De Vuelta" };

const STATUS: Record<string, string> = {
  draft: "Borrador",
  published: "Publicado",
  rejected: "Descartado",
  resolved: "Reunido con su familia",
  expired: "Vencido",
};

export default async function RevisarReportePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/moderacion/${id}`);
  if (!(await isModerator(supabase, user.id))) redirect("/cuenta");

  const { data: report } = await supabase
    .from("community_reports")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!report) notFound();

  const editable = report.status === "draft" || report.status === "published";

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 md:px-6 md:py-10">
      <Link href="/moderacion" className="text-sm text-primary underline">
        ← Volver a moderación
      </Link>
      <div className="mt-4 mb-6 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-foreground">Revisar reporte</h1>
        <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
          {STATUS[report.status]}
        </span>
      </div>

      {report.ai_notes && (
        <p className="mb-6 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-foreground">
          <strong>Para verificar:</strong> {report.ai_notes}
        </p>
      )}

      {report.photo_urls.length > 0 && (
        <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {report.photo_urls.map((url) => (
            <a key={url} href={url} target="_blank" rel="noreferrer" className="relative aspect-square overflow-hidden rounded-md bg-muted">
              <Image src={url} alt="Foto reenviada" fill className="object-cover" />
            </a>
          ))}
        </div>
      )}

      {report.original_text && (
        <details className="mb-6 rounded-xl border border-border bg-card p-4" open={report.status === "draft"}>
          <summary className="cursor-pointer text-sm font-medium text-foreground">
            Mensaje original de WhatsApp (privado)
          </summary>
          <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">
            {report.original_text}
          </p>
        </details>
      )}

      {editable && (
        <CommunityReportForm report={report} action={saveCommunityReport.bind(null, id)} />
      )}

      <div className="mt-6 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row">
        {report.status === "draft" && (
          <ConfirmActionButton
            action={rejectCommunityReport.bind(null, id)}
            confirmText="¿Descartar este borrador? No se publicará."
            variant="outline"
            size="default"
          >
            Descartar
          </ConfirmActionButton>
        )}
        {report.status === "expired" && (
          <>
            <ConfirmActionButton action={renewCommunityReport.bind(null, id)} size="default">
              Renovar {COMMUNITY_REPORT_DAYS} días
            </ConfirmActionButton>
            <ConfirmActionButton
              action={resolveCommunityReport.bind(null, id)}
              confirmText="¿Ya volvió con su familia?"
              variant="outline"
              size="default"
            >
              Ya volvió a casa
            </ConfirmActionButton>
          </>
        )}
        {report.status === "published" && (
          <>
            <ConfirmActionButton
              action={resolveCommunityReport.bind(null, id)}
              confirmText="¿Ya volvió con su familia? Saldrá de la lista pública."
              size="default"
            >
              Ya volvió a casa
            </ConfirmActionButton>
            <ConfirmActionButton
              action={unpublishCommunityReport.bind(null, id)}
              confirmText="¿Regresarlo a borrador? Dejará de verse en público."
              variant="outline"
              size="default"
            >
              Despublicar
            </ConfirmActionButton>
            <Link href={`/perdidos/comunidad/${id}`} className="flex min-h-11 items-center text-sm text-primary underline">
              Ver página pública
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
