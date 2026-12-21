import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Supabase Storage rechaza llaves con acentos, espacios raros y otros
// caracteres que traen los nombres de archivo de los teléfonos.
export function storageSafeName(name: string): string {
  const clean = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .slice(-60);
  return clean.replace(/^[-.]+/, "") || "foto";
}
