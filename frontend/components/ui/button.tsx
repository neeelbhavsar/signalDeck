import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-xl text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/50 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-gradient-to-r from-violet-600 to-violet-500 text-white shadow-[0_8px_30px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 hover:shadow-[0_12px_40px_rgba(139,92,246,0.4)] hover:brightness-110 active:translate-y-0",
        secondary: "border border-white/[0.08] bg-white/[0.04] text-violet-100 hover:bg-white/[0.08] hover:border-violet-400/20",
        ghost: "text-violet-300/70 hover:bg-white/[0.05] hover:text-violet-100",
        destructive: "bg-gradient-to-r from-red-600 to-rose-500 text-white shadow-[0_8px_30px_rgba(239,68,68,0.25)] hover:brightness-110",
        accent: "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-[0_8px_30px_rgba(245,158,11,0.25)] hover:-translate-y-0.5 hover:brightness-110"
      },
      size: {
        default: "h-11 px-5 py-2",
        sm: "h-9 rounded-lg px-3 text-xs",
        lg: "h-12 rounded-xl px-6",
        icon: "h-10 w-10"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, ...props }, ref) => (
  <button ref={ref} className={cn(buttonVariants({ variant, size, className }))} {...props} />
));
Button.displayName = "Button";

export { Button, buttonVariants };
