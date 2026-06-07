import * as React from "react";
import { cn } from "@/lib/utils";

interface Props
  extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export function Input({
  className,
  error,
  ...props
}: Props) {
  return (
    <input
      className={cn(
        "h-12 w-full rounded-xl border px-4 outline-none transition-all",

        error
          ? "border-red-500"
          : "border-slate-200 focus:border-primary",

        className
      )}
      aria-invalid={error}
      {...props}
    />
  );
}