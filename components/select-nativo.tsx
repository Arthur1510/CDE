import { cn } from "@/lib/utils";

/** <select> nativo com o mesmo visual dos inputs (funciona em forms sem JavaScript). */
export function SelectNativo({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-sm",
        className,
      )}
      {...props}
    />
  );
}
