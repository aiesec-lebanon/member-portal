"use client";

import { CircleAlert } from "lucide-react";
import { createContext, type ReactNode, use, useActionState, useId } from "react";
import { useFormStatus } from "react-dom";

import { buttonClass } from "@/components/ui/Button";
import type { FormState } from "@/lib/forms";
import { cn } from "@/lib/utils";

const FormContext = createContext<FormState>(null);

type FormAction = (state: FormState, formData: FormData) => Promise<FormState>;

// A form whose server action can send back per-field errors. What was typed survives a failed save.
export function ActionForm({ action, children, className }: { action: FormAction; children: ReactNode; className?: string }) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className={className} noValidate>
      {state?.message && (
        <div className="alert alert-danger" role="alert">
          <CircleAlert className="ic" aria-hidden />
          <p>{state.message}</p>
        </div>
      )}
      <FormContext value={state}>{children}</FormContext>
    </form>
  );
}

type FieldProps = { name: string; label: string; hint?: string; className?: string };

function useField(name: string, hint?: string) {
  const state = use(FormContext);
  const id = useId();
  const error = state?.errors[name];
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return { id, error, typed: state?.values[name], describedBy };
}

function Message({ id, hint, error }: { id: string; hint?: string; error?: string }) {
  return (
    <>
      {hint && (
        <span className="hint" id={`${id}-hint`}>
          {hint}
        </span>
      )}
      {error && (
        <span className="error" id={`${id}-error`}>
          <CircleAlert className="ic" aria-hidden />
          {error}
        </span>
      )}
    </>
  );
}

export function TextField({
  name,
  label,
  hint,
  className,
  value,
  max,
  long,
  required,
  type = "text",
}: FieldProps & { value: string; max?: number; long?: boolean; required?: boolean; type?: "text" | "email" | "date" }) {
  const { id, error, typed, describedBy } = useField(name, hint);
  const props = {
    id,
    name,
    defaultValue: typed ?? value,
    maxLength: max,
    required,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
  };
  return (
    <div className={cn("field", error && "is-error", className)}>
      <label htmlFor={id}>{label}</label>
      {long ? <textarea className="textarea" rows={4} {...props} /> : <input className="input" type={type} {...props} />}
      <Message id={id} hint={hint} error={error} />
    </div>
  );
}

export function SelectField({
  name,
  label,
  hint,
  className,
  value,
  options,
}: FieldProps & { value: string; options: { value: string; label: string }[] }) {
  const { id, error, typed, describedBy } = useField(name, hint);
  return (
    <div className={cn("field", error && "is-error", className)}>
      <label htmlFor={id}>{label}</label>
      <select className="select" id={id} name={name} defaultValue={typed ?? value} aria-invalid={error ? true : undefined} aria-describedby={describedBy}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Message id={id} hint={hint} error={error} />
    </div>
  );
}

export function CheckField({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  const state = use(FormContext);
  const { id, error, describedBy } = useField(name);
  const defaultChecked = state ? state.values[name] === "on" : checked;
  return (
    <div className={cn("field", error && "is-error")}>
      <label className="check" htmlFor={id}>
        <input type="checkbox" id={id} name={name} defaultChecked={defaultChecked} aria-invalid={error ? true : undefined} aria-describedby={describedBy} />
        <span>{label}</span>
      </label>
      <Message id={id} error={error} />
    </div>
  );
}

// Two submit buttons: the one pressed decides whether the entry shows on the site.
export function PublishButtons() {
  const { pending } = useFormStatus();
  return (
    <>
      <button className={buttonClass({ variant: "primary" })} type="submit" name="intent" value="publish" disabled={pending}>
        Save and publish
      </button>
      <button className={buttonClass({ variant: "secondary" })} type="submit" name="intent" value="draft" disabled={pending}>
        Save as draft
      </button>
    </>
  );
}

export function SaveButton({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button className={buttonClass({ variant: "primary" })} type="submit" disabled={pending}>
      {children}
    </button>
  );
}
