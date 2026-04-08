import * as React from "react";
import { cn } from "@/lib/utils";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "min-h-[120px] w-full rounded-2xl border border-white/[0.08] bg-violet-950/40 px-4 py-3 text-sm text-white outline-none transition-all placeholder:text-violet-300/25 focus:border-violet-400/40 focus:ring-2 focus:ring-violet-500/15 focus:bg-violet-950/60",
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = "Textarea";
