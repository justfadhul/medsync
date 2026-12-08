import { cx, NUM } from "./core";

/**
 * A trend in the space of a word. Ink only: a sparkline shows shape, never judgement. No axis, so it always sits
 * beside the latest value and its time. `label` is read out in its place.
 */
export function Sparkline({
  points,
  label,
  width = 64,
  height = 20,
}: {
  points: readonly number[];
  label: string;
  width?: number;
  height?: number;
}) {
  if (points.length < 2) return <span className="text-cap text-tk-ink-4">–</span>;
  const lo = Math.min(...points);
  const hi = Math.max(...points);
  const span = hi - lo || 1;
  const xy = points.map(
    (p, i) =>
      [
        2 + (i * (width - 4)) / (points.length - 1),
        2 + (height - 4) * (1 - (p - lo) / span),
      ] as const,
  );
  const last = xy[xy.length - 1]!;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className="text-tk-ink-3 shrink-0"
    >
      <polyline
        points={xy.map((p) => p.join(",")).join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={last[0]} cy={last[1]} r="2" className="fill-tk-ink" />
    </svg>
  );
}

/** How much of a whole, as a thin bar beside its number. Ink only. */
export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <span
      role="meter"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      className="bg-tk-sunk block h-1 w-full min-w-8 overflow-hidden rounded-full"
    >
      <span className="bg-tk-ink-2 block h-full rounded-full" style={{ width: `${pct}%` }} />
    </span>
  );
}

export interface Segment {
  key: string;
  label: string;
  value: number;
}
const STEPS = [
  "bg-tk-ink",
  "bg-tk-ink-3",
  "bg-tk-accent-fill",
  "bg-tk-accent-line",
  "bg-tk-line-strong",
  "bg-tk-line",
];
/** Parts of a whole in one bar, with every part named and counted underneath. Cool steps only. */
export function SegBar({ segments, label }: { segments: readonly Segment[]; label: string }) {
  const total = segments.reduce((n, s) => n + s.value, 0) || 1;
  return (
    <figure className="m-0 flex flex-col gap-2" aria-label={label}>
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {segments.map((s, i) =>
          s.value ? (
            <span
              key={s.key}
              className={STEPS[i % STEPS.length]}
              style={{ width: `${(s.value / total) * 100}%` }}
            />
          ) : null,
        )}
      </div>
      <figcaption className="text-cap text-tk-ink-2 flex flex-wrap gap-x-3 gap-y-1">
        {segments.map((s, i) => (
          <span key={s.key} className="inline-flex items-center gap-1">
            <span aria-hidden className={cx("rounded-mark size-2", STEPS[i % STEPS.length])} />
            {s.label}
            <span className={cx("text-tk-ink font-medium", NUM)}>{s.value}</span>
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
