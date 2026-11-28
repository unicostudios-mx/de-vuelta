import Link from "next/link";
import { HandHeart, Heart, Search, Siren, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/logo";

export default function Home() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col items-center px-4 py-10 text-center md:px-6 md:py-16">
      <span className="mb-5 flex size-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
        <LogoMark className="size-10" arrowClassName="text-community-soft" />
      </span>
      <h1 className="mb-8 max-w-md text-[2rem] leading-[1.08] font-bold text-foreground sm:text-4xl">
        Cuando una mascota se pierde en Benito Juárez,{" "}
        <span className="text-primary">toda la colonia la busca.</span>
      </h1>

      {/* Las dos emergencias primero: quien llega aquí con prisa es el
          dueño que la acaba de perder o el vecino que la acaba de ver. */}
      <div className="grid w-full max-w-md gap-3 sm:grid-cols-2">
        <Button asChild size="lg" variant="destructive" className="h-14 text-base md:h-12">
          <Link href="/reportes/nuevo">
            <Siren aria-hidden="true" />
            Perdí a mi mascota
          </Link>
        </Button>
        <Button asChild size="lg" className="h-14 text-base md:h-12">
          <Link href="/perdidos">
            <Search aria-hidden="true" />
            Vi una mascota perdida
          </Link>
        </Button>
      </div>

      <div className="mt-8 grid w-full max-w-md gap-2 text-left sm:max-w-none sm:grid-cols-3">
        {[
          { href: "/adopcion", label: "En adopción cerca de ti", Icon: Heart },
          { href: "/rescates/nuevo", label: "Vi un animal que necesita ayuda", Icon: HandHeart },
          { href: "/aliados", label: "Veterinarias y refugios aliados", Icon: Stethoscope },
        ].map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex min-h-12 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium text-foreground hover:border-community"
          >
            <Icon className="size-5 shrink-0 text-community" aria-hidden="true" />
            {label}
          </Link>
        ))}
      </div>

      <p className="mt-12 max-w-prose text-sm leading-relaxed text-muted-foreground">
        Cada año, miles de mascotas se pierden en la ciudad. Sus dueños publican
        en grupos de WhatsApp, pegan carteles, llaman a veterinarias — solos,
        con el tiempo en contra. De Vuelta existe porque el barrio tiene el
        poder de cambiar eso. Un avistamiento a tiempo, un vecino que sube una
        foto, una veterinaria que avisa: la red ya está aquí. Solo faltaba
        conectarla.
      </p>

      <p className="mt-6 text-xs text-muted-foreground">
        Piloto en Alcaldía Benito Juárez, CDMX
      </p>
    </main>
  );
}
