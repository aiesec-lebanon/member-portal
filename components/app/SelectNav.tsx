"use client";

import { useRouter } from "next/navigation";

// A select that opens the page its option points to, such as another round or committee.
export function SelectNav({ label, value, options }: { label: string; value: string; options: { href: string; label: string }[] }) {
  const router = useRouter();
  return (
    <label>
      <span className="sr-only">{label}</span>
      <select className="select" value={value} onChange={(e) => router.push(e.target.value)}>
        {options.map((o) => (
          <option key={o.href} value={o.href}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
