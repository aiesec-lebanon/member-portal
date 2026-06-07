import * as React from "react";
import { cn } from "@/lib/utils";

interface Props
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
}

export function Select({
  className,
  error,
  children,
  ...props
}: Props) {
  return (
    <select
      className={cn(
        "h-12 w-full rounded-xl border px-4",

        error
          ? "border-red-500"
          : "border-slate-200 focus:border-primary",

        className
      )}
      aria-invalid={error}
      {...props}
    >
      {children}
    </select>
  );
}