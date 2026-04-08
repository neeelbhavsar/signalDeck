import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "flex h-11 w-full rounded-xl border border-white/[0.08] bg-violet-950/40 px-4 py-2 text-sm text-white outline-none transition-all placeholder:text-violet-300/25 focus:border-violet-400/40 focus:ring-2 focus:ring-violet-500/15 focus:bg-violet-950/60",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";
