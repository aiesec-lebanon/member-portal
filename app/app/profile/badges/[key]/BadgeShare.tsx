"use client";

import { Download, Share2 } from "lucide-react";
import Image from "next/image";
import { useState, useSyncExternalStore } from "react";

import { CopyButton } from "@/components/app/CopyButton";
import { buttonClass } from "@/components/ui/Button";

import s from "./share.module.css";

const subscribe = () => () => {};
const canShareFiles = () => typeof navigator.canShare === "function";

export function BadgeShare({ src, fileName, caption: suggested, label }: { src: string; fileName: string; caption: string; label: string }) {
  const [withName, setWithName] = useState(true);
  const [caption, setCaption] = useState(suggested);
  const [problem, setProblem] = useState<string | null>(null);
  const sharable = useSyncExternalStore(subscribe, canShareFiles, () => false);
  const image = withName ? src : `${src}?name=0`;

  const share = async () => {
    setProblem(null);
    try {
      const res = await fetch(image);
      if (!res.ok) throw new Error(String(res.status));
      const file = new File([await res.blob()], fileName, { type: "image/png" });
      if (!navigator.canShare({ files: [file] })) {
        setProblem("This browser can't share images. Download it instead.");
        return;
      }
      await navigator.share({ files: [file], text: caption });
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setProblem("The image couldn't be shared. Download it instead.");
    }
  };

  return (
    <div className={`card card-pad ${s.share}`}>
      <Image
        src={image}
        width={1080}
        height={1080}
        unoptimized
        priority
        className={s.post}
        alt={`${label} badge${withName ? " with your name" : ""}, and AIESEC in Lebanon`}
      />
      <div className={s.controls}>
        <div className="field">
          <label htmlFor="caption">Caption</label>
          <textarea id="caption" className="textarea" rows={3} maxLength={300} value={caption} onChange={(e) => setCaption(e.target.value)} />
          <div>
            <CopyButton text={caption} label="Copy the caption" copiedLabel="Caption copied" />
          </div>
        </div>
        <div className={s.toggle}>
          <div>
            <strong id="show-name">Show my name</strong>
            <p className="t-sm t-muted" id="show-name-hint">
              Turn off to share the badge alone.
            </p>
          </div>
          <button type="button" role="switch" className="switch" aria-checked={withName} aria-labelledby="show-name" aria-describedby="show-name-hint" onClick={() => setWithName(!withName)} />
        </div>
        <div className={s.actions}>
          {sharable && (
            <button type="button" className={buttonClass({})} onClick={share}>
              <Share2 className="ic" aria-hidden />
              Share
            </button>
          )}
          <a href={image} download={fileName} className={buttonClass({ variant: sharable ? "secondary" : "primary" })}>
            <Download className="ic" aria-hidden />
            Download image
          </a>
        </div>
        {problem && (
          <p role="alert" className="t-sm">
            {problem}
          </p>
        )}
        <p className="t-sm t-muted">
          {sharable ? "Share opens your device's list of apps, such as LinkedIn, Instagram or WhatsApp. The caption goes with it where the app allows." : "Download the image, then add it to a new post with the caption."}
        </p>
      </div>
    </div>
  );
}
