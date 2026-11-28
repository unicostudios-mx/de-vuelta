import { ImageResponse } from "next/og";
import { createClient } from "@/lib/supabase/server";
import { SPECIES_LABELS, formatRelative } from "@/lib/labels";

// Vista previa que aparece al pegar el link en WhatsApp, Facebook o X.
// Solo usa la view pública: nombre, señas, foto y tiempo. Sin ubicación.
export const alt = "Se busca: mascota perdida en Benito Juárez";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const TEAL = "#0F766E";
const RED = "#DC2626";

// Satori (el motor de ImageResponse) solo decodifica JPEG y PNG. Las fotos
// se suben tal cual llegan del teléfono (WebP, HEIC…), así que se baja la
// imagen aquí y, si no es un formato soportado, la tarjeta va sin foto en
// vez de romperse.
async function photoDataUrl(url: string | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    if (!/^image\/(jpeg|jpg|png)/.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength > 4_000_000) return null;
    return `data:${type};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: report } = await supabase
    .from("active_reports_public")
    .select("pet_name, species, breed, color, photo_urls, last_seen_at")
    .eq("id", id)
    .maybeSingle();

  const name = report?.pet_name ?? "Mascota perdida";
  const photo = await photoDataUrl(report?.photo_urls?.[0]);
  const details = report
    ? [SPECIES_LABELS[report.species ?? ""] ?? report.species, report.breed, report.color]
        .filter(Boolean)
        .join(" · ")
    : "";

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#F9FAFB" }}>
        <div
          style={{
            display: "flex",
            width: 560,
            height: 630,
            background: "#E5E7EB",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {photo ? (
            <img
              src={photo}
              alt=""
              width={560}
              height={630}
              style={{ width: 560, height: 630, objectFit: "cover" }}
            />
          ) : (
            <div style={{ display: "flex", fontSize: 40, color: "#6B7280" }}>Sin foto</div>
          )}
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            flex: 1,
            padding: "56px 56px 48px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                display: "flex",
                alignSelf: "flex-start",
                background: report ? RED : "#6B7280",
                color: "white",
                fontSize: 30,
                fontWeight: 700,
                padding: "8px 22px",
                borderRadius: 999,
                letterSpacing: 2,
              }}
            >
              {report ? "SE BUSCA" : "REPORTE CERRADO"}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: name.length > 12 ? 72 : 96,
                fontWeight: 800,
                color: "#111827",
                marginTop: 28,
                lineHeight: 1.05,
              }}
            >
              {name}
            </div>
            {details && (
              <div style={{ display: "flex", fontSize: 34, color: "#374151", marginTop: 16 }}>
                {details}
              </div>
            )}
            {report?.last_seen_at && (
              <div style={{ display: "flex", fontSize: 32, color: "#374151", marginTop: 12 }}>
                {`Vista por última vez ${formatRelative(report.last_seen_at)}`}
              </div>
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 30, color: "#111827" }}>
              ¿La viste? Toca el link y avisa al dueño.
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 34,
                fontWeight: 800,
                color: TEAL,
                marginTop: 18,
                alignItems: "center",
              }}
            >
              <svg
                width="40"
                height="40"
                viewBox="0 0 24 24"
                fill="none"
                stroke={TEAL}
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ marginRight: 12 }}
              >
                <path d="M4 12a8 8 0 1 0 2.4-5.7" />
                <path d="M4 4v4.5h4.5" />
                <circle cx="12" cy="12" r="2.2" fill={TEAL} stroke="none" />
              </svg>
              De Vuelta · Benito Juárez
            </div>
          </div>
        </div>
      </div>
    ),
    size
  );
}
