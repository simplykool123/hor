import { cn } from "@/lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

export function Textarea({ className, ...props }: TextareaProps) {
  return (
    <textarea
      className={cn(
        "flex min-h-[80px] w-full rounded-lg border border-heer-lavender-dark bg-white px-3 py-2 text-sm text-heer-text font-body placeholder:text-heer-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-heer-violet focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-none",
        className
      )}
      {...props}
    />
  );
}
