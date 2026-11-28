"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Link2, MessageCircle, Printer, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Difusión de un reporte de pérdida. El barrio se mueve por WhatsApp y por
 * carteles en los postes, así que las tres salidas son: compartir nativo
 * (o WhatsApp directo donde no existe), copiar el link e imprimir cartel.
 * El link siempre es el público (/perdidos/[id]): ubicación aproximada.
 */
export function ShareReport({
  url,
  petName,
  posterHref,
  compact = false,
}: {
  url: string;
  petName: string;
  posterHref: string;
  compact?: boolean;
}) {
  const [canShare, setCanShare] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && "share" in navigator);
  }, []);

  const text = `Se busca a ${petName} en Benito Juárez. Si la viste, avisa aquí:`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;

  const share = async () => {
    try {
      await navigator.share({ title: `Se busca a ${petName}`, text, url });
    } catch {
      // Cancelado por la persona: no hay nada que hacer.
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copia este link:", url);
    }
  };

  return (
    <div className={compact ? "space-y-2" : "space-y-3"}>
      {canShare ? (
        <Button type="button" onClick={share} className="w-full">
          <Share2 aria-hidden="true" />
          Compartir reporte
        </Button>
      ) : (
        <Button asChild className="w-full">
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden="true" />
            Compartir por WhatsApp
          </a>
        </Button>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" onClick={copy}>
          {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
          {copied ? "Copiado" : "Copiar link"}
        </Button>
        <Button asChild variant="outline">
          <Link href={posterHref}>
            <Printer aria-hidden="true" />
            Cartel con QR
          </Link>
        </Button>
      </div>
      <p className="sr-only" aria-live="polite">
        {copied ? "Link copiado" : ""}
      </p>
    </div>
  );
}
