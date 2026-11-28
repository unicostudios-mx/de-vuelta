import { cn } from "@/lib/utils";
import { RESCUE_STATUS_LABELS } from "@/lib/labels";

// Sin rojo a propósito: el rojo de urgencia es exclusivo de "Perdido"
// activo (docs/brand.md).
const STATUS_STYLES: Record<string, string> = {
  open: "border border-primary text-primary",
  in_progress: "bg-primary text-primary-foreground",
  resolved: "bg-success text-white",
  closed: "bg-muted text-muted-foreground",
};

export function RescueStatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
        STATUS_STYLES[status] ?? STATUS_STYLES.closed
      )}
    >
      {RESCUE_STATUS_LABELS[status] ?? status}
    </span>
  );
}
