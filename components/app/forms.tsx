"use client";

import { CircleAlert } from "lucide-react";
import { createContext, type ReactNode, use, useActionState, useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

import { buttonClass } from "@/components/ui/Button";
import type { FormState } from "@/lib/forms";
import { cn } from "@/lib/utils";

const FormContext = createContext<{ state: FormState; prefix: string }>({ state: null, prefix: "f" });

// Names can hold spaces (ClickUp statuses); ids can't.
const fieldId = (prefix: string, name: string) => `${prefix}-${name.replace(/[^\w:-]/g, "_")}`;

type FormAction = (state: FormState, formData: FormData) => Promise<FormState>;

// Fields inside read their errors and typed values from here.
export function FormStateProvider({ state, children }: { state: FormState; children: ReactNode }) {
  const prefix = useId().replace(/[^\w-]/g, "");
  return <FormContext value={{ state, prefix }}>{children}</FormContext>;
}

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
      <FormStateProvider state={state}>{children}</FormStateProvider>
    </form>
  );
}

// Names each field to fix, with a link to it.
export function ErrorSummary({ title, labels }: { title: string; labels: Record<string, string> }) {
  const { state, prefix } = use(FormContext);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), [state]);
  const fields = Object.keys(state?.errors ?? {}).filter((name) => labels[name]);
  if (!state?.message && fields.length === 0) return null;
  return (
    <div className="alert alert-danger error-summary" role="alert" tabIndex={-1} ref={box}>
      <CircleAlert className="ic" aria-hidden />
      <div>
        <strong>{title}</strong>{" "}
        {fields.length > 0 ? (
          <>
            Fix {fields.length === 1 ? "1 field" : `${fields.length} fields`} and send it again:{" "}
            {fields.map((name, i) => (
              <span key={name}>
                {i > 0 && (i === fields.length - 1 ? " and " : ", ")}
                <a href={`#${fieldId(prefix, name)}`}>{labels[name].toLowerCase()}</a>
              </span>
            ))}
            . Your other answers are still here.
          </>
        ) : (
          state?.message
        )}
      </div>
    </div>
  );
}

type FieldProps = { name: string; label: string; hint?: string; className?: string };

function useField(name: string, hint?: string) {
  const { state, prefix } = use(FormContext);
  const id = fieldId(prefix, name);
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
  hideLabel,
  type = "text",
  ...extra
}: FieldProps & {
  value: string;
  max?: number;
  long?: boolean;
  required?: boolean;
  /** For a field whose row already names it, as in a table. */
  hideLabel?: boolean;
  type?: "text" | "email" | "date" | "tel" | "url" | "datetime-local" | "time" | "number" | "password";
  autoComplete?: string;
  inputMode?: "numeric" | "decimal" | "email" | "tel";
  placeholder?: string;
  step?: string;
  min?: string;
}) {
  const { id, error, typed, describedBy } = useField(name, hint);
  const props = {
    ...extra,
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
      <label htmlFor={id} className={hideLabel ? "sr-only" : undefined}>
        {label}
      </label>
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
  groups = [],
  required,
  hideLabel,
}: FieldProps & {
  value: string;
  options: { value: string; label: string }[];
  // Option groups follow the plain options.
  groups?: { label: string; options: { value: string; label: string }[] }[];
  required?: boolean;
  hideLabel?: boolean;
}) {
  const { id, error, typed, describedBy } = useField(name, hint);
  return (
    <div className={cn("field", error && "is-error", className)}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : undefined}>
        {label}
      </label>
      <select
        // React's form reset ignores a changed defaultValue on a select, so remount it.
        key={typed ?? value}
        className="select"
        id={id}
        name={name}
        defaultValue={typed ?? value}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        {groups.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <Message id={id} hint={hint} error={error} />
    </div>
  );
}

// One choice from a few, shown as buttons. The look comes from className.
export function ChoiceField({ name, label, hint, options, value, className }: FieldProps & { options: { value: string; label: string }[]; value?: string }) {
  const { id, error, typed, describedBy } = useField(name, hint);
  return (
    <fieldset className={cn("field", error && "is-error", className)} aria-describedby={describedBy}>
      <legend>{label}</legend>
      <div>
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} value={o.value} defaultChecked={(typed ?? value) === o.value} required />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      <Message id={id} hint={hint} error={error} />
    </fieldset>
  );
}

export function CheckField({ name, label, checked }: { name: string; label: ReactNode; checked: boolean }) {
  const { state } = use(FormContext);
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

// A group of fields, named on the left with an optional hint.
export function FormSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const id = useId();
  return (
    <div className="form-section" role="group" aria-labelledby={id}>
      <div>
        <h2 id={id}>{title}</h2>
        {hint && <p>{hint}</p>}
      </div>
      <div className="fields">{children}</div>
    </div>
  );
}

export function SaveButton({ children, busy, size = "md" }: { children: ReactNode; busy?: ReactNode; size?: "md" | "lg" }) {
  const { pending } = useFormStatus();
  return (
    <button className={buttonClass({ variant: "primary", size })} type="submit" disabled={pending}>
      {pending && busy ? busy : children}
    </button>
  );
}

const SHRINK_ABOVE = 1024 * 1024;

// Big photos shrink in the browser so they fit the upload limit; the server re-encodes every image anyway.
async function shrink(file: File, maxSide: number): Promise<File> {
  if (file.type === "image/gif") return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= SHRINK_ABOVE) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
  return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: blob.type }) : file;
}

export function ImageField({ name, label, hint, maxBytes, maxSide }: FieldProps & { maxBytes: number; maxSide: number }) {
  const { id, error } = useField(name, hint);
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const clear = () => {
    if (input.current) input.current.value = "";
    setPreview(null);
  };
  const pick = async () => {
    const file = input.current?.files?.[0];
    setProblem(null);
    if (!file) return setPreview(null);
    const chosen = await shrink(file, maxSide).catch(() => file);
    if (chosen.size > maxBytes) {
      clear();
      return setProblem(`This image is over ${Math.round(maxBytes / 1024 / 1024)} MB. Try a smaller one.`);
    }
    if (chosen !== file && input.current) {
      const files = new DataTransfer();
      files.items.add(chosen);
      input.current.files = files.files;
    }
    setPreview(URL.createObjectURL(chosen));
  };
  const shown = problem ?? error;
  const describedBy = [hint && `${id}-hint`, shown && `${id}-error`].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("field", shown && "is-error")}>
      <label htmlFor={id}>{label}</label>
      <input
        ref={input}
        id={id}
        name={name}
        type="file"
        className="input"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={pick}
        aria-invalid={shown ? true : undefined}
        aria-describedby={describedBy}
      />
      <Message id={id} hint={hint} error={shown ?? undefined} />
      {preview && (
        <div className="image-preview">
          {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the picked file */}
          <img src={preview} alt="The image you picked" />
          <button type="button" className={buttonClass({ variant: "ghost", size: "sm" })} onClick={clear}>
            Remove image
          </button>
        </div>
      )}
    </div>
  );
}
