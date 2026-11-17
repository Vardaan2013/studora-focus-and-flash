import { cn } from "@/lib/utils";

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <span className="relative flex size-9 items-center justify-center rounded-xl bg-gradient-electric shadow-glow">
        <svg viewBox="0 0 24 24" className="size-5 text-electric-foreground" fill="none" aria-hidden="true">
          <path d="M4 7.5 12 4l8 3.5-8 3.5-8-3.5Z" fill="currentColor" />
          <path d="M7 10v4.5c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M20 7.5V13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </span>
      <span
        className={cn(
          "font-display text-lg font-extrabold tracking-[0.14em]",
          light ? "text-navy-foreground" : "text-foreground",
        )}
      >
        STUDORA
      </span>
    </span>
  );
}
