"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LocationPicker } from "@/components/location-picker";
import { RESCUE_CONDITION_LABELS, SPECIES_OPTIONS } from "@/lib/labels";
import type { RescueActionState } from "@/app/rescates/actions";

export function RescueForm({
  action,
}: {
  action: (prevState: RescueActionState, formData: FormData) => Promise<RescueActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, { error: null });

  return (
    <form action={formAction} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="condition">¿Qué le pasa?</Label>
        <Select name="condition" defaultValue="injured" required>
          <SelectTrigger id="condition" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(RESCUE_CONDITION_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="species">¿Qué animal es?</Label>
        <Select name="species" defaultValue="dog" required>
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
        <Label>¿Dónde está?</Label>
        <LocationPicker hint="Toca el mapa donde está el animal." />
      </div>

      <div className="space-y-2">
        <Label htmlFor="photo">Foto (opcional, ayuda mucho)</Label>
        <Input id="photo" name="photo" type="file" accept="image/*" />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Describe al animal y la situación</Label>
        <Textarea
          id="description"
          name="description"
          required
          maxLength={1000}
          rows={4}
          placeholder="Perro mediano café, cojea de la pata trasera, está echado junto a la entrada del parque…"
        />
      </div>

      {state.error && <p className="text-sm text-destructive">{state.error}</p>}

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Enviando reporte…" : "Avisar a los aliados"}
      </Button>
    </form>
  );
}
