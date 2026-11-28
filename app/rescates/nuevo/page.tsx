import Link from "next/link";
import { RescueForm } from "@/components/rescue-form";
import { createRescueCase } from "@/app/rescates/actions";

export const metadata = { title: "Reportar rescate — De Vuelta" };

export default function NuevoRescatePage() {
  return (
    <main className="mx-auto max-w-lg px-4 py-8 md:px-6 md:py-10">
      <h1 className="mb-2 text-2xl font-bold text-foreground">
        Reportar un animal que necesita ayuda
      </h1>
      <p className="mb-4 text-sm text-muted-foreground">
        Para animales heridos, enfermos o callejeros sin dueño aparente. Tu
        reporte les llega a los refugios, rescatistas y veterinarias aliados
        de Benito Juárez; solo ellos ven la ubicación exacta.
      </p>
      <p className="mb-8 rounded-md bg-accent px-4 py-3 text-sm text-accent-foreground">
        De Vuelta no es un servicio de emergencias: los aliados son
        voluntarios y atienden cuando pueden. Si es grave, llama también a
        una{" "}
        <Link href="/aliados?tipo=vet" className="underline">
          veterinaria cercana
        </Link>
        .
      </p>
      <RescueForm action={createRescueCase} />
    </main>
  );
}
