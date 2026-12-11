import Link from "next/link";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

type Look = {
  variant?: "primary" | "secondary" | "ghost" | "ink" | "on-brand";
  size?: "sm" | "md" | "lg";
  icon?: boolean;
};

export function buttonClass({ variant = "primary", size = "md", icon = false }: Look, className?: string) {
  return cn("btn", `btn-${variant}`, size !== "md" && `btn-${size}`, icon && "btn-icon", className);
}

export function Button({ variant, size, icon, className, type = "button", ...props }: ComponentProps<"button"> & Look) {
  return <button type={type} className={buttonClass({ variant, size, icon }, className)} {...props} />;
}

export function ButtonLink({ variant, size, icon, className, ...props }: ComponentProps<typeof Link> & Look) {
  return <Link className={buttonClass({ variant, size, icon }, className)} {...props} />;
}
