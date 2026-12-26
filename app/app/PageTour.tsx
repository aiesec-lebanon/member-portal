"use client";

import { CircleHelp } from "lucide-react";
import { usePathname } from "next/navigation";
import { createContext, type CSSProperties, type ReactNode, use, useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Button, buttonClass } from "@/components/ui/Button";
import { type Tour, type TourStep, tourFor } from "@/lib/tours";

import { tourSeenAction } from "./actions";
import s from "./tour.module.css";

const TourContext = createContext<(() => void) | null>(null);

const visible = (el: Element) => el.getClientRects().length > 0;
const find = (selector: string) => [...document.querySelectorAll(selector)].find(visible) ?? null;

const REOPEN: TourStep = { target: "[data-tour-button]", title: "See it again", body: "Every page has its own tour. Open it from here whenever you need it." };

type Shown = { path: string; steps: TourStep[] };

// Starts a page's tour the first time someone opens that page, and lets the tour button replay it.
export function TourProvider({ seen, record, children }: { seen: string[]; record: boolean; children: ReactNode }) {
  const pathname = usePathname();
  const tour = tourFor(pathname);
  const seenRef = useRef(new Set(seen));
  const [shown, setShown] = useState<Shown | null>(null);

  const open = useCallback(
    (t: Tour, path: string, first: boolean) => {
      const steps = t.steps.filter((step) => !step.target || find(step.target));
      if (first && seenRef.current.size === 0 && find(REOPEN.target!)) steps.push(REOPEN);
      if (steps.length === 0 || (first && !steps.some((step) => step.target))) return false;
      setShown({ path, steps });
      return true;
    },
    [],
  );

  useEffect(() => {
    // Automated browsers, such as tests and crawlers, don't get tours on their own.
    if (!tour || !record || seenRef.current.has(tour.path) || navigator.webdriver) return;
    let timer = 0;
    const since = performance.now();
    // Waits for the page's heading, and for the cookie banner to be answered.
    const attempt = () => {
      const loading = !document.querySelector("#main h1") && performance.now() - since < 4000;
      if (loading || document.querySelector("[aria-labelledby='cookie-title']")) {
        timer = window.setTimeout(attempt, 200);
        return;
      }
      if (seenRef.current.has(tour.path) || !open(tour, pathname, true)) return;
      seenRef.current.add(tour.path);
      tourSeenAction(tour.path).catch(() => {});
    };
    timer = window.setTimeout(attempt, 400);
    return () => window.clearTimeout(timer);
  }, [tour, record, pathname, open]);

  const active = shown?.path === pathname ? shown : null;
  return (
    <TourContext value={tour ? () => open(tour, pathname, false) : null}>
      {children}
      {active && <TourOverlay key={active.path} steps={active.steps} onClose={() => setShown(null)} />}
    </TourContext>
  );
}

export function TourButton() {
  const start = use(TourContext);
  if (!start) return null;
  return (
    <button type="button" className={buttonClass({ variant: "ghost", size: "sm", icon: true }, "tour-button")} aria-label="Tour this page" data-tour-button onClick={start}>
      <CircleHelp className="ic" aria-hidden />
    </button>
  );
}

type Box = { top: number; left: number; width: number; height: number };
type View = { box: Box | null; w: number; h: number; vw: number; vh: number };

const GAP = 14;
const EDGE = 12;
const PAD = 6;
const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), Math.max(min, max));

// Below the highlight if it fits, else above, else beside it, else at the foot of the screen. Phones dock it at the bottom.
function place({ box, w, h, vw, vh }: View): CSSProperties | undefined {
  if (vw < 640) return undefined;
  if (!box) return { top: (vh - h) / 2, left: (vw - w) / 2 };
  const left = clamp(box.left + box.width / 2 - w / 2, EDGE, vw - w - EDGE);
  const bottom = box.top + box.height + PAD;
  if (bottom + GAP + h <= vh - EDGE) return { top: bottom + GAP, left };
  if (box.top - PAD - GAP - h >= EDGE) return { top: box.top - PAD - GAP - h, left };
  const top = clamp(box.top, EDGE, vh - h - EDGE);
  if (box.left + box.width + PAD + GAP + w <= vw - EDGE) return { top, left: box.left + box.width + PAD + GAP };
  if (box.left - PAD - GAP - w >= EDGE) return { top, left: box.left - PAD - GAP - w };
  return { top: vh - h - EDGE, left };
}

const sameView = (a: View | null, b: View) =>
  !!a && a.w === b.w && a.h === b.h && a.vw === b.vw && a.vh === b.vh && JSON.stringify(a.box) === JSON.stringify(b.box);

function bringIntoView(el: Element, cardHeight: number) {
  const r = el.getBoundingClientRect();
  const top = 76;
  const bottom = innerHeight - (innerWidth < 640 ? cardHeight + 2 * EDGE : EDGE);
  if (r.top >= top && r.bottom <= bottom) return;
  const by = r.height > bottom - top ? r.top - top : r.top - top - (bottom - top - r.height) / 2;
  scrollBy({ top: by, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

function TourOverlay({ steps, onClose }: { steps: TourStep[]; onClose: () => void }) {
  const [at, setAt] = useState(0);
  const [view, setView] = useState<View | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const id = useId();
  const step = steps[at];
  const last = at === steps.length - 1;
  const next = useCallback(() => setAt((i) => Math.min(i + 1, steps.length - 1)), [steps.length]);
  const back = useCallback(() => setAt((i) => Math.max(i - 1, 0)), []);

  useEffect(() => {
    const returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const others = [...document.body.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el !== layer.current && !el.inert);
    for (const el of others) el.inert = true;
    return () => {
      for (const el of others) el.inert = false;
      returnTo?.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") back();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, next, back]);

  useEffect(() => {
    const el = step.target ? find(step.target) : null;
    if (el) bringIntoView(el, card.current?.offsetHeight ?? 220);
    card.current?.focus({ preventScroll: true });
    let frame = 0;
    const track = () => {
      const r = el?.getBoundingClientRect();
      const measured: View = {
        box: r ? { top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) } : null,
        w: card.current?.offsetWidth ?? 0,
        h: card.current?.offsetHeight ?? 0,
        vw: innerWidth,
        vh: innerHeight,
      };
      setView((prev) => (sameView(prev, measured) ? prev : measured));
      frame = requestAnimationFrame(track);
    };
    frame = requestAnimationFrame(track);
    return () => cancelAnimationFrame(frame);
  }, [step]);

  const box = view?.box;
  return createPortal(
    <div ref={layer} className={s.layer}>
      {box ? (
        <div className={s.spot} style={{ top: box.top - PAD, left: box.left - PAD, width: box.width + 2 * PAD, height: box.height + 2 * PAD }} />
      ) : (
        <div className={s.dim} />
      )}
      <div
        ref={card}
        className={s.card}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={steps.length > 1 ? `${id}-body ${id}-count` : `${id}-body`}
        tabIndex={-1}
        style={view ? place(view) : { visibility: "hidden" }}
      >
        {steps.length > 1 && (
          <p id={`${id}-count`} className={s.count}>
            {at + 1} of {steps.length}
          </p>
        )}
        <h2 id={`${id}-title`} className={s.title}>
          {step.title}
        </h2>
        <p id={`${id}-body`} className={s.body}>
          {step.body}
        </p>
        <div className={s.actions}>
          {!last && (
            <Button variant="ghost" size="sm" className={s.skip} onClick={onClose}>
              Skip tour
            </Button>
          )}
          {at > 0 && (
            <Button variant="secondary" size="sm" onClick={back}>
              Back
            </Button>
          )}
          <Button size="sm" onClick={last ? onClose : next}>
            {last ? "Done" : "Next"}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
