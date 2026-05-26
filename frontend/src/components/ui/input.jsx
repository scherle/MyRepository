import * as React from "react";
import { cn } from "../../lib/utils";

const Input = React.forwardRef(({ className, type, ...props }, ref) => (
  <input
    type={type}
    ref={ref}
    className={cn(
      "flex h-11 w-full rounded-xl bg-black/40 border border-white/10 px-4 py-2 text-sm text-white placeholder:text-zinc-500",
      "focus:outline-none focus:border-brand-secondary focus:ring-1 focus:ring-brand-secondary transition-all",
      "disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";
export { Input };
