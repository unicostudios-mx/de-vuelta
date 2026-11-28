import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPartner } from "@/lib/partner";
import { LogoutButton } from "@/components/logout-button";
import { PushInit } from "@/components/push-init";
import { SwRegister } from "@/components/sw-register";

export const metadata: Metadata = {
  title: "De Vuelta",
  description:
    "Red hiperlocal para reunir mascotas perdidas con sus dueños en la Alcaldía Benito Juárez, CDMX.",
  applicationName: "De Vuelta",
  keywords: ["mascotas perdidas", "Benito Juárez", "CDMX", "rescate animal"],
  authors: [{ name: "Unico Studios" }],
  manifest: "/manifest.json",
  icons: {
    icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }],
    // iOS no soporta SVG en apple-touch-icon; se sirve el mismo SVG como
    // mejor esfuerzo hasta generar PNGs (decisión: solo SVG en Fase 1).
    apple: [{ url: "/icons/icon.svg", type: "image/svg+xml" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "De Vuelta",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0F766E",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const partner = user ? await getCurrentPartner(supabase, user.id) : null;

  return (
    <html lang="es-MX">
      <body>
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-border px-6 py-4">
          <Link href="/" className="font-bold text-primary">
            De Vuelta
          </Link>
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <Link href="/perdidos" className="text-foreground hover:text-primary">
              Perdidos
            </Link>
            <Link href="/adopcion" className="text-foreground hover:text-primary">
              Adopción
            </Link>
            <Link href="/aliados" className="text-foreground hover:text-primary">
              Aliados
            </Link>
            {user ? (
              <>
                <Link href="/mascotas" className="text-foreground hover:text-primary">
                  Mis mascotas
                </Link>
                <Link href="/reportes" className="text-foreground hover:text-primary">
                  Reportes
                </Link>
                <Link href="/rescates" className="text-foreground hover:text-primary">
                  Rescate
                </Link>
                {partner && (
                  <Link href="/aliado" className="font-medium text-primary hover:underline">
                    Panel de aliado
                  </Link>
                )}
                <LogoutButton />
              </>
            ) : (
              <>
                <Link href="/login" className="text-foreground hover:text-primary">
                  Iniciar sesión
                </Link>
                <Link href="/signup" className="text-foreground hover:text-primary">
                  Registrarme
                </Link>
              </>
            )}
          </nav>
        </header>
        {children}
        <SwRegister />
        {user && <PushInit userId={user.id} />}
      </body>
    </html>
  );
}
