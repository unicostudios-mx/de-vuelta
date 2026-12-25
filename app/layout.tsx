import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "@/components/bottom-nav";
import { LEGAL_NAME, SITE_URL } from "@/lib/site";
import { fontDisplay, fontSans } from "@/lib/fonts";
import { Logo } from "@/components/logo";
import { PushInit } from "@/components/push-init";
import { SwRegister } from "@/components/sw-register";

export const metadata: Metadata = {
  // Base para las URLs absolutas de og:image: siempre producción.
  metadataBase: new URL(SITE_URL),
  title: "De Vuelta",
  description:
    "Red vecinal para reunir mascotas perdidas con sus dueños en todo México.",
  applicationName: "De Vuelta",
  keywords: ["mascotas perdidas", "México", "CDMX", "Benito Juárez", "rescate animal"],
  authors: [{ name: "Unico Studios" }],
  manifest: "/manifest.json",
  icons: {
    icon: [{ url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" }],
    // iOS no soporta SVG en apple-touch-icon: PNG de 180 px sin esquinas
    // redondeadas (iOS las recorta solo). Todos salen del logo de Canva
    // (carpeta del proyecto ux/logo-canva/).
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "De Vuelta",
  },
};

const DESKTOP_LINKS = [
  { href: "/perdidos", label: "Perdidos" },
  { href: "/adopcion", label: "Adopción" },
  { href: "/aliados", label: "Aliados" },
  { href: "/rescates/nuevo", label: "Animal en riesgo" },
];

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Necesario para que env(safe-area-inset-bottom) funcione en iPhone.
  viewportFit: "cover",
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

  return (
    <html lang="es-MX" className={`${fontSans.variable} ${fontDisplay.variable}`}>
      <head>
        {/* Prueba ante Meta de que el dominio es nuestro (verificación del
            negocio para WhatsApp). Va aquí y no en `metadata` porque Next
            puede mandar esa parte después del <head>. */}
        <meta name="facebook-domain-verification" content="vlf0jn05cps2qt6e8f1j60hpge0lxo" />
      </head>
      <body>
        <header className="sticky top-0 z-30 print:hidden border-b border-border bg-background/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-6 px-4 md:px-6">
            <Link href="/" aria-label="De Vuelta, inicio">
              <Logo />
            </Link>
            {/* En móvil la navegación vive en la barra inferior (BottomNav). */}
            <nav
              aria-label="Navegación principal"
              className="hidden items-center gap-1 text-sm md:flex"
            >
              {DESKTOP_LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="rounded-md px-3 py-2 text-foreground hover:bg-accent hover:text-primary"
                >
                  {l.label}
                </Link>
              ))}
              {user ? (
                <Link
                  href="/cuenta"
                  className="ml-2 rounded-md px-3 py-2 font-medium text-primary hover:bg-accent"
                >
                  Mi cuenta
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="rounded-md px-3 py-2 text-foreground hover:bg-accent hover:text-primary"
                  >
                    Iniciar sesión
                  </Link>
                  <Link
                    href="/signup"
                    className="ml-1 rounded-md bg-primary px-3 py-2 font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    Registrarme
                  </Link>
                </>
              )}
            </nav>
          </div>
        </header>
        {/* El padding inferior deja libre el espacio de la barra de pestañas
            (56 px + el área segura del iPhone) para que no tape contenido. */}
        <div className="pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0 print:pb-0">
          {children}
          <footer className="mt-8 border-t border-border print:hidden">
            <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-4 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between md:px-6">
              <p>{`De Vuelta es un servicio operado por ${LEGAL_NAME}.`}</p>
              <Link
                href="/privacidad"
                className="inline-flex min-h-11 items-center underline hover:text-primary md:min-h-0"
              >
                Aviso de privacidad
              </Link>
            </div>
          </footer>
        </div>
        <BottomNav signedIn={!!user} />
        <SwRegister />
        {user && <PushInit userId={user.id} />}
      </body>
    </html>
  );
}
