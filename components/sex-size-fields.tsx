"use client";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * Sexo y tamaño, opcionales. Radix Select no acepta "" como valor, así
 * que "No sé" viaja como "unknown" en los dos y el servidor lo guarda
 * como 'unknown' (sexo) o null (tamaño). Ver `parseSexSize` en lib/pets.
 */
export function SexSizeFields({
  sex,
  size,
}: {
  sex?: string | null;
  size?: string | null;
}) {
  return (
    <div className="grid grid-cols-2 gap-5">
      <div className="space-y-2">
        <Label htmlFor="sex">Sexo</Label>
        <Select name="sex" defaultValue={sex ?? "unknown"}>
          <SelectTrigger id="sex" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="female">Hembra</SelectItem>
            <SelectItem value="male">Macho</SelectItem>
            <SelectItem value="unknown">No sé</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="size">Tamaño</Label>
        <Select name="size" defaultValue={size ?? "unknown"}>
          <SelectTrigger id="size" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="small">Chico</SelectItem>
            <SelectItem value="medium">Mediano</SelectItem>
            <SelectItem value="large">Grande</SelectItem>
            <SelectItem value="unknown">No sé</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
