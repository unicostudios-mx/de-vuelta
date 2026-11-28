"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

type ButtonProps = React.ComponentProps<typeof Button>;

function Submit({ children, ...props }: ButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" disabled={pending} {...props}>
      {children}
    </Button>
  );
}

/**
 * Botón que dispara una Server Action ya ligada (`fn.bind(null, id, …)`).
 * Con `confirmText`, pregunta antes — para pasos que no tienen vuelta
 * atrás, como registrar una adopción.
 */
export function ConfirmActionButton({
  action,
  confirmText,
  children,
  ...buttonProps
}: {
  action: () => Promise<void>;
  confirmText?: string;
} & ButtonProps) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (confirmText && !confirm(confirmText)) e.preventDefault();
      }}
    >
      <Submit {...buttonProps}>{children}</Submit>
    </form>
  );
}
