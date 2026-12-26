"use client";

import { buttonClass } from "@/components/ui/Button";

// Most people come, so start everyone not yet marked as present.
export function MarkAllPresent() {
  return (
    <button
      type="button"
      className={buttonClass({ variant: "ghost", size: "sm" })}
      onClick={(e) => {
        const form = e.currentTarget.form;
        for (const group of form?.querySelectorAll("fieldset[data-person]") ?? []) {
          if (!group.querySelector("input:checked")) group.querySelector<HTMLInputElement>("input[value='PRESENT']")!.checked = true;
        }
      }}
    >
      Everyone else present
    </button>
  );
}
