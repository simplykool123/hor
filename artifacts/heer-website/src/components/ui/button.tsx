import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-accent font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-heer-violet focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-heer-violet text-white hover:bg-heer-violet-dark",
        destructive: "bg-red-600 text-white hover:bg-red-700",
        outline: "border border-heer-lavender-dark bg-transparent text-heer-violet hover:bg-heer-lavender",
        secondary: "bg-heer-lavender text-heer-violet hover:bg-heer-lavender-dark",
        ghost: "hover:bg-heer-lavender text-heer-text",
        link: "text-heer-violet underline-offset-4 hover:underline",
        gold: "bg-heer-gold text-white hover:bg-heer-gold-light",
        whatsapp: "bg-[#25D366] text-white hover:bg-[#1ebe5d]",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-12 px-8 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp className={cn(buttonVariants({ variant, size, className }))} {...props} />
  );
}

export { buttonVariants };
