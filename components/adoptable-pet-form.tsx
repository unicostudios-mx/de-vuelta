"use client";

import Image from "next/image";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PhotoInput } from "@/components/photo-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SPECIES_OPTIONS } from "@/lib/labels";
import type { AdoptablePetActionState } from "@/app/aliado/actions";
import type { Database } from "@/types/database";

type AdoptablePet = Database["public"]["Tables"]["adoptable_pets"]["Row"];

export function AdoptablePetForm({
  action,
  pet,
  submitLabel,
}: {
  action: (
    prevState: AdoptablePetActionState,
    formData: FormData
  ) => Promise<AdoptablePetActionState>;
  pet?: AdoptablePet;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, { error: null });
  const years = pet?.age_months != null ? Math.floor(pet.age_months / 12) : "";
  const months = pet?.age_months != null ? pet.age_months % 12 : "";

  return (
    <form action={formAction} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="name">Nombre</Label>
        <Input id="name" name="name" defaultValue={pet?.name} required maxLength={80} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="species">Especie</Label>
          <Select name="species" defaultValue={pet?.species ?? "dog"} required>
            <SelectTrigger id="species" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SPECIES_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="breed">Raza (opcional)</Label>
          <Input id="breed" name="breed" defaultValue={pet?.breed ?? ""} maxLength={80} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="sex">Sexo</Label>
          <Select name="sex" defaultValue={pet?.sex ?? "unknown"} required>
            <SelectTrigger id="sex" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="female">Hembra</SelectItem>
              <SelectItem value="male">Macho</SelectItem>
              <SelectItem value="unknown">Sin definir</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="size">Tamaño</Label>
          <Select name="size" defaultValue={pet?.size ?? "medium"}>
            <SelectTrigger id="size" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="small">Chico</SelectItem>
              <SelectItem value="medium">Mediano</SelectItem>
              <SelectItem value="large">Grande</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Edad aproximada (opcional)</legend>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Input
            name="ageYears"
            type="number"
            min={0}
            max={40}
            defaultValue={years}
            className="w-20"
            aria-label="Años"
          />
          años
          <Input
            name="ageMonths"
            type="number"
            min={0}
            max={11}
            defaultValue={months}
            className="w-20"
            aria-label="Meses"
          />
          meses
        </div>
      </fieldset>

      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="sterilized"
            defaultChecked={pet?.sterilized}
            className="size-4 accent-primary"
          />
          Esterilizado
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="vaccinated"
            defaultChecked={pet?.vaccinated}
            className="size-4 accent-primary"
          />
          Vacunas al día
        </label>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Su historia</Label>
        <Textarea
          id="description"
          name="description"
          defaultValue={pet?.description ?? ""}
          required
          maxLength={2000}
          rows={5}
          placeholder="Cómo llegó al refugio, cómo es su carácter, con quién se lleva bien…"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="requirements">Requisitos para adoptar (opcional)</Label>
        <Textarea
          id="requirements"
          name="requirements"
          defaultValue={pet?.requirements ?? ""}
          maxLength={2000}
          rows={4}
          placeholder="Visita previa, comprobante de domicilio, compromiso de esterilización…"
        />
      </div>

      {pet && pet.photo_urls.length > 0 && (
        <div className="space-y-2">
          <Label>Fotos actuales</Label>
          <div className="flex flex-wrap gap-2">
            {pet.photo_urls.map((url) => (
              <Image
                key={url}
                src={url}
                alt=""
                width={80}
                height={80}
                className="size-20 rounded-md object-cover"
              />
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="photos">{pet ? "Agregar más fotos (opcional)" : "Fotos"}</Label>
        <PhotoInput
          id="photos"
          name="photos"
          multiple
          required={!pet}
        />
      </div>

      {state.error && <p className="text-sm text-destructive">{state.error}</p>}

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Guardando…" : submitLabel}
      </Button>
    </form>
  );
}
