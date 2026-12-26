"use client";

import { Moon } from "lucide-react";

import { buttonClass } from "@/components/ui/Button";

function toggleTheme() {
  const root = document.documentElement;
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  try {
    localStorage.setItem("theme", next);
  } catch {
    // Storage can be blocked; the switch still applies to this page.
  }
}

export function ThemeToggle({ className }: { className?: string }) {
  return (
    <button
      type="button"
      className={buttonClass({ variant: "ghost", size: "sm", icon: true }, className)}
      aria-label="Switch light or dark mode"
      onClick={toggleTheme}
    >
      <Moon className="ic" aria-hidden />
    </button>
  );
}
