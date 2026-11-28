"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <Button type="button" onClick={() => window.print()} className="w-full sm:w-auto">
      <Printer aria-hidden="true" />
      Imprimir o guardar PDF
    </Button>
  );
}
