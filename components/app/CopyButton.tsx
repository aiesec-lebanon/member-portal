"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { buttonClass } from "@/components/ui/Button";

export function CopyButton({ text, label, copiedLabel }: { text: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    // Browsers may refuse; the text stays selectable by hand.
    if (!(await navigator.clipboard?.writeText(text).then(() => true, () => false))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button type="button" className={buttonClass({ variant: "ghost", size: "sm" })} onClick={copy} aria-label={copied ? copiedLabel : label}>
      {copied ? <Check className="ic" aria-hidden /> : <Copy className="ic" aria-hidden />}
      <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}
