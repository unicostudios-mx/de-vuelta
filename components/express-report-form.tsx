"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PhotoInput } from "@/components/photo-input";
import { Label } from "@/components/ui/label";
import { SexSizeFields } from "@/components/sex-size-fields";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LocationPicker } from "@/components/location-picker";
import { createExpressReport } from "@/app/reportes/actions";
import { SPECIES_OPTIONS } from "@/lib/labels";

// Mismo patrón que report-form: datetime-local en hora local del navegador,
// hidden con el instante ISO/UTC para que el server no dependa de su zona.
function toLocalInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Reporte exprés: una sola pantalla para quien acaba de perder a su
 * mascota y no la tiene registrada. Pide solo lo indispensable para que
 * un vecino la reconozca y la encuentre; el resto del perfil se completa
 * después desde "Mis mascotas".
 */
export function ExpressReportForm() {
  const [state, formAction, pending] = useActionState(createExpressReport, {
    error: null,
  });
  const [lastSeenLocal, setLastSeenLocal] = useState("");

  useEffect(() => {
    setLastSeenLocal(toLocalInputValue(new Date()));
  }, []);

  return (
    <form action={formAction} className="space-y-8">
      <fieldset className="space-y-5">
        <legend className="mb-3 font-display text-lg font-bold text-foreground">
          ¿Cómo es?
        </legend>

        <div className="space-y-2">
          <Label htmlFor="photos">Foto (la más clara que tengas)</Label>
          <PhotoInput id="photos" name="photos" multiple />
          <p className="text-xs text-muted-foreground">
            Es lo que más ayuda: los vecinos reconocen caras, no descripciones.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="name">Nombre</Label>
            <Input id="name" name="name" required maxLength={80} autoComplete="off" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="species">Especie</Label>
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
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="color">Color</Label>
            <Input
              id="color"
              name="color"
              required
              maxLength={80}
              placeholder="Café con manchas blancas"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="breed">Raza (opcional)</Label>
            <Input id="breed" name="breed" maxLength={80} placeholder="Mestiza" />
          </div>
        </div>

        <SexSizeFields />
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-3 font-display text-lg font-bold text-foreground">
          ¿Dónde y cuándo?
        </legend>

        <div className="space-y-2">
          <Label>Dónde la viste por última vez</Label>
          <LocationPicker />
        </div>

        <div className="space-y-2">
          <Label htmlFor="lastSeenLocal">Cuándo</Label>
          <Input
            id="lastSeenLocal"
            type="datetime-local"
            value={lastSeenLocal}
            max={toLocalInputValue(new Date())}
            onChange={(e) => setLastSeenLocal(e.target.value)}
            required
          />
          <input
            type="hidden"
            name="lastSeenAt"
            value={lastSeenLocal ? new Date(lastSeenLocal).toISOString() : ""}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="notes">Señas o detalles útiles (opcional)</Label>
          <Textarea
            id="notes"
            name="notes"
            maxLength={1000}
            rows={3}
            placeholder="Traía collar rojo, es miedosa con extraños…"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="reward">Recompensa en MXN (opcional)</Label>
          <Input id="reward" name="reward" type="number" min={0} step="0.01" />
        </div>
      </fieldset>

      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}

      <Button
        type="submit"
        disabled={pending}
        variant="destructive"
        size="lg"
        className="w-full"
      >
        {pending ? "Publicando reporte…" : "Publicar reporte y avisar a los vecinos"}
      </Button>
    </form>
  );
}
