import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-accent font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "bg-heer-violet text-white",
        secondary: "bg-heer-lavender text-heer-violet",
        outline: "border border-heer-lavender-dark text-heer-violet bg-transparent",
        gold: "bg-amber-100 text-heer-gold border border-amber-200",
        green: "bg-emerald-100 text-emerald-700 border border-emerald-200",
        muted: "bg-gray-100 text-heer-muted",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
