"use client";

import { useRef, useState } from "react";
import { Input } from "@/components/ui/input";

// Las fotos de un teléfono pesan 2-6 MB y los Server Actions aceptan como
// mucho `serverActions.bodySizeLimit` (next.config.ts) — por encima de eso
// Next lanza antes de correr la acción y el usuario ve "Algo salió mal".
// Así que cada foto se reduce aquí, en el navegador, a un JPEG de lado
// mayor MAX_SIDE antes de enviarse. De paso sale en JPEG, que es lo que
// leen tanto el matching con Claude como la imagen OG.
const MAX_SIDE = 1600;
const QUALITY = 0.82;
// Margen bajo el límite del servidor (4 MB) para el resto del formulario.
const MAX_TOTAL_BYTES = 3.5 * 1024 * 1024;

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      // Safari viejo no soporta las opciones; cae al <img>.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function shrink(file: File, index: number): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  const img = await decode(file);
  const w = "naturalWidth" in img ? img.naturalWidth : img.width;
  const h = "naturalHeight" in img ? img.naturalHeight : img.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  // Ya chica y en un formato que todos leen: no la toques.
  if (scale === 1 && file.size < 600 * 1024 && /image\/(jpeg|png|webp)/.test(file.type)) {
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  if ("close" in img) img.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", QUALITY)
  );
  if (!blob || blob.size >= file.size) return file;
  return new File([blob], `foto-${index + 1}.jpg`, { type: "image/jpeg" });
}

/**
 * `<input type="file">` de fotos que las comprime antes de enviar el
 * formulario. Mientras procesa, el input queda inválido (setCustomValidity)
 * para que el formulario no se mande con las fotos originales.
 */
export function PhotoInput(props: Omit<React.ComponentProps<"input">, "type" | "accept">) {
  const ref = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    props.onChange?.(e);
    const input = e.currentTarget;
    const files = Array.from(input.files ?? []);
    setError(null);
    input.setCustomValidity("");
    if (files.length === 0) return;

    setStatus("Preparando fotos…");
    input.setCustomValidity("Espera un momento: estamos preparando las fotos.");
    try {
      const out = await Promise.all(
        files.map((f, i) => shrink(f, i).catch(() => f))
      );
      // Si el usuario cambió la selección mientras tanto, esta ya no vale.
      if (ref.current !== input || input.files?.length !== files.length) return;
      const dt = new DataTransfer();
      out.forEach((f) => dt.items.add(f));
      input.files = dt.files;

      const total = out.reduce((sum, f) => sum + f.size, 0);
      if (total > MAX_TOTAL_BYTES) {
        const msg =
          out.length > 1
            ? "Las fotos pesan demasiado juntas. Elige menos fotos."
            : "Esta foto pesa demasiado. Prueba con otra o con una captura de pantalla.";
        input.setCustomValidity(msg);
        setError(msg);
      } else {
        input.setCustomValidity("");
      }
    } catch {
      // DataTransfer no disponible (navegador muy viejo): se manda tal cual.
      input.setCustomValidity("");
    } finally {
      setStatus(null);
    }
  }

  return (
    <>
      <Input
        {...props}
        ref={ref}
        type="file"
        accept="image/*"
        onChange={handleChange}
        aria-invalid={error ? true : undefined}
      />
      {status && (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {status}
        </p>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </>
  );
}
