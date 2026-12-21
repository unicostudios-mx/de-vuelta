import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/print-button";
import { Logo } from "@/components/logo";
import { SPECIES_LABELS, formatRelative } from "@/lib/labels";
import { SITE_URL } from "@/lib/site";
import { placeSuffix } from "@/lib/geo/coverage";

export const metadata = { title: "Cartel — De Vuelta" };

const dateFmt = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "long",
  timeZone: "America/Mexico_City",
});

const mxn = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  maximumFractionDigits: 0,
});

/**
 * Cartel imprimible para pegar en postes, veterinarias y tiendas. Solo usa
 * la view pública: el QR lleva al reporte con ubicación aproximada, y desde
 * ahí el vecino avisa al dueño sin que el cartel exponga su teléfono.
 */
export default async function CartelPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: report } = await supabase
    .from("active_reports_public")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!report) notFound();
  const place = placeSuffix(report.approx_lat, report.approx_lng);

  const url = `${SITE_URL}/perdidos/${id}`;
  const qrSvg = await QRCode.toString(url, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#111827", light: "#ffffff" },
  });

  const details = [
    SPECIES_LABELS[report.species ?? ""] ?? report.species,
    report.breed,
    report.color,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <main className="mx-auto max-w-2xl px-4 py-6 md:px-6 print:max-w-none print:p-0">
      <div className="mb-6 flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <p className="text-sm text-muted-foreground">
          Imprímelo en tamaño carta y pégalo cerca de donde se perdió, en
          veterinarias y tiendas de la colonia.
        </p>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <PrintButton />
        </div>
      </div>

      <article className="flex flex-col items-center rounded-xl border-4 border-destructive bg-white p-6 text-center text-gray-900 print:break-inside-avoid print:rounded-none print:border-[8px] print:p-5">
        <p className="font-display text-4xl font-extrabold uppercase tracking-wide text-destructive sm:text-5xl">
          ¿Me has visto?
        </p>
        <p className="mt-1 text-lg font-semibold">
          {place ? `Me perdí${place}` : "Ayúdame a volver a casa"}
        </p>

        {report.photo_urls?.[0] && (
          <div className="relative mt-5 aspect-[4/3] w-full overflow-hidden rounded-lg print:aspect-auto print:h-[95mm]">
            <Image
              src={report.photo_urls[0]}
              alt={report.pet_name ?? ""}
              fill
              sizes="(max-width: 768px) 100vw, 640px"
              className="object-cover"
              priority
              // Para imprimir conviene la foto original, no la versión
              // optimizada para pantalla.
              unoptimized
            />
          </div>
        )}

        <h1 className="mt-5 text-5xl font-black sm:text-6xl">{report.pet_name}</h1>
        {details && <p className="mt-2 text-xl">{details}</p>}
        {report.last_seen_at && (
          <p className="mt-1 text-lg">
            Vista por última vez el {dateFmt.format(new Date(report.last_seen_at))}
            <span className="print:hidden"> ({formatRelative(report.last_seen_at)})</span>
          </p>
        )}
        {report.notes && (
          <p className="mt-3 max-w-prose text-base">{report.notes}</p>
        )}
        {report.reward_amount != null && report.reward_amount > 0 && (
          <p className="mt-4 rounded-full bg-gray-900 px-5 py-2 text-xl font-bold text-white print:border-2 print:border-gray-900 print:bg-white print:text-gray-900">
            Recompensa: {mxn.format(report.reward_amount)}
          </p>
        )}

        <div className="mt-6 flex w-full flex-col items-center gap-4 border-t-2 border-dashed border-gray-300 pt-6 sm:flex-row sm:text-left">
          <div
            className="size-40 shrink-0 print:size-[40mm] [&>svg]:size-full"
            role="img"
            aria-label="Código QR al reporte"
            dangerouslySetInnerHTML={{ __html: qrSvg }}
          />
          <div>
            <p className="text-2xl font-bold">¿La viste? Escanea y avisa.</p>
            <p className="mt-1 text-base">
              Tu aviso le llega directo al dueño. No necesitas su teléfono.
            </p>
            <p className="mt-2 break-all text-sm text-gray-600">{url}</p>
            <Logo className="mt-3" />
          </div>
        </div>
      </article>

      <p className="mt-6 text-center text-sm print:hidden">
        <Link href={`/perdidos/${id}`} className="text-primary underline">
          Volver al reporte
        </Link>
      </p>
    </main>
  );
}
