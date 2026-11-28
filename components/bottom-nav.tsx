"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, House, Search, Stethoscope, User } from "lucide-react";
import { cn } from "@/lib/utils";

// Rutas que viven "dentro" de la cuenta: la pestaña Cuenta se marca activa
// en todas, para que la persona sepa en qué sección está.
const ACCOUNT_PREFIXES = [
  "/cuenta",
  "/moderacion",
  "/mascotas",
  "/reportes",
  "/rescates",
  "/solicitudes",
  "/aliado",
  "/login",
  "/signup",
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/cuenta") {
    return ACCOUNT_PREFIXES.some(
      // "/aliado" no debe atrapar "/aliados" (el directorio público).
      (p) => pathname === p || pathname.startsWith(`${p}/`)
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Barra de pestañas inferior, solo en móvil. La app se usa en la calle con
 * una mano: las secciones principales tienen que quedar al alcance del
 * pulgar, sin un header que se parte en varios renglones.
 */
export function BottomNav({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();

  const items = [
    { href: "/", label: "Inicio", Icon: House },
    { href: "/perdidos", label: "Perdidos", Icon: Search },
    { href: "/adopcion", label: "Adopción", Icon: Heart },
    { href: "/aliados", label: "Aliados", Icon: Stethoscope },
    {
      href: "/cuenta",
      label: signedIn ? "Mi cuenta" : "Entrar",
      Icon: User,
    },
  ];

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden print:hidden"
    >
      <ul className="grid grid-cols-5">
        {items.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                <Icon
                  className="size-5"
                  strokeWidth={active ? 2.5 : 2}
                  aria-hidden="true"
                />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
