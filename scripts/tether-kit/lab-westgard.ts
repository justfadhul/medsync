/**
 * Westgard multirule QC over positions in SD from each level's target (westgard.com, "Westgard Rules"). Pure: no
 * desk state. Which rules reject and which only warn is the plan's; this file only says which rules a run breaks
 * and why, in words. Across-run rules read the accepted runs before this one (a rejected run's points stay on the
 * chart, but the fix and the rerun start a new sequence), oldest first.
 */
export type RuleId = "1-2s" | "1-3s" | "2-2s" | "R-4s" | "4-1s" | "10-x";
export const RULES: readonly RuleId[] = ["1-2s", "1-3s", "2-2s", "R-4s", "4-1s", "10-x"];

/** What each rule looks for, in words (structure, not a signed value). */
export const RULE_WORD: Record<RuleId, string> = {
  "1-2s": "One control beyond 2 SD",
  "1-3s": "One control beyond 3 SD",
  "2-2s": "Two in a row beyond the same 2 SD",
  "R-4s": "One above +2 SD and one below −2 SD in the run",
  "4-1s": "Four in a row beyond the same 1 SD",
  "10-x": "Ten in a row on one side of the mean",
};
/** Random error or systematic error: what a broken rule usually points to (westgard.com). */
export const RULE_ERROR: Record<RuleId, "random" | "systematic"> = {
  "1-2s": "random",
  "1-3s": "random",
  "2-2s": "systematic",
  "R-4s": "random",
  "4-1s": "systematic",
  "10-x": "systematic",
};

export interface Broken {
  rule: RuleId;
  /** Why, in words: which levels and where. */
  why: string;
  /** The levels (from 0) whose points this run broke it on. */
  levels: number[];
}

const side = (v: number, lim: number) => (v > lim ? 1 : v < -lim ? -1 : 0);
const sign = (v: number) => (v > 0 ? 1 : v < 0 ? -1 : 0);
const lv = (i: number) => `level ${i + 1}`;
const both = (xs: number[]) => xs.map(lv).join(" and ");

/** The same `lim` side for every value (0 never counts). */
function sameSide(xs: number[], lim: number): 1 | -1 | 0 {
  if (!xs.length) return 0;
  const s = lim === 0 ? sign(xs[0]!) : side(xs[0]!, lim);
  if (!s) return 0;
  return xs.every((x) => (lim === 0 ? sign(x) : side(x, lim)) === s) ? (s as 1 | -1) : 0;
}

/**
 * Which rules the run `z` breaks, given the accepted runs before it (oldest first, each one z per level). A level
 * a run did not have is skipped. Returns every broken rule, in the order of RULES.
 */
export function westgard(z: readonly number[], before: readonly (readonly number[])[]): Broken[] {
  const out: Broken[] = [];
  const n = z.length;
  const word = (s: number, lim: number) => `${s > 0 ? "+" : "−"}${lim} SD`;

  const over2 = z.flatMap((v, i) => (Math.abs(v) > 2 ? [i] : []));
  if (over2.length) out.push({ rule: "1-2s", why: `${both(over2)} beyond 2 SD`, levels: over2 });

  const over3 = z.flatMap((v, i) => (Math.abs(v) > 3 ? [i] : []));
  if (over3.length) out.push({ rule: "1-3s", why: `${both(over3)} beyond 3 SD`, levels: over3 });

  /* 2-2s: within the run across levels, or the same level in this run and the last accepted one. */
  const prev = before[before.length - 1];
  const s22 = sameSide([...z], 2);
  if (n > 1 && s22)
    out.push({
      rule: "2-2s",
      why: `Both levels beyond ${word(s22, 2)} in this run`,
      levels: z.map((_, i) => i),
    });
  else if (prev) {
    const i = z.findIndex((v, k) => prev[k] !== undefined && sameSide([prev[k]!, v], 2) !== 0);
    if (i >= 0)
      out.push({
        rule: "2-2s",
        why: `${lv(i)} beyond ${word(side(z[i]!, 2), 2)} in this run and the last`,
        levels: [i],
      });
  }

  /* R-4s: within the run only. */
  const hi = z.findIndex((v) => v > 2);
  const lo = z.findIndex((v) => v < -2);
  if (hi >= 0 && lo >= 0)
    out.push({
      rule: "R-4s",
      why: `${lv(hi)} above +2 SD, ${lv(lo)} below −2 SD`,
      levels: [hi, lo],
    });

  /* 4-1s and 10-x: one level across runs, or the levels taken together across the last runs. */
  const trail = (count: number, lim: number): { why: string; levels: number[] } | null => {
    for (let i = 0; i < n; i += 1) {
      const seq = [...before.map((r) => r[i]), z[i]].filter((x): x is number => x !== undefined);
      const last = seq.slice(-count);
      if (last.length === count && sameSide(last, lim))
        return { why: `${lv(i)}, ${count} runs in a row`, levels: [i] };
    }
    if (n > 1) {
      const flat = [...before, z].flatMap((r) => [...r]);
      const last = flat.slice(-count);
      if (last.length === count && sameSide(last, lim))
        return { why: `${count} controls in a row across the levels`, levels: z.map((_, i) => i) };
    }
    return null;
  };
  const f41 = trail(4, 1);
  if (f41) out.push({ rule: "4-1s", why: `Beyond the same 1 SD: ${f41.why}`, levels: f41.levels });
  const f10 = trail(10, 0);
  if (f10) out.push({ rule: "10-x", why: `One side of the mean: ${f10.why}`, levels: f10.levels });

  return out;
}

/** The run's verdict from the plan's rules: the first rejecting rule broken fails it, a warning rule warns. */
export function judge(
  broken: readonly Broken[],
  rejects: readonly RuleId[],
  warns: readonly RuleId[],
): { status: "passed" | "warning" | "failed"; rule?: RuleId; why?: string; on?: number[] } {
  const rej = broken.find((b) => rejects.includes(b.rule));
  if (rej) return { status: "failed", rule: rej.rule, why: rej.why, on: rej.levels };
  const w = broken.find((b) => warns.includes(b.rule));
  return w ? { status: "warning", rule: w.rule, why: w.why, on: w.levels } : { status: "passed" };
}

/** Mean, SD (n − 1) and CV of a set, with the values beyond 3 SD of the set counted as outliers (WHO LQMS 7-3). */
export function stats(xs: readonly number[]) {
  const n = xs.length;
  const mean = n ? xs.reduce((a, b) => a + b, 0) / n : 0;
  const sd = n > 1 ? Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : 0;
  const outliers = sd ? xs.filter((x) => Math.abs(x - mean) > 3 * sd).length : 0;
  return { n, mean, sd, cv: mean ? (sd / mean) * 100 : 0, outliers };
}

/** An EQA z-score's band (ISO 13528, as Eurachem explains it): up to 2, between 2 and 3, 3 and over. */
export type ZBand = "acceptable" | "questionable" | "unacceptable";
export const zBand = (z: number): ZBand =>
  Math.abs(z) <= 2 ? "acceptable" : Math.abs(z) < 3 ? "questionable" : "unacceptable";
