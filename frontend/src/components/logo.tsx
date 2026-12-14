import { cn } from "cn";

type LogoProps = {
  className?: string;
};

export function Logo({ className }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 36 36" aria-hidden="true" className="size-9 shrink-0">
        <rect width="36" height="36" rx="10" className="fill-primary" />
        <path
          d="M8 24.5V16h3.2v8.5H8Zm5.4 0V12.2h3.2V24.5h-3.2Zm5.4 0V14.4H22V24.5h-3.2Z"
          className="fill-primary-foreground"
        />
        <circle
          cx="24.2"
          cy="14.2"
          r="5.2"
          className="fill-none stroke-primary-foreground"
          strokeWidth="1.7"
        />
        <path
          d="M28 18.2 31.2 21.6"
          className="stroke-primary-foreground"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
      <span className="text-sm font-semibold tracking-tight">ProfitLens AI</span>
    </span>
  );
}
