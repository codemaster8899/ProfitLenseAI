import type { ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type TextFieldProps = {
  id: string;
  label: string;
  hint?: string;
  optional?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  inputMode?: "decimal" | "text";
  multiline?: boolean;
  maxLength?: number;
};

export function TextField({
  id,
  label,
  hint,
  optional,
  error,
  value,
  onChange,
  inputMode = "text",
  multiline = false,
  maxLength,
}: TextFieldProps) {
  const describedBy = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="grid gap-2">
      <Label htmlFor={id} className="flex items-center justify-between gap-3">
        <span>{label}</span>
        {optional ? (
          <span className="text-xs font-normal text-muted-foreground">{optional}</span>
        ) : null}
      </Label>
      {multiline ? (
        <Textarea
          id={id}
          data-testid={`field-${id}`}
          value={value}
          maxLength={maxLength}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy || undefined}
          className="min-h-28"
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <Input
          id={id}
          data-testid={`field-${id}`}
          value={value}
          inputMode={inputMode}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy || undefined}
          className="h-11"
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function FieldNote({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}
