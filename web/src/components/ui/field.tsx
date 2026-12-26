"use client";

import * as React from "react";
import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Field wires a label, a control, a hint and an error together:
 * ids, aria-describedby and aria-invalid are set for you.
 *
 *   <Field error={errors.email}>
 *     <Label>Email</Label>
 *     <Input type="email" />
 *     <FieldHint>We never share it.</FieldHint>
 *     <FieldError />
 *   </Field>
 */
type FieldContextValue = {
  id: string;
  hintId: string;
  errorId: string;
  error?: string;
  hasHint: boolean;
  setHasHint: (v: boolean) => void;
};

const FieldContext = React.createContext<FieldContextValue | null>(null);

export function useField() {
  return React.useContext(FieldContext);
}

export interface FieldProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Error message; when set, the control is marked invalid and the message is shown. */
  error?: string;
  /** Override the generated control id. */
  id?: string;
}

export function Field({ error, id, className, children, ...props }: FieldProps) {
  const autoId = React.useId();
  const controlId = id ?? `field-${autoId}`;
  const [hasHint, setHasHint] = React.useState(false);
  const value = React.useMemo(
    () => ({
      id: controlId,
      hintId: `${controlId}-hint`,
      errorId: `${controlId}-error`,
      error,
      hasHint,
      setHasHint,
    }),
    [controlId, error, hasHint],
  );

  return (
    <FieldContext.Provider value={value}>
      <div className={cn("flex flex-col gap-2", className)} {...props}>
        {children}
      </div>
    </FieldContext.Provider>
  );
}

/** Props a form control spreads to join the surrounding Field (if any). */
export function useFieldControlProps(props: {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: React.AriaAttributes["aria-invalid"];
}) {
  const field = useField();
  if (!field) return props;
  const describedBy = [
    props["aria-describedby"],
    field.hasHint ? field.hintId : undefined,
    field.error ? field.errorId : undefined,
  ]
    .filter(Boolean)
    .join(" ");
  return {
    id: props.id ?? field.id,
    "aria-describedby": describedBy || undefined,
    "aria-invalid": props["aria-invalid"] ?? (field.error ? true : undefined),
  };
}

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement> & { optional?: boolean }
>(({ className, htmlFor, optional, children, ...props }, ref) => {
  const field = useField();
  return (
    <label
      ref={ref}
      htmlFor={htmlFor ?? field?.id}
      className={cn("text-sm font-medium text-foreground", className)}
      {...props}
    >
      {children}
      {optional && (
        <span className="ml-1.5 font-normal text-muted-foreground">
          (optional)
        </span>
      )}
    </label>
  );
});
Label.displayName = "Label";

export function FieldHint({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  const field = useField();
  const setHasHint = field?.setHasHint;
  React.useEffect(() => {
    setHasHint?.(true);
    return () => setHasHint?.(false);
  }, [setHasHint]);
  return (
    <p
      id={field?.hintId}
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

/** Shows the Field's error (or its own children). Renders nothing when there is no error. */
export function FieldError({
  className,
  children,
  id,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  const field = useField();
  const message = children ?? field?.error;
  if (!message) return null;
  return (
    <p
      id={id ?? field?.errorId}
      className={cn(
        "flex items-start gap-1.5 text-sm font-medium text-danger",
        className,
      )}
      {...props}
    >
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{message}</span>
    </p>
  );
}
