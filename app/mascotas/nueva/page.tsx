import { PetForm } from "@/components/pet-form";
import { createPet, createPetThenReport } from "@/app/mascotas/actions";

export default async function NuevaMascotaPage({
  searchParams,
}: {
  searchParams: Promise<{ para?: string }>;
}) {
  const { para } = await searchParams;
  const forReport = para === "reporte";

  return (
    <main className="mx-auto max-w-lg px-4 py-8 md:px-6 md:py-10">
      {forReport ? (
        <>
          <p className="mb-1 text-sm font-medium text-destructive">Paso 1 de 2</p>
          <h1 className="mb-2 text-2xl font-bold text-foreground">
            Cuéntanos de tu mascota
          </h1>
          <p className="mb-8 text-sm text-muted-foreground">
            Una foto clara y las señas son lo que más ayuda a que un vecino la
            reconozca. Al guardar seguimos con dónde y cuándo se perdió.
          </p>
        </>
      ) : (
        <h1 className="mb-8 text-2xl font-bold text-foreground">Agregar mascota</h1>
      )}
      <PetForm
        action={forReport ? createPetThenReport : createPet}
        submitLabel={forReport ? "Guardar y seguir al reporte" : "Guardar mascota"}
      />
    </main>
  );
}
