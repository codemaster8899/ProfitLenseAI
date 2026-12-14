import { cn } from "cn";

type Option = {
  id: string;
  label: string;
  testId: string;
};

type ChoiceGridProps = {
  name: string;
  legend: string;
  value: string;
  options: Option[];
  onChange: (id: string) => void;
  columns?: string;
};

export function ChoiceGrid({ name, legend, value, options, onChange, columns }: ChoiceGridProps) {
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-medium">{legend}</legend>
      <div className={cn("grid gap-2", columns ?? "sm:grid-cols-2")}>
        {options.map((option) => {
          const selected = value === option.id;
          return (
            <label
              key={option.id}
              data-testid={option.testId}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 text-sm transition-colors",
                selected
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border bg-card hover:border-primary/40",
              )}
            >
              <input
                type="radio"
                className="size-4 accent-primary"
                name={name}
                value={option.id}
                checked={selected}
                onChange={() => onChange(option.id)}
              />
              <span>{option.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
