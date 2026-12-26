"use client";

import { useEffect, useRef, useState } from "react";

import { FORMS_ORIGIN } from "@/lib/site";

import styles from "./apply.module.css";

type FormMessage = { type?: unknown; height?: unknown };

// The form reports its height, so the page scrolls instead of the frame.
export function FormEmbed({ slug }: { slug: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    function onMessage(event: MessageEvent<FormMessage>) {
      if (event.origin !== FORMS_ORIGIN || event.source !== frame.current?.contentWindow) return;
      const { type, height: reported } = event.data ?? {};
      if (type === "aiesec-forms:resize" && typeof reported === "number" && reported > 100 && reported < 20_000) setHeight(Math.ceil(reported));
      if (type === "aiesec-forms:submitted") frame.current?.scrollIntoView({ block: "start" });
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    <iframe
      ref={frame}
      src={`${FORMS_ORIGIN}/embed/${slug}`}
      title="Application form"
      className={styles.embed}
      style={height ? { height } : undefined}
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}
