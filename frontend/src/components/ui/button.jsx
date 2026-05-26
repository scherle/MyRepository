import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "../../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-full text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-brand-primary text-white shadow-[0_0_15px_rgba(255,16,122,0.4)] hover:bg-brand-primaryHover hover:shadow-[0_0_28px_rgba(255,16,122,0.8)]",
        secondary:
          "bg-transparent border border-brand-secondary text-brand-secondary hover:bg-brand-secondary/10 hover:shadow-[0_0_18px_rgba(0,240,255,0.4)]",
        ghost: "bg-transparent text-zinc-300 hover:text-white hover:bg-white/5",
        outline:
          "border border-white/15 bg-transparent text-white hover:bg-white/5",
        destructive: "bg-brand-error text-white hover:bg-red-500",
      },
      size: {
        default: "h-11 px-6 py-2",
        sm: "h-9 px-4 text-xs",
        lg: "h-12 px-8 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

const Button = React.forwardRef(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      ref={ref}
      {...props}
    />
  );
});
Button.displayName = "Button";
export { Button, buttonVariants };
