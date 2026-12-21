import Link from "next/link";
import { HandHeart, Heart, Search, Siren, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LostFeed } from "@/components/lost-feed";

// La portada ES el mapa de perdidos: quien llega aquí con prisa es el
// dueño que la acaba de perder o el vecino que la acaba de ver, y lo que
// más ayuda es ver de inmediato quién falta en su colonia.
export default function Home() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-6 md:px-6 md:py-10">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl leading-tight font-bold text-foreground sm:text-3xl">
            Ayúdalas a volver{" "}
            <span className="text-primary">a casa</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ubicaciones aproximadas por privacidad. Si reconoces a alguna,
            entra y avisa: las primeras horas son las que más cuentan.
          </p>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
          <Button asChild variant="destructive" className="h-12">
            <Link href="/reportes/nuevo">
              <Siren aria-hidden="true" />
              Perdí a mi mascota
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-12">
            <Link href="#perdidos">
              <Search aria-hidden="true" />
              Vi una perdida
            </Link>
          </Button>
        </div>
      </div>

      <section id="perdidos" className="scroll-mt-20">
        <LostFeed />
      </section>

      <div className="mt-10 grid gap-2 sm:grid-cols-3">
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

      <p className="mx-auto mt-10 max-w-prose text-center text-sm leading-relaxed text-muted-foreground">
        Cuando una mascota se pierde, toda la colonia la busca. Un avistamiento
        a tiempo, un vecino que sube una foto, una veterinaria que avisa: la red
        ya está aquí. De Vuelta solo la conecta.
      </p>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        Para todo México · Empezamos en la Alcaldía Benito Juárez, CDMX
      </p>
    </main>
  );
}
