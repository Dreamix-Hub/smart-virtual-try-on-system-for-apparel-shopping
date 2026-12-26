import { cn } from "@/lib/utils";

/**
 * Image frame with an arched top, a nod to Mughal arches. Use for product
 * and try-on imagery; drop a next/image inside once photography exists.
 */
export function ArchFrame({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-t-[999px] rounded-b-2xl bg-secondary",
        className,
      )}
    >
      {children}
    </div>
  );
}
