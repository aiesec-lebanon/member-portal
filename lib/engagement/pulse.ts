// Results show only from this many answers, so nobody's answer stands out.
export const PULSE_MIN = 5;

export type PulseResults = { count: number; average: number; spread: number[] };

export function summarise(scores: number[]): PulseResults {
  const spread = [1, 2, 3, 4, 5].map((s) => scores.filter((x) => x === s).length);
  const average = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : 0;
  return { count: scores.length, average, spread };
}

// A fresh order on each view, so the order answers came in can't be read from the list.
export function shuffled<T>(items: T[], random = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
