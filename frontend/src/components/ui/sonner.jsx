import { Toaster as Sonner, toast } from "sonner";

const Toaster = ({ ...props }) => (
  <Sonner
    theme="dark"
    position="top-center"
    toastOptions={{
      classNames: {
        toast:
          "group toast group-[.toaster]:bg-bg-secondary group-[.toaster]:text-white group-[.toaster]:border-white/10 group-[.toaster]:shadow-lg rounded-2xl",
        description: "group-[.toast]:text-zinc-400",
        actionButton:
          "group-[.toast]:bg-brand-primary group-[.toast]:text-white",
        cancelButton: "group-[.toast]:bg-white/5 group-[.toast]:text-zinc-300",
      },
    }}
    {...props}
  />
);

export { Toaster, toast };
