import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Spinner } from "./spinner";

// Structure adapted from shadcn/ui's Button (via 21st.dev "Classic Header with Sheet Menu"),
// restyled to SENEXA tokens and extended with a loading state.
export const buttonVariants = cva(
  [
    "relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap",
    "font-sans font-medium tracking-wide",
    "transition-[background-color,color,border-color,box-shadow] duration-200 ease-out-soft",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    "cursor-pointer disabled:cursor-not-allowed disabled:not-aria-busy:opacity-50 aria-busy:cursor-wait",
    "aria-disabled:pointer-events-none aria-disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary:
          "bg-primary text-primary-foreground shadow-xs not-disabled:hover:bg-primary-hover",
        accent:
          "bg-accent text-accent-foreground shadow-xs not-disabled:hover:bg-accent-hover",
        // Destructive confirmations only ("Delete for good"), never a first click.
        danger: "bg-danger text-accent-foreground shadow-xs not-disabled:hover:bg-danger/90",
        secondary:
          "border border-border-strong bg-transparent text-foreground not-disabled:hover:bg-secondary",
        ghost: "text-foreground not-disabled:hover:bg-muted",
        link: "h-auto px-0 text-accent underline decoration-1 underline-offset-4 hover:text-accent-hover hover:decoration-2",
      },
      size: {
        sm: "h-10 rounded-full px-4 text-sm",
        md: "h-11 rounded-full px-6 text-sm",
        lg: "h-13 rounded-full px-8 text-base",
        icon: "size-11 rounded-full",
      },
    },
    compoundVariants: [{ variant: "link", className: "h-auto px-0" }],
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Render the child element (e.g. a Next.js <Link>) with button styles. */
  asChild?: boolean;
  /** Shows a spinner, disables the button and announces "busy" to screen readers. */
  loading?: boolean;
  /** Visually hidden text read while loading. Defaults to "Loading". */
  loadingLabel?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading = false,
      loadingLabel = "Loading",
      disabled,
      children,
      type,
      ...props
    },
    ref,
  ) => {
    const classes = cn(buttonVariants({ variant, size }), className);

    if (asChild) {
      return (
        <Slot ref={ref} className={classes} {...props}>
          {children}
        </Slot>
      );
    }

    return (
      <button
        ref={ref}
        type={type ?? "button"}
        className={classes}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading && (
          <span className="absolute inset-0 flex items-center justify-center">
            <Spinner />
            <span className="sr-only">{loadingLabel}</span>
          </span>
        )}
        {/* Keep the label in the layout while loading so the width doesn't jump. */}
        <span
          className={cn("inline-flex items-center gap-2", loading && "invisible")}
          aria-hidden={loading || undefined}
        >
          {children}
        </span>
      </button>
    );
  },
);
Button.displayName = "Button";
