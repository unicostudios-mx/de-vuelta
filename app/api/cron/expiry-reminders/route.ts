import { createAdminClient } from "@/lib/supabase/server";
import { notifyReportExpiring } from "@/lib/notifications";
import { reminderWindow } from "@/lib/report-expiry";

// Job diario de Vercel (vercel.json, 17:00 UTC = 11:00 en CDMX): avisa al
// dueño unos días antes de que venza su reporte.
//
// Sin secreto a propósito: no recibe ni devuelve datos, y llamarlo de más no
// repite avisos. Cada reporte entra en la ventana un solo día y OneSignal
// descarta los envíos con la misma llave (ver notifyReportExpiring).
export const dynamic = "force-dynamic";

export async function GET() {
  const { from, to } = reminderWindow();
  const { data: reports, error } = await createAdminClient()
    .from("lost_reports")
    .select("id, reporter_id, expires_at, pets(name)")
    .eq("status", "active")
    .gte("expires_at", from)
    .lt("expires_at", to);

  if (error) {
    console.error("[cron] expiry-reminders", error);
    return new Response("Error", { status: 500 });
  }

  await Promise.all(
    reports.map((r) =>
      r.reporter_id
        ? notifyReportExpiring({
            ownerId: r.reporter_id,
            reportId: r.id,
            expiresAt: r.expires_at,
            petName: r.pets?.name ?? "tu mascota",
          })
        : null
    )
  );
  console.log("[cron] expiry-reminders", reports.length);
  return new Response("OK");
}
