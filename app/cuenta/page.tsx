import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ChevronRight,
  FileWarning,
  HandHeart,
  Inbox,
  LayoutDashboard,
  MessageSquareText,
  PawPrint,
  Siren,
  type LucideIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentPartner } from "@/lib/partner";
import { isModerator } from "@/lib/moderator";
import { LogoutButton } from "@/components/logout-button";

export const metadata = { title: "Mi cuenta — De Vuelta" };

type Entry = { href: string; label: string; help: string; Icon: LucideIcon };

const ENTRIES: Entry[] = [
  {
    href: "/mascotas",
    label: "Mis mascotas",
    help: "Sus fichas con foto, listas por si algún día se pierden.",
    Icon: PawPrint,
  },
  {
    href: "/reportes",
    label: "Mis reportes de pérdida",
    help: "Reportes activos y los avistamientos que te mandan los vecinos.",
    Icon: Siren,
  },
  {
    href: "/rescates",
    label: "Animales que reporté",
    help: "Animales heridos o abandonados que avisaste a los aliados.",
    Icon: FileWarning,
  },
  {
    href: "/solicitudes",
    label: "Mis solicitudes de adopción",
    help: "Las veces que tocaste “Me interesa” y en qué van.",
    Icon: Inbox,
  },
];

/**
 * Concentra todo lo personal en un solo lugar. Antes vivía como enlaces
 * sueltos en el header, que en el celular se partía en varios renglones.
 */
export default async function CuentaPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/cuenta");

  const [partner, moderator] = await Promise.all([
    getCurrentPartner(supabase, user.id),
    isModerator(supabase, user.id),
  ]);

  const entries: Entry[] = [
    ...(moderator
      ? [
          {
            href: "/moderacion",
            label: "Moderación",
            help: "Reportes de WhatsApp: corrige los publicados o completa los que esperan datos.",
            Icon: MessageSquareText,
          },
        ]
      : []),
    ...(partner
      ? [
          {
            href: "/aliado",
            label: "Panel de aliado",
            help: `Adopciones, solicitudes y casos de rescate de ${partner.name}.`,
            Icon: LayoutDashboard,
          },
        ]
      : []),
    ...ENTRIES,
  ];

  return (
    <main className="mx-auto max-w-lg px-4 py-8 md:px-6 md:py-10">
      <h1 className="text-2xl font-bold text-foreground">Mi cuenta</h1>
      <p className="mb-6 truncate text-sm text-muted-foreground">{user.email}</p>

      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {entries.map(({ href, label, help, Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex min-h-16 items-center gap-4 px-4 py-3 hover:bg-accent"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-foreground">{label}</span>
                <span className="block text-sm text-muted-foreground">{help}</span>
              </span>
              <ChevronRight
                className="size-5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>

      <Link
        href="/rescates/nuevo"
        className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground hover:border-primary"
      >
        <HandHeart className="size-5 text-primary" aria-hidden="true" />
        Vi un animal que necesita ayuda
      </Link>

      <div className="mt-8 flex flex-col items-center gap-4">
        <LogoutButton />
        <Link href="/privacidad" className="text-sm text-muted-foreground underline">
          Aviso de privacidad
        </Link>
      </div>
    </main>
  );
}
