import { LostFeed } from "@/components/lost-feed";

export default function PerdidosPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-8 md:px-6 md:py-10">
      <h1 className="mb-2 text-2xl font-bold text-foreground">
        Mascotas perdidas
      </h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Las ubicaciones son aproximadas por privacidad. Si reconoces a alguna,
        entra al reporte y avisa — las primeras horas son las que más cuentan.
      </p>
      <LostFeed />
    </main>
  );
}
