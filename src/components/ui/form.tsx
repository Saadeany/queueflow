"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { Check, ChevronDown, Eye, EyeOff, Search, X } from "lucide-react";
import { cn } from "@/lib/cn";

interface FieldProps {
  label?: string;
  hint?: string;
  error?: string;
}

function Shell({ id, label, hint, error, required, children }: FieldProps & { id: string; required?: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-fg">
          {label}
          {required && <span aria-hidden="true" className="text-error"> *</span>}
        </label>
      )}
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      <p id={`${id}-err`} role={error ? "alert" : undefined} className={cn("text-xs text-error-fg", !error && "hidden")}>
        {error}
      </p>
    </div>
  );
}

const control =
  "w-full min-h-11 rounded-lg border bg-surface px-3.5 text-[15px] text-fg placeholder:text-muted/80 shadow-card transition-colors hover:border-muted/60 focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-neutral-soft disabled:opacity-60";

function aria(id: string, error?: string, hint?: string) {
  return { "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-err` : hint ? `${id}-hint` : undefined } as const;
}

export function Input({ label, hint, error, className, id, required, ...props }: ComponentProps<"input"> & FieldProps) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Shell id={fid} label={label} hint={hint} error={error} required={required}>
      <input id={fid} required={required} className={cn(control, error ? "border-error" : "border-line-strong", className)} {...aria(fid, error, hint)} {...props} />
    </Shell>
  );
}

export function PasswordInput({ label, hint, error, className, id, required, ...props }: Omit<ComponentProps<"input">, "type"> & FieldProps) {
  const auto = useId();
  const fid = id ?? auto;
  const [show, setShow] = useState(false);
  return (
    <Shell id={fid} label={label} hint={hint} error={error} required={required}>
      <div className="relative">
        <input
          id={fid}
          type={show ? "text" : "password"}
          className={cn(control, "pr-12", error ? "border-error" : "border-line-strong", className)}
          {...aria(fid, error, hint)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          className="absolute right-1 top-1/2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:text-fg"
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </Shell>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search",
  label = "Search",
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  label?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)} role="search">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        type="search"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(control, "border-line-strong pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden")}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-1 top-1/2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:text-fg"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

export interface Option {
  value: string;
  label: string;
  disabled?: boolean;
}

export function Select({
  label,
  hint,
  error,
  options,
  className,
  id,
  required,
  ...props
}: Omit<ComponentProps<"select">, "children"> & FieldProps & { options: Option[] }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Shell id={fid} label={label} hint={hint} error={error} required={required}>
      <div className="relative">
        <select id={fid} className={cn(control, "appearance-none pr-10", error ? "border-error" : "border-line-strong", className)} {...aria(fid, error, hint)} {...props}>
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      </div>
    </Shell>
  );
}

export function Textarea({ label, hint, error, className, id, ...props }: ComponentProps<"textarea"> & FieldProps) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Shell id={fid} label={label} hint={hint} error={error}>
      <textarea id={fid} rows={3} className={cn(control, "py-2.5", error ? "border-error" : "border-line-strong", className)} {...aria(fid, error, hint)} {...props} />
    </Shell>
  );
}

export function DatePicker({ label, hint, error, className, id, ...props }: Omit<ComponentProps<"input">, "type"> & FieldProps) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Shell id={fid} label={label} hint={hint} error={error}>
      <input id={fid} type="date" className={cn(control, error ? "border-error" : "border-line-strong", className)} {...aria(fid, error, hint)} {...props} />
    </Shell>
  );
}

export function Checkbox({
  label,
  description,
  className,
  id,
  ...props
}: Omit<ComponentProps<"input">, "type"> & { label: ReactNode; description?: string }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <span className="relative mt-0.5 inline-flex size-5 shrink-0">
        <input id={fid} type="checkbox" className="peer size-5 cursor-pointer appearance-none rounded-md border border-line-strong bg-surface checked:border-primary checked:bg-primary disabled:opacity-50" {...props} />
        <Check className="pointer-events-none absolute inset-0 m-auto size-3.5 text-primary-fg opacity-0 peer-checked:opacity-100" strokeWidth={3} aria-hidden="true" />
      </span>
      <label htmlFor={fid} className="cursor-pointer text-sm leading-5 text-fg">
        {label}
        {description && <span className="mt-0.5 block text-xs text-muted">{description}</span>}
      </label>
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <div>
        <p id={id} className="text-sm font-medium text-fg">{label}</p>
        {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="group relative inline-flex h-11 w-14 shrink-0 items-center justify-center disabled:opacity-50"
      >
        <span className={cn("h-6 w-11 rounded-full transition-colors", checked ? "bg-primary" : "bg-line-strong")} />
        <span className={cn("absolute left-[10px] top-1/2 size-5 -translate-y-1/2 rounded-full bg-white shadow transition-transform", checked && "translate-x-5")} />
      </button>
    </div>
  );
}

export function RadioGroup<T extends string>({
  legend,
  name,
  value,
  onChange,
  options,
  columns = 1,
}: {
  legend: string;
  name: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; description?: string }[];
  columns?: 1 | 2 | 3;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-fg">{legend}</legend>
      <div className={cn("grid gap-2", columns === 2 && "sm:grid-cols-2", columns === 3 && "sm:grid-cols-3")}>
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border bg-surface p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary",
              value === o.value ? "border-primary bg-primary-soft" : "border-line-strong hover:bg-neutral-soft",
            )}
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="mt-0.5 size-4 accent-[var(--primary)]" />
            <span className="text-sm text-fg">
              {o.label}
              {o.description && <span className="mt-0.5 block text-xs text-muted">{o.description}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
