export type PulseResults = { count: number; average: number; spread: number[] };

export function summarise(scores: number[]): PulseResults {
  const spread = [1, 2, 3, 4, 5].map((s) => scores.filter((x) => x === s).length);
  const average = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : 0;
  return { count: scores.length, average, spread };
}
