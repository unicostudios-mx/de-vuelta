"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PhotoInput } from "@/components/photo-input";
import type { CommunityReportActionState } from "@/app/moderacion/actions";

export function NewCommunityReportForm({
  action,
}: {
  action: (
    prevState: CommunityReportActionState,
    formData: FormData
  ) => Promise<CommunityReportActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, { error: null });

  return (
    <form action={formAction} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="photos">Captura o cartel (hasta 6 fotos del mismo reporte)</Label>
        <PhotoInput id="photos" name="photos" multiple />
      </div>

      <div className="space-y-2">
        <Label htmlFor="text">Texto de la publicación (opcional)</Label>
        <Textarea
          id="text"
          name="text"
          rows={5}
          maxLength={4000}
          placeholder="Pega aquí el mensaje si venía aparte de la imagen."
        />
      </div>

      {state.error && <p className="text-sm text-destructive">{state.error}</p>}

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Leyendo la publicación…" : "Publicar reporte"}
      </Button>
      <p className="text-xs text-muted-foreground">
        La IA llena los datos y lo publica si trae teléfono, ubicación y señas. Si falta algo,
        te muestra qué completar antes de publicarlo.
      </p>
    </form>
  );
}
