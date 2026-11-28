"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AdoptionActionState } from "@/app/adopcion/actions";

export function InterestForm({
  action,
  defaultName,
  defaultPhone,
}: {
  action: (
    prevState: AdoptionActionState,
    formData: FormData
  ) => Promise<AdoptionActionState>;
  defaultName: string;
  defaultPhone: string;
}) {
  const [state, formAction, pending] = useActionState(action, { error: null });

  return (
    <form action={formAction} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="requesterName">Tu nombre</Label>
        <Input
          id="requesterName"
          name="requesterName"
          defaultValue={defaultName}
          required
          maxLength={80}
          autoComplete="name"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="contactPhone">Teléfono o WhatsApp</Label>
        <Input
          id="contactPhone"
          name="contactPhone"
          type="tel"
          inputMode="tel"
          defaultValue={defaultPhone}
          required
          minLength={8}
          maxLength={20}
          autoComplete="tel"
          placeholder="55 1234 5678"
        />
        <p className="text-xs text-muted-foreground">
          Solo lo verá el refugio, para contactarte.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="message">Cuéntale al refugio sobre ti</Label>
        <Textarea
          id="message"
          name="message"
          required
          maxLength={1000}
          rows={5}
          placeholder="Dónde vives, quiénes viven contigo, si tienes otras mascotas, por qué quieres adoptar…"
        />
      </div>

      {state.error && <p className="text-sm text-destructive">{state.error}</p>}

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Enviando…" : "Enviar solicitud"}
      </Button>
    </form>
  );
}
