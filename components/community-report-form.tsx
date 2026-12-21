"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { SPECIES_OPTIONS } from "@/lib/labels";
import { PILOT_ZONES } from "@/lib/geo/coverage";

const PILOT_ZONE_NAMES = PILOT_ZONES.map((z) => z.name).join(", ");
import type { CommunityReportActionState } from "@/app/moderacion/actions";
import type { Database } from "@/types/database";

type Report = Database["public"]["Tables"]["community_reports"]["Row"];

function toLocalInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Revisión de un reporte que llegó por WhatsApp. La IA ya llenó lo que
 * pudo; el moderador corrige, ubica el pin y publica. El mismo formulario
 * sirve para editar uno ya publicado.
 */
export function CommunityReportForm({
  report,
  action,
}: {
  report: Report;
  action: (
    prev: CommunityReportActionState,
    formData: FormData
  ) => Promise<CommunityReportActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, { error: null });
  const [seenLocal, setSeenLocal] = useState(toLocalInputValue(report.seen_at));
  const isDraft = report.status === "draft";

  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="kind">Tipo de reporte</Label>
          <Select name="kind" defaultValue={report.kind} required>
            <SelectTrigger id="kind" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="lost">Se perdió (la buscan)</SelectItem>
              <SelectItem value="found">Se encontró (buscan a su familia)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="species">Especie</Label>
          <Select name="species" defaultValue={report.species} required>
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

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="petName">Nombre (si lo sabe)</Label>
          <Input id="petName" name="petName" defaultValue={report.pet_name ?? ""} maxLength={80} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="breed">Raza (opcional)</Label>
          <Input id="breed" name="breed" defaultValue={report.breed ?? ""} maxLength={80} />
        </div>
      </div>

      <SexSizeFields sex={report.sex} size={report.size} />

      <div className="space-y-2">
        <Label htmlFor="color">Color y marcas</Label>
        <Input id="color" name="color" defaultValue={report.color ?? ""} maxLength={120} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Señas (público)</Label>
        <Textarea
          id="description"
          name="description"
          rows={3}
          maxLength={1000}
          defaultValue={report.description ?? ""}
          placeholder="Collar rojo, cojea de la pata trasera…"
        />
        <p className="text-xs text-muted-foreground">
          Sin teléfonos ni direcciones exactas: esto lo ve cualquiera.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="colonia">Colonia (público)</Label>
          <Input id="colonia" name="colonia" defaultValue={report.colonia ?? ""} maxLength={80} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="seenLocal">¿Cuándo?</Label>
          <Input
            id="seenLocal"
            type="datetime-local"
            value={seenLocal}
            onChange={(e) => setSeenLocal(e.target.value)}
          />
          <input
            type="hidden"
            name="seenAt"
            value={seenLocal ? new Date(seenLocal).toISOString() : ""}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="locationText">Referencia de ubicación (privado)</Label>
        <Input
          id="locationText"
          name="locationText"
          defaultValue={report.location_text ?? ""}
          maxLength={300}
        />
      </div>

      <div className="space-y-2">
        <Label>Punto en el mapa</Label>
        <LocationPicker
          initial={
            report.lat != null && report.lng != null
              ? { lat: report.lat, lng: report.lng }
              : undefined
          }
          hint="Toca el mapa donde se perdió o se encontró. En público se muestra a ~300 m."
        />
      </div>

      <fieldset className="space-y-4 rounded-xl border border-border p-4">
        <legend className="px-1 text-sm font-medium text-foreground">
          Contacto (solo lo ven vecinos con cuenta)
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="contactName">Nombre</Label>
            <Input
              id="contactName"
              name="contactName"
              defaultValue={report.contact_name ?? ""}
              maxLength={80}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="contactPhone">Teléfono</Label>
            <Input
              id="contactPhone"
              name="contactPhone"
              type="tel"
              defaultValue={report.contact_phone ?? ""}
              maxLength={30}
            />
          </div>
        </div>
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="reward">Recompensa en MXN (opcional)</Label>
        <Input
          id="reward"
          name="reward"
          type="number"
          min={0}
          step="0.01"
          defaultValue={report.reward_amount ?? ""}
        />
      </div>

      {isDraft && (
        <label className="flex min-h-11 items-center gap-3 text-sm text-foreground">
          <input type="checkbox" name="notify" defaultChecked className="size-5 accent-primary" />
          Avisar por notificación a los vecinos al publicar (solo sale si el
          pin está en {PILOT_ZONE_NAMES})
        </label>
      )}

      {state.error && <p className="text-sm text-destructive">{state.error}</p>}

      <div className="flex flex-col gap-3 sm:flex-row">
        {isDraft && (
          <Button type="submit" name="intent" value="publish" disabled={pending} className="flex-1">
            {pending ? "Guardando…" : "Publicar"}
          </Button>
        )}
        <Button
          type="submit"
          name="intent"
          value="save"
          variant="outline"
          disabled={pending}
          className="flex-1"
        >
          {isDraft ? "Guardar borrador" : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}
