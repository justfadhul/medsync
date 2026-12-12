/**
 * Cold chain, shared by Immunisation › Fridge and Main store › Store conditions: the live reading of each fridge or
 * cold room, its trend (24 h, 7 days, 30 days) against the 2–8 °C band, the excursions to act on, what is kept in
 * it, and the monthly temperature chart laid out like the paper form (am and pm readings, FI, alarms, initials).
 *
 * The sensor is SIMULATED: a deterministic curve per fridge with a few events in it. The band (2–8 °C), the alarm
 * lines (+8 °C high, −0.5 °C freeze) and the excursion rule (outside 2–8 °C for 30 minutes) are the owner's
 * prototype's; the real ones are signed rules.
 */
import type { ColdAck, Fridge, PharmState, Vaccine } from "./pharmacy-data";
import type { Health } from "@/components/tether-kit";
import type { PointerEvent } from "react";
import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  PrinterIcon,
  ThermometerSnowflakeIcon,
} from "lucide-react";

import {
  Banner,
  Button,
  Checkbox,
  Code,
  cx,
  Field,
  FOCUS,
  ICON,
  NUM,
  NumberInput,
  RadioGroup,
  Segments,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import { FormDialog, Inset, Line, Lines, Panel, PickField, Quiet } from "./desk-frame";
import { NOW, STAFF } from "./pharmacy-data";
import { usePharm } from "./pharmacy-desk";
import { FLAG_TEXT } from "./pharmacy-flags";

/* ─── The simulated sensor ──────────────────────────────────────────────────────────────────────────── */

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
/** A time in the demo: month 10 is November, 11 December (2026), in the desk's own clock. */
const at = (m: number, d: number, h: number, mi = 0) => Date.UTC(2026, m, d, h, mi);
export const COLD_NOW = at(11, 11, Number(NOW.time.slice(0, 2)), Number(NOW.time.slice(3, 5)));
const TODAY = 11;
const LOW = 2;
const HIGH = 8;
const FREEZE = -0.5;

interface Sensor {
  no: string;
  model: string;
  base: number;
  amp: number;
  seed: number;
  /** [start, end, how far the reading moves at the peak]. */
  bumps: [number, number, number][];
  /** Which count on the vaccine line is the stock kept in it. */
  stock: "atEpi" | "coldRoom";
}
const SENSORS: Record<string, Sensor> = {
  f1: {
    no: "RF-01",
    model: "Solar direct-drive refrigerator (sample)",
    base: 4.3,
    amp: 0.45,
    seed: 11,
    bumps: [
      [at(11, 2, 2, 45), at(11, 2, 4, 35), -5.6],
      [at(10, 24, 13, 0), at(10, 24, 14, 10), 4.6],
    ],
    stock: "atEpi",
  },
  f2: {
    no: "CR-01",
    model: "Walk-in cold room (sample)",
    base: 4.6,
    amp: 0.35,
    seed: 3,
    bumps: [
      [at(11, 10, 21, 50), at(11, 10, 23, 30), 4.8],
      [at(10, 29, 9, 15), at(10, 29, 10, 10), 4.3],
      [at(10, 18, 10, 40), at(10, 18, 11, 0), 2.6],
    ],
    stock: "coldRoom",
  },
};
const sensorOf = (id: string): Sensor => SENSORS[id] ?? SENSORS.f1!;

const hash = (n: number, s: number) => {
  const x = Math.sin(n * 12.9898 + s * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const noise = (t: number, s: number) => {
  const x = t / (20 * MIN);
  const i = Math.floor(x);
  const f = x - i;
  const k = f * f * (3 - 2 * f);
  return (hash(i, s) * (1 - k) + hash(i + 1, s) * k) * 2 - 1;
};
function temp(f: Sensor, t: number) {
  const d = new Date(t);
  const h = d.getUTCHours() + d.getUTCMinutes() / 60;
  let v =
    f.base +
    f.amp * Math.sin((2 * Math.PI * (h - 9)) / 24) +
    0.28 * Math.sin((2 * Math.PI * t) / (47 * MIN) + f.seed) +
    0.35 * noise(t, f.seed);
  for (const [s, e, dv] of f.bumps)
    if (t > s && t < e) {
      const w = (t - s) / (e - s);
      v += dv * Math.min(1, w / 0.25, (1 - w) / 0.25);
    }
  return Math.round(v * 10) / 10;
}
const series = (f: Sensor, from: number, to: number, step: number) => {
  const out: { t: number; v: number }[] = [];
  for (let t = Math.ceil(from / step) * step; t <= to; t += step) out.push({ t, v: temp(f, t) });
  return out;
};

export interface Excursion {
  id: string;
  start: number;
  end: number;
  peak: number;
  kind: "high" | "low";
  mins: number;
  frozen: boolean;
}
const excCache = new Map<string, Excursion[]>();
/** Outside 2–8 °C for 30 minutes or more, over the last 30 days, oldest first. */
function excursions(id: string): Excursion[] {
  const hit = excCache.get(id);
  if (hit) return hit;
  const f = sensorOf(id);
  const out: Excursion[] = [];
  let cur: Omit<Excursion, "id" | "mins" | "frozen"> | null = null;
  const push = () => {
    if (cur && cur.end - cur.start >= 30 * MIN)
      out.push({
        ...cur,
        id: `${id}-${cur.start}`,
        mins: Math.round((cur.end - cur.start) / MIN) + 5,
        frozen: cur.peak < FREEZE,
      });
  };
  for (const x of series(f, COLD_NOW - 30 * DAY, COLD_NOW, 5 * MIN)) {
    const outside = x.v > HIGH || x.v < LOW;
    if (outside && !cur)
      cur = { start: x.t, end: x.t, peak: x.v, kind: x.v > HIGH ? "high" : "low" };
    else if (outside && cur) {
      cur.end = x.t;
      cur.peak = cur.kind === "high" ? Math.max(cur.peak, x.v) : Math.min(cur.peak, x.v);
    } else if (!outside && cur) {
      push();
      cur = null;
    }
  }
  push();
  excCache.set(id, out);
  return out;
}

const dayCache = new Map<
  string,
  { max: number; min: number; hi: number | null; lo: number | null }
>();
/** One day as the device reports it: highest and lowest, and when an alarm went off (the prototype's rule:
 * above +8 °C for 10 h, below −0.5 °C for 60 min). */
function coldDay(id: string, day: number) {
  const key = `${id}|${day}`;
  const hit = dayCache.get(key);
  if (hit) return hit;
  let max = -99;
  let min = 99;
  let hiRun = 0;
  let loRun = 0;
  let hi: number | null = null;
  let lo: number | null = null;
  for (const x of series(sensorOf(id), at(11, day, 0), at(11, day + 1, 0) - 1, 5 * MIN)) {
    max = Math.max(max, x.v);
    min = Math.min(min, x.v);
    hiRun = x.v > HIGH ? hiRun + 5 : 0;
    loRun = x.v < FREEZE ? loRun + 5 : 0;
    if (hi == null && hiRun >= 600) hi = x.t;
    if (lo == null && loRun >= 60) lo = x.t;
  }
  const r = { max, min, hi, lo };
  dayCache.set(key, r);
  return r;
}

/* ─── Words ─────────────────────────────────────────────────────────────────────────────────────────── */

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const hm = (t: number) => {
  const d = new Date(t);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
};
const dayWord = (t: number) => {
  const d = new Date(t);
  const k = Math.round((at(11, TODAY, 0) - Date.UTC(2026, d.getUTCMonth(), d.getUTCDate())) / DAY);
  return k === 0
    ? "Today"
    : k === 1
      ? "Yesterday"
      : `${WEEKDAY[d.getUTCDay()]} ${d.getUTCDate()} ${MONTH[d.getUTCMonth()]}`;
};
const deg = (v: number, dp = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(dp)} °C`;
const dur = (m: number) =>
  m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
type ColdState = "ok" | "high" | "low" | "freeze";
export const coldState = (v: number): ColdState =>
  v > HIGH ? "high" : v < FREEZE ? "freeze" : v < LOW ? "low" : "ok";
const STATE_WORD: Record<ColdState, string> = {
  ok: "In range 2–8 °C",
  high: "Too warm",
  low: "Too cold",
  freeze: "Freezing",
};
export function TempTag({ v }: { v: number }) {
  const st = coldState(v);
  return <StatusTag tone={st === "ok" ? "ok" : "critical"}>{STATE_WORD[st]}</StatusTag>;
}
const excWord = (e: Excursion) =>
  e.kind === "high" ? "Too warm" : e.frozen ? "Froze" : "Too cold";
const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
/** The people whose initials are on the sample history, in turn. */
const ROTA = STAFF.filter((p) => ["Pharmacist", "Technician", "Store keeper"].includes(p.role)).map(
  (p) => initials(p.name),
);

/* ─── State helpers, also used by the pages ─────────────────────────────────────────────────────────── */

/** The reading now, from the simulated sensor. */
export const coldNow = (id: string) => temp(sensorOf(id), COLD_NOW);

/** The excursion the desk's own fridge record points at: the newest one, while it has no action recorded. */
const linked = (fr: Fridge) => {
  const list = excursions(fr.id);
  return fr.excursion ? list[list.length - 1] : undefined;
};
/** What was done about an excursion. History before the demo carries a sample record. */
export function ackOf(s: PharmState, fr: Fridge, e: Excursion): ColdAck | null {
  const a = s.coldAck?.[e.id];
  if (a) return a;
  if (linked(fr)?.id === e.id)
    return fr.excursion?.acted ? { actions: [fr.excursion.acted], by: "Recorded", at: "" } : null;
  return {
    actions: e.frozen
      ? ["Quarantined the stock", "Reported to the in-charge"]
      : ["Stock checked: still usable"],
    by: e.frozen ? "Harriet Achieng" : "Agnes Namuli",
    at: `${dayWord(e.end)} (sample)`,
  };
}
export const openExcursions = (s: PharmState, fr: Fridge) =>
  excursions(fr.id).filter((e) => !ackOf(s, fr, e));

type Slot = "am" | "pm";
/** The twice-daily reading on the paper chart: typed today, sample history before. */
function reading(s: PharmState, id: string, day: number, slot: Slot) {
  const typed = s.coldLog?.[id]?.[day]?.[slot];
  if (typed) return { v: typed.v, by: typed.by, sample: false };
  const t = at(11, day, slot === "am" ? 8 : 16);
  if (day > TODAY || t > COLD_NOW) return null;
  return {
    v: Math.round(temp(sensorOf(id), t)),
    by: ROTA[(day + (slot === "pm" ? 1 : 0)) % ROTA.length]!,
    sample: true,
  };
}
function fi(s: PharmState, id: string, day: number) {
  const typed = s.coldLog?.[id]?.[day]?.fi;
  if (typed) return typed;
  if (day >= TODAY) return null;
  return coldDay(id, day).min < FREEZE ? "X" : "OK";
}

/* ─── The trend chart ───────────────────────────────────────────────────────────────────────────────── */

type Range = "day" | "week" | "month";
const SPAN: Record<Range, number> = { day: DAY, week: 7 * DAY, month: 30 * DAY };
const RANGE_WORD: Record<Range, string> = { day: "24 hours", week: "7 days", month: "30 days" };

function TempTrend({ id, range }: { id: string; range: Range }) {
  const { s } = usePharm();
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(720);
  const [hover, setHover] = useState<number | null>(null);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 720));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const f = sensorOf(id);
  const span = SPAN[range];
  const from = COLD_NOW - span;
  /* 24 h: every 5-minute reading. 7 and 30 days: a mean line in a lowest-to-highest band, so short events show. */
  const bucket = { day: 0, week: HOUR, month: 3 * HOUR }[range];
  const pts = useMemo(() => {
    const raw = series(f, from, COLD_NOW, range === "day" ? 5 * MIN : 10 * MIN);
    if (!bucket) return raw.map((p) => ({ ...p, lo: p.v, hi: p.v }));
    const m = new Map<number, { t: number; sum: number; n: number; lo: number; hi: number }>();
    for (const p of raw) {
      const k = Math.floor(p.t / bucket) * bucket;
      const e = m.get(k) ?? { t: k + bucket / 2, sum: 0, n: 0, lo: 99, hi: -99 };
      e.sum += p.v;
      e.n += 1;
      e.lo = Math.min(e.lo, p.v);
      e.hi = Math.max(e.hi, p.v);
      m.set(k, e);
    }
    return [...m.values()].map((e) => ({
      t: Math.min(e.t, COLD_NOW),
      v: Math.round((e.sum / e.n) * 10) / 10,
      lo: e.lo,
      hi: e.hi,
    }));
  }, [f, from, range, bucket]);
  const reads: { t: number; v: number; by: string; slot: Slot }[] = [];
  for (let day = 1; day <= TODAY; day++) {
    for (const slot of ["am", "pm"] as const) {
      const r = reading(s, id, day, slot);
      const tt = at(11, day, slot === "am" ? 8 : 16);
      if (r && tt >= from) reads.push({ t: tt, v: r.v, by: r.by, slot });
    }
  }
  const yMin = Math.min(-2, Math.floor(Math.min(...pts.map((p) => p.lo)) - 0.5));
  const yMax = Math.max(12, Math.ceil(Math.max(...pts.map((p) => p.hi)) + 0.5));
  const H = 240;
  const L = 40;
  const R = 12;
  const T = 12;
  const B = 26;
  const iw = Math.max(100, w - L - R);
  const ih = H - T - B;
  const x = (t: number) => L + ((t - from) / span) * iw;
  const y = (v: number) => T + ((yMax - v) / (yMax - yMin)) * ih;
  const line = pts
    .map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`)
    .join("");
  const env = bucket
    ? `${pts.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)} ${y(p.hi).toFixed(1)}`).join("")}${[
        ...pts,
      ]
        .reverse()
        .map((p) => `L${x(p.t).toFixed(1)} ${y(p.lo).toFixed(1)}`)
        .join("")}Z`
    : null;
  const ticks: [number, string][] = [];
  if (range === "day")
    for (let t = Math.ceil(from / (4 * HOUR)) * 4 * HOUR; t <= COLD_NOW; t += 4 * HOUR)
      ticks.push([t, hm(t)]);
  else
    for (let t = Math.ceil(from / DAY) * DAY; t <= COLD_NOW; t += DAY) {
      const d = new Date(t);
      if (range === "week" || d.getUTCDate() % 5 === 0)
        ticks.push([t, `${d.getUTCDate()} ${MONTH[d.getUTCMonth()]}`]);
    }
  const yt: number[] = [];
  for (let v = Math.ceil(yMin / 2) * 2; v <= yMax; v += 2) yt.push(v);
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    if (px < L || px > L + iw) return setHover(null);
    const t = from + ((px - L) / iw) * span;
    let best = 0;
    for (let i = 1; i < pts.length; i++)
      if (Math.abs(pts[i]!.t - t) < Math.abs(pts[best]!.t - t)) best = i;
    setHover(best);
  };
  const hp = hover == null ? null : pts[hover];
  const hr = hp ? reads.find((q) => Math.abs(x(q.t) - x(hp.t)) < 8) : undefined;
  const all = pts.map((p) => p.v);
  const clipHi = `${uid}hi`;
  const clipLo = `${uid}lo`;
  return (
    <div ref={box} className="relative min-w-0">
      <svg
        width={w}
        height={H}
        role="img"
        aria-label={`Temperature over the last ${RANGE_WORD[range]}: lowest ${deg(Math.min(...all))}, highest ${deg(Math.max(...all))}. Simulated sensor.`}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        className="block touch-pan-y"
      >
        <defs>
          <clipPath id={clipHi}>
            <rect x={L} y={T} width={iw} height={Math.max(0, y(HIGH) - T)} />
          </clipPath>
          <clipPath id={clipLo}>
            <rect x={L} y={y(LOW)} width={iw} height={Math.max(0, T + ih - y(LOW))} />
          </clipPath>
        </defs>
        <g className={FLAG_TEXT.ok}>
          <rect
            x={L}
            y={y(HIGH)}
            width={iw}
            height={y(LOW) - y(HIGH)}
            fill="currentColor"
            opacity={0.1}
          />
        </g>
        {yt.map((v) => (
          <g key={`y${v}`}>
            <line x1={L} x2={L + iw} y1={y(v)} y2={y(v)} className="stroke-tk-line" />
            <text
              x={L - 6}
              y={y(v) + 4}
              textAnchor="end"
              className={cx("fill-tk-ink-3 text-micro", NUM)}
            >
              {v > 0 ? `+${v}` : v < 0 ? `−${-v}` : v}
            </text>
          </g>
        ))}
        <g className={FLAG_TEXT.critical}>
          {[HIGH, FREEZE].map((v) => (
            <line
              key={v}
              x1={L}
              x2={L + iw}
              y1={y(v)}
              y2={y(v)}
              stroke="currentColor"
              strokeDasharray="4 4"
              opacity={0.7}
            />
          ))}
          <text
            x={L + iw - 4}
            y={y(HIGH) - 5}
            textAnchor="end"
            fill="currentColor"
            className="text-micro"
          >
            +8 °C high alarm
          </text>
          <text
            x={L + iw - 4}
            y={y(FREEZE) + 13}
            textAnchor="end"
            fill="currentColor"
            className="text-micro"
          >
            −0.5 °C freeze alarm
          </text>
        </g>
        {ticks.map(([t, lab]) => (
          <text
            key={`x${t}`}
            x={x(t)}
            y={H - 7}
            textAnchor="middle"
            className={cx("fill-tk-ink-3 text-micro", NUM)}
          >
            {lab}
          </text>
        ))}
        {env ? (
          <>
            <path d={env} className="fill-tk-ink" opacity={0.12} />
            <g className={FLAG_TEXT.critical}>
              <path d={env} fill="currentColor" opacity={0.35} clipPath={`url(#${clipHi})`} />
              <path d={env} fill="currentColor" opacity={0.35} clipPath={`url(#${clipLo})`} />
            </g>
          </>
        ) : null}
        <path
          d={line}
          fill="none"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          className="stroke-tk-ink"
        />
        <g className={FLAG_TEXT.critical}>
          {[clipHi, clipLo].map((c) => (
            <path
              key={c}
              d={line}
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              clipPath={`url(#${c})`}
            />
          ))}
        </g>
        {reads.map((q) => (
          <circle
            key={`r${q.t}`}
            cx={x(q.t)}
            cy={y(q.v)}
            r={range === "month" ? 3 : 4}
            strokeWidth={2}
            className="fill-tk-surface stroke-tk-ink-2"
          />
        ))}
        {hp ? (
          <g>
            <line x1={x(hp.t)} x2={x(hp.t)} y1={T} y2={T + ih} className="stroke-tk-ink-3" />
            <circle cx={x(hp.t)} cy={y(hp.v)} r={4} className="fill-tk-ink" />
          </g>
        ) : null}
      </svg>
      {hp ? (
        <div
          className="border-tk-line bg-tk-surface rounded-ctl shadow-tk-float text-cap text-tk-ink-2 pointer-events-none absolute top-1 flex -translate-x-1/2 flex-col gap-0.5 border px-2 py-1"
          style={{ left: Math.min(Math.max(x(hp.t), 110), w - 110) }}
        >
          <span>
            <b className={cx("text-ui text-tk-ink font-semibold", NUM)}>{deg(hp.v)}</b>{" "}
            {bucket ? `mean · ${deg(hp.lo)} to ${deg(hp.hi)}` : null}
          </span>
          <span className={NUM}>
            {dayWord(hp.t)} {hm(hp.t)}
          </span>
          {hr ? (
            <span>
              {hr.slot} reading on the chart: {deg(hr.v, 0)} · {hr.by}
            </span>
          ) : null}
        </div>
      ) : null}
      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 pt-2">
        <li className="text-cap text-tk-ink-2 inline-flex items-center gap-1.5">
          <span aria-hidden className="bg-tk-ink h-0.5 w-4" />
          {bucket
            ? `Sensor, ${range === "week" ? "hourly" : "3-hourly"} mean`
            : "Sensor, every 5 min"}
        </li>
        {bucket ? (
          <li className="text-cap text-tk-ink-2 inline-flex items-center gap-1.5">
            <span aria-hidden className="bg-tk-sunk border-tk-line-strong h-2.5 w-4 border" />
            Lowest to highest in that time
          </li>
        ) : null}
        <li className="text-cap text-tk-ink-2 inline-flex items-center gap-1.5">
          <span aria-hidden className={cx("h-0.5 w-4", FLAG_TEXT.critical)}>
            <svg width="16" height="2" aria-hidden>
              <rect width="16" height="2" fill="currentColor" />
            </svg>
          </span>
          Out of 2–8 °C
        </li>
        <li className="text-cap text-tk-ink-2 inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className="border-tk-ink-2 bg-tk-surface size-2.5 rounded-full border-2"
          />
          am / pm reading on the chart
        </li>
        <li className="text-cap text-tk-ink-2 inline-flex items-center gap-1.5">
          <span aria-hidden className={cx("inline-flex", FLAG_TEXT.ok)}>
            <svg width="16" height="10" aria-hidden>
              <rect width="16" height="10" fill="currentColor" opacity={0.2} />
            </svg>
          </span>
          Safe range 2–8 °C
        </li>
      </ul>
    </div>
  );
}

/* ─── The monthly chart, laid out like the paper form ───────────────────────────────────────────────── */

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const ROWS = Array.from({ length: 22 }, (_, i) => 16 - i);
const cellB = "border-tk-line border";

function MonthChart({ fr }: { fr: Fridge }) {
  const { s } = usePharm();
  const f = sensorOf(fr.id);
  const hit = (d: number, slot: Slot, v: number) => {
    const r = reading(s, fr.id, d, slot);
    return !!r && Math.max(-5, Math.min(16, r.v)) === v;
  };
  const daily = (render: (d: number) => React.ReactNode) =>
    DAYS.map((d) => (
      <td key={d} colSpan={2} className={cx(cellB, "text-micro px-0.5 text-center", NUM)}>
        {d >= TODAY ? null : render(d)}
      </td>
    ));
  const flagged = (bad: boolean, text: string) =>
    bad ? <span className={cx(FLAG_TEXT.critical, "font-semibold")}>{text}</span> : text;
  const band = (label: string, text: string) => (
    <tr>
      <th
        colSpan={2}
        scope="row"
        className={cx(cellB, "text-micro text-tk-ink min-w-28 px-1 text-left font-semibold")}
      >
        {label}
      </th>
      <td colSpan={62} className={cx(cellB, "text-micro text-tk-ink-3 bg-tk-sunk px-2 py-0.5")}>
        {text}
      </td>
    </tr>
  );
  const exc = excursions(fr.id);
  const head = [
    ["Cold room/refrigerator number", f.no],
    ["Equipment model", f.model],
    ["Location", fr.place],
    ["Start date", "01 Dec 2026"],
  ];
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <dl className="m-0 grid gap-x-6 gap-y-1 @2xl:grid-cols-2">
        {head.map(([k, v]) => (
          <div key={k} className="flex flex-wrap gap-x-2">
            <dt className="text-cap text-tk-ink-3">{k}:</dt>
            <dd className="text-cap text-tk-ink m-0 font-medium">{v}</dd>
          </div>
        ))}
        <div className="text-cap text-tk-ink-3">Key: FI = freeze indicator (OK or X)</div>
      </dl>
      <div className="overflow-x-auto">
        <table className="border-collapse">
          <caption className="sr-only">
            Monthly temperature chart for {fr.name}, December 2026
          </caption>
          <thead>
            <tr>
              <th
                colSpan={2}
                scope="col"
                className={cx(cellB, "text-micro text-tk-ink-3 px-1 font-medium")}
              >
                Day
              </th>
              {DAYS.map((d) => (
                <th
                  key={d}
                  colSpan={2}
                  scope="col"
                  className={cx(
                    cellB,
                    "text-micro px-0.5",
                    NUM,
                    d === TODAY
                      ? "bg-tk-sunk text-tk-ink font-semibold"
                      : "text-tk-ink-3 font-medium",
                  )}
                >
                  {d}
                </th>
              ))}
            </tr>
            <tr>
              <th colSpan={2} className={cx(cellB, "text-micro text-tk-ink-3 px-1 font-medium")}>
                °C
              </th>
              {DAYS.map((d) => (
                <Fragment key={d}>
                  <th className={cx(cellB, "text-micro text-tk-ink-3 w-4 font-normal")}>am</th>
                  <th className={cx(cellB, "text-micro text-tk-ink-3 w-4 font-normal")}>pm</th>
                </Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((v, i) => {
              const out = v > HIGH || v < LOW;
              return (
                <tr key={v} className={out ? "bg-tk-sunk" : undefined}>
                  {i === 0 ? (
                    <th
                      rowSpan={ROWS.length}
                      className={cx(cellB, "text-micro text-tk-ink-3 w-5 px-0.5 font-medium")}
                    >
                      <span className="inline-block rotate-180 [writing-mode:vertical-rl]">
                        Temperature chart
                      </span>
                    </th>
                  ) : null}
                  <th
                    scope="row"
                    className={cx(
                      cellB,
                      "text-micro text-tk-ink-2 px-1 text-right font-medium",
                      NUM,
                    )}
                  >
                    {v > 0 ? `+${v}` : v < 0 ? `−${-v}` : v}
                  </th>
                  {DAYS.map((d) => (
                    <Fragment key={d}>
                      {(["am", "pm"] as const).map((slot) => (
                        <td
                          key={slot}
                          className={cx(
                            cellB,
                            "text-micro h-3.5 text-center leading-none",
                            hit(d, slot, v) && (out ? FLAG_TEXT.critical : "text-tk-ink"),
                          )}
                        >
                          {hit(d, slot, v) ? "●" : null}
                        </td>
                      ))}
                    </Fragment>
                  ))}
                </tr>
              );
            })}
            <tr>
              <th
                colSpan={2}
                scope="row"
                className={cx(
                  cellB,
                  "text-micro text-tk-ink min-w-28 px-1 text-left font-semibold",
                )}
              >
                FI (X or OK)
              </th>
              {DAYS.map((d) => {
                const x = fi(s, fr.id, d);
                return (
                  <td key={d} colSpan={2} className={cx(cellB, "text-micro px-0.5 text-center")}>
                    {x ? flagged(x === "X", x) : null}
                  </td>
                );
              })}
            </tr>
            {band(
              "> +8 °C alarm",
              "Once every 24 hours: high alarm status and maximum temperature from the continuous temperature monitoring device",
            )}
            <tr>
              <th
                colSpan={2}
                scope="row"
                className={cx(
                  cellB,
                  "text-micro text-tk-ink-2 min-w-28 px-1 text-left font-medium",
                )}
              >
                Alarm time or OK
              </th>
              {daily((d) => {
                const x = coldDay(fr.id, d);
                return flagged(x.hi != null, x.hi != null ? hm(x.hi) : "OK");
              })}
            </tr>
            <tr>
              <th
                colSpan={2}
                scope="row"
                className={cx(
                  cellB,
                  "text-micro text-tk-ink-2 min-w-28 px-1 text-left font-medium",
                )}
              >
                Maximum °C
              </th>
              {daily((d) => {
                const x = coldDay(fr.id, d);
                return flagged(x.max > HIGH, x.max.toFixed(1));
              })}
            </tr>
            {band(
              "< −0.5 °C alarm",
              "Once every 24 hours: low alarm status and minimum temperature from the continuous temperature monitoring device",
            )}
            <tr>
              <th
                colSpan={2}
                scope="row"
                className={cx(
                  cellB,
                  "text-micro text-tk-ink-2 min-w-28 px-1 text-left font-medium",
                )}
              >
                Alarm time or OK
              </th>
              {daily((d) => {
                const x = coldDay(fr.id, d);
                return flagged(x.lo != null, x.lo != null ? hm(x.lo) : "OK");
              })}
            </tr>
            <tr>
              <th
                colSpan={2}
                scope="row"
                className={cx(
                  cellB,
                  "text-micro text-tk-ink-2 min-w-28 px-1 text-left font-medium",
                )}
              >
                Minimum °C
              </th>
              {daily((d) => {
                const x = coldDay(fr.id, d);
                return flagged(x.min < FREEZE, x.min.toFixed(1).replace("-", "−"));
              })}
            </tr>
            <tr>
              <th
                colSpan={2}
                scope="row"
                className={cx(
                  cellB,
                  "text-micro text-tk-ink min-w-28 px-1 text-left font-semibold",
                )}
              >
                Initials
              </th>
              {DAYS.map((d) => (
                <Fragment key={d}>
                  {(["am", "pm"] as const).map((slot) => (
                    <td
                      key={slot}
                      className={cx(
                        cellB,
                        "text-micro text-tk-ink-2 px-px text-center leading-tight",
                      )}
                    >
                      {reading(s, fr.id, d, slot)?.by ?? null}
                    </td>
                  ))}
                </Fragment>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <dl className="m-0 grid gap-x-6 gap-y-1 @2xl:grid-cols-3">
        {[
          ["Month", "December"],
          ["Year", "2026"],
          ["Supervisor", "Not signed yet"],
        ].map(([k, v]) => (
          <div key={k} className="flex flex-wrap gap-x-2">
            <dt className="text-cap text-tk-ink-3">{k}:</dt>
            <dd className="text-cap text-tk-ink m-0 font-medium">{v}</dd>
          </div>
        ))}
        <div className="flex flex-wrap gap-x-2 @2xl:col-span-3">
          <dt className="text-cap text-tk-ink-3">Remarks:</dt>
          <dd className="text-cap text-tk-ink m-0">
            {exc.filter((e) => e.start >= at(11, 1, 0)).length
              ? exc
                  .filter((e) => e.start >= at(11, 1, 0))
                  .map(
                    (e) =>
                      `${dayWord(e.start)} ${hm(e.start)}: ${e.kind === "high" ? "up to" : "down to"} ${deg(e.peak)} for ${dur(e.mins)}`,
                  )
                  .join(" · ")
              : "None"}
          </dd>
        </div>
      </dl>
    </div>
  );
}

/* ─── Dialogs ───────────────────────────────────────────────────────────────────────────────────────── */

function RecordDialog({ fr, onClose }: { fr: Fridge; onClose: () => void }) {
  const { s, mut, say, me } = usePharm();
  const [slot, setSlot] = useState<Slot>(Number(NOW.time.slice(0, 2)) < 12 ? "am" : "pm");
  const [val, setVal] = useState("");
  const [freeze, setFreeze] = useState<"OK" | "X" | null>(null);
  const n = Number(val.replace(",", "."));
  const typed = val.trim() !== "" && !Number.isNaN(n);
  const already = s.coldLog?.[fr.id]?.[TODAY]?.[slot];
  const mine = initials(me);
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Record the ${slot} reading`}
      description={`${fr.name} · ${sensorOf(fr.id).no} · read the thermometer, not the sensor`}
      submit="Record"
      missing={
        !typed
          ? "Type the temperature on the thermometer"
          : n <= -30 || n >= 40
            ? "That is not a fridge temperature: check what you typed"
            : slot === "pm" && !freeze
              ? "Say what the freeze indicator shows"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.coldLog ??= {};
          d.coldLog[fr.id] ??= {};
          const e = (d.coldLog[fr.id]![TODAY] ??= {});
          e[slot] = { v: Math.round(n), by: mine, at: NOW.time };
          if (freeze) e.fi = freeze;
          d.seq += 1;
          d.audit.unshift({
            id: `a${d.seq}`,
            at: NOW.time,
            today: true,
            who: me,
            cat: "Cold chain",
            action: `${slot} reading recorded`,
            details: `${fr.name} · ${deg(n)}${freeze ? ` · freeze indicator ${freeze}` : ""}`,
            witness: null,
            tags: [],
          });
        });
        say(
          `${fr.name}: ${slot} reading ${deg(n)} recorded${coldState(n) === "ok" ? "." : ". Out of range: check the fridge and the stock."}`,
        );
        onClose();
      }}
    >
      <Segments
        label="Which reading"
        value={slot}
        onChange={setSlot}
        options={[
          { value: "am", label: "Morning (am)" },
          { value: "pm", label: "Afternoon (pm)" },
        ]}
      />
      {already ? (
        <p className="text-cap text-tk-ink-2 m-0">
          Already recorded today: {deg(already.v, 0)} by {already.by}. A new reading is added beside
          it, never over it.
        </p>
      ) : null}
      <Field label="Temperature on the thermometer">
        {(ids) => (
          <NumberInput
            {...ids}
            label="Temperature"
            value={val}
            onChange={setVal}
            unit="°C"
            step={1}
          />
        )}
      </Field>
      {typed && coldState(n) !== "ok" ? (
        <span>
          <StatusTag tone="critical">Outside 2–8 °C</StatusTag>{" "}
          <span className="text-cap text-tk-ink-2">Record it as read, then check the fridge.</span>
        </span>
      ) : null}
      {slot === "pm" ? (
        <RadioGroup
          label="Freeze indicator today"
          value={freeze}
          onChange={setFreeze}
          options={[
            { value: "OK", label: "OK" },
            { value: "X", label: "X (triggered)" },
          ]}
        />
      ) : null}
      <p className="text-cap text-tk-ink-3 m-0">
        Saved with your initials ({mine}) on the monthly chart.
      </p>
    </FormDialog>
  );
}

const ACTIONS = [
  "Stock checked: still usable",
  "Moved stock to another fridge",
  "Discarded stock as unusable",
  "Quarantined the stock",
  "Reported to the in-charge",
];

function ActDialog({ fr, e, onClose }: { fr: Fridge; e: Excursion; onClose: () => void }) {
  const { mut, say, me } = usePharm();
  const [pick, setPick] = useState<string[]>([]);
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Excursion: ${fr.name}`}
      description={`${dayWord(e.start)} ${hm(e.start)}–${hm(e.end + 5 * MIN)} · ${dur(e.mins)} outside 2–8 °C`}
      submit="Record what was done"
      missing={pick.length ? undefined : "Tick what was done"}
      onSubmit={() => {
        mut((d) => {
          d.coldAck = { ...d.coldAck, [e.id]: { actions: pick, by: me, at: `Today ${NOW.time}` } };
          const f = d.fridges.find((x) => x.id === fr.id);
          if (f?.excursion && linked(fr)?.id === e.id) f.excursion.acted = pick.join(", ");
          d.seq += 1;
          d.audit.unshift({
            id: `a${d.seq}`,
            at: NOW.time,
            today: true,
            who: me,
            cat: "Cold chain",
            action: "Excursion acted on",
            details: `${fr.name} · ${excWord(e).toLowerCase()} ${deg(e.peak)} · ${pick.join(", ")}`,
            witness: null,
            tags: [],
          });
        });
        say("Excursion recorded with what was done.");
        onClose();
      }}
    >
      <Inset>
        <span className="flex flex-wrap items-center gap-2">
          <StatusTag tone="critical">{excWord(e)}</StatusTag>
          <span className="font-medium">
            {e.kind === "high" ? "Up to" : "Down to"} {deg(e.peak)}
          </span>
        </span>
        <span className="text-cap text-tk-ink-2">Simulated sensor · {sensorOf(fr.id).no}</span>
      </Inset>
      <div className="flex flex-col gap-1.5">
        {ACTIONS.map((a) => (
          <Checkbox
            key={a}
            label={a}
            checked={pick.includes(a)}
            onChange={(ev) =>
              setPick((p) => (ev.target.checked ? [...p, a] : p.filter((x) => x !== a)))
            }
          />
        ))}
      </div>
      <p className="text-cap text-tk-ink-3 m-0">
        To move or discard doses, use Take out in the list of what is kept here.
      </p>
    </FormDialog>
  );
}

const WHY = ["Expired", "Froze", "Heat exposure", "Broken or damaged", "Recalled"] as const;
type How = "move" | "discard" | "unlist";

function TakeOutDialog({ fr, v, onClose }: { fr: Fridge; v: Vaccine; onClose: () => void }) {
  const { s, mut, say, me } = usePharm();
  const key = sensorOf(fr.id).stock;
  const have = v[key];
  const others = s.fridges.filter((x) => x.id !== fr.id);
  const [how, setHow] = useState<How>(have ? "move" : "unlist");
  const [qty, setQty] = useState("");
  const [to, setTo] = useState(others[0]?.id ?? "");
  const [why, setWhy] = useState<(typeof WHY)[number] | null>(null);
  const n = Math.floor(Number(qty) || 0);
  const dest = others.find((x) => x.id === to);
  const missing =
    how === "unlist"
      ? have
        ? `Move or discard the ${have} doses first`
        : undefined
      : n < 1
        ? "Say how many doses"
        : n > have
          ? `Only ${have} doses are here`
          : how === "move" && !dest
            ? "Choose where they go"
            : how === "discard" && !why
              ? "Say why they cannot be used"
              : undefined;
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Take ${v.name} out of ${fr.name}`}
      description={`${have} doses here · batch ${v.batch}`}
      submit={
        how === "unlist"
          ? "Stop listing it"
          : how === "move"
            ? `Move ${n || ""} out`
            : `Discard ${n || ""}`
      }
      missing={missing}
      onSubmit={() => {
        mut((d) => {
          const x = d.vaccines.find((y) => y.id === v.id)!;
          if (how === "unlist") {
            d.coldUnlisted = {
              ...d.coldUnlisted,
              [fr.id]: [...(d.coldUnlisted?.[fr.id] ?? []), v.id],
            };
          } else {
            x[key] -= n;
            if (how === "move" && dest) x[sensorOf(dest.id).stock] += n;
          }
          d.seq += 1;
          d.audit.unshift({
            id: `a${d.seq}`,
            at: NOW.time,
            today: true,
            who: me,
            cat: "Cold chain",
            action:
              how === "unlist"
                ? "No longer listed in a fridge"
                : how === "move"
                  ? "Moved between fridges"
                  : "Discarded as unusable",
            details:
              how === "unlist"
                ? `${v.name} · ${fr.name}`
                : `${v.name} · batch ${v.batch} · ${n} doses${how === "move" ? ` · ${fr.name} to ${dest?.name}` : ` · ${why!.toLowerCase()} · out of ${fr.name}`}`,
            witness: null,
            tags: how === "discard" ? ["wastage"] : [],
          });
        });
        say(
          how === "unlist"
            ? `${v.name} is no longer listed in ${fr.name}.`
            : how === "move"
              ? `${n} doses of ${v.name} moved to ${dest?.name}.`
              : `${n} doses of ${v.name} discarded: ${why!.toLowerCase()}. Booked as wastage.`,
        );
        onClose();
      }}
    >
      <Segments<How>
        label="What to do"
        value={how}
        onChange={setHow}
        options={[
          { value: "move", label: "Move elsewhere" },
          { value: "discard", label: "Discard as unusable" },
          { value: "unlist", label: "Stop listing here" },
        ]}
      />
      {how === "unlist" ? (
        <p className="text-cap text-tk-ink-2 m-0">
          Removes the line from this fridge&apos;s list. The ledger keeps its history.
        </p>
      ) : (
        <>
          <Field label="Doses">
            {(ids) => (
              <NumberInput
                {...ids}
                label="Doses"
                value={qty}
                onChange={setQty}
                unit="doses"
                min={0}
                max={have}
              />
            )}
          </Field>
          {how === "move" ? (
            <PickField
              label="Move to"
              value={to}
              onChange={setTo}
              options={others.map((x) => ({ value: x.id, label: `${x.name}, ${x.place}` }))}
            />
          ) : (
            <RadioGroup
              label="Why they cannot be used"
              value={why}
              onChange={setWhy}
              options={WHY.map((w) => ({ value: w, label: w }))}
            />
          )}
          {how === "discard" ? (
            <p className="text-cap text-tk-ink-3 m-0">
              Booked as wastage with your name and the reason, in the audit trail.
            </p>
          ) : null}
        </>
      )}
    </FormDialog>
  );
}

/* ─── The section ───────────────────────────────────────────────────────────────────────────────────── */

const flagTone = (n: number): Health => (n ? "caution" : "ok");

/** The cold chain for every fridge, or for one (`only`): the Main store shows its cold room alone. */
export function ColdChain({ only }: { only?: string }) {
  const { s, say } = usePharm();
  const fridges = only ? s.fridges.filter((f) => f.id === only) : s.fridges;
  const [selId, setSel] = useState(fridges[0]?.id ?? "");
  const [range, setRange] = useState<Range>("day");
  const [rec, setRec] = useState(false);
  const [act, setAct] = useState<Excursion | null>(null);
  const [out, setOut] = useState<Vaccine | null>(null);
  const fr = fridges.find((f) => f.id === selId) ?? fridges[0];
  if (!fr) return <Quiet>No fridge or cold room is set up.</Quiet>;
  const sens = sensorOf(fr.id);
  const v = coldNow(fr.id);
  const exc = [...excursions(fr.id)].reverse();
  const open = openExcursions(s, fr);
  const s24 = series(sens, COLD_NOW - DAY, COLD_NOW, 10 * MIN).map((x) => x.v);
  const s30 = series(sens, COLD_NOW - 30 * DAY, COLD_NOW, 10 * MIN);
  const inRange =
    Math.round((s30.filter((x) => x.v >= LOW && x.v <= HIGH).length / s30.length) * 1000) / 10;
  const am = reading(s, fr.id, TODAY, "am");
  const pm = reading(s, fr.id, TODAY, "pm");
  const unlisted = s.coldUnlisted?.[fr.id] ?? [];
  const kept = s.vaccines.filter((x) => !unlisted.includes(x.id));
  const figure = (label: string, value: React.ReactNode, note?: string) => (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-cap text-tk-ink-3">{label}</span>
      <span className={cx("text-head text-tk-ink font-semibold", NUM)}>{value}</span>
      {note ? <span className="text-cap text-tk-ink-3">{note}</span> : null}
    </div>
  );
  return (
    <div className="@container flex min-w-0 flex-col gap-4">
      <Banner
        title="Sensor readings are simulated"
        icon={<ThermometerSnowflakeIcon {...ICON} className="size-4" />}
      >
        The real desk reads each fridge&apos;s temperature logger. The am and pm readings are still
        read off the thermometer and typed.
      </Banner>

      {fridges.length > 1 ? (
        <div role="group" aria-label="Fridges" className="grid gap-3 @2xl:grid-cols-2">
          {fridges.map((f) => {
            const now = coldNow(f.id);
            const n = openExcursions(s, f).length;
            const on = f.id === fr.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={on}
                onClick={() => setSel(f.id)}
                className={cx(
                  "rounded-panel bg-tk-surface ease-tk flex flex-col gap-1.5 border p-3 text-left transition-colors duration-100 motion-reduce:transition-none",
                  on ? "border-tk-accent-line" : "border-tk-line hover:bg-tk-hover",
                  FOCUS,
                )}
              >
                <span className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-ui text-tk-ink font-semibold">{f.name}</span>
                  <Code>{sensorOf(f.id).no}</Code>
                </span>
                <span
                  className={cx(
                    "text-title font-semibold",
                    NUM,
                    coldState(now) === "ok" ? "text-tk-ink" : FLAG_TEXT.critical,
                  )}
                >
                  {deg(now)}
                </span>
                <span className="flex flex-wrap gap-1.5">
                  <TempTag v={now} />
                  {n ? <StatusTag tone={flagTone(n)}>{n} to act on</StatusTag> : null}
                </span>
                <span className="text-cap text-tk-ink-3">
                  {f.place} · simulated, {NOW.time}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,17rem)]">
        <Panel
          title={`${fr.name} · trend`}
          aside={`${sens.model} · ${fr.place}`}
          actions={
            <Segments<Range>
              label="Range"
              value={range}
              onChange={setRange}
              options={[
                { value: "day", label: "24 h" },
                { value: "week", label: "7 days" },
                { value: "month", label: "30 days" },
              ]}
            />
          }
          pad
        >
          <TempTrend key={`${fr.id}${range}`} id={fr.id} range={range} />
        </Panel>
        <Panel title={`${sens.no} now`} actions={<TempTag v={v} />} pad>
          <div className="grid grid-cols-2 gap-3">
            {figure(
              "Now",
              <span className={coldState(v) === "ok" ? undefined : FLAG_TEXT.critical}>
                {deg(v)}
              </span>,
              `Simulated · ${NOW.time}`,
            )}
            {figure("In range, 30 days", `${inRange}%`)}
            {figure("24 h lowest", deg(Math.min(...s24)))}
            {figure("24 h highest", deg(Math.max(...s24)))}
          </div>
          <div className="border-tk-line flex flex-col gap-2 border-t pt-3">
            <span className="text-ui text-tk-ink font-semibold">Today&apos;s chart readings</span>
            <div className="grid grid-cols-2 gap-3">
              {figure("am", am ? deg(am.v, 0) : "Not yet", am ? am.by : "Due at 08:00")}
              {figure("pm", pm ? deg(pm.v, 0) : "Not yet", pm ? pm.by : "Due after 14:00")}
            </div>
            <span>
              <Button size="s" onClick={() => setRec(true)}>
                Record a reading
              </Button>
            </span>
          </div>
        </Panel>
      </div>

      <FridgeStrip
        title={`In this ${fr.id === "f2" ? "cold room" : "fridge"}`}
        where={fr.name}
        items={kept.map((x) => ({ v: x, doses: x[sens.stock] }))}
        onTake={setOut}
      />

      <div className="grid items-start gap-4">
        <Panel
          title="Excursions, last 30 days"
          count={open.length}
          aside="Outside 2–8 °C for 30 minutes or more (sample rule)."
        >
          {exc.length ? (
            <Lines label="Excursions">
              {exc.map((e, i) => {
                const a = ackOf(s, fr, e);
                return (
                  <Line
                    key={e.id}
                    title={`${e.kind === "high" ? "Up to" : "Down to"} ${deg(e.peak)}`}
                    note={`${dayWord(e.start)} ${hm(e.start)}–${hm(e.end + 5 * MIN)} · ${dur(e.mins)} outside 2–8 °C${a ? ` · ${a.actions.join(", ")}` : ""}`}
                    tags={
                      <>
                        <StatusTag tone="critical">{excWord(e)}</StatusTag>
                        {a ? (
                          <Tag state="done">
                            Acted on
                            {a.by !== "Recorded" ? ` · ${a.by}${a.at ? `, ${a.at}` : ""}` : ""}
                          </Tag>
                        ) : (
                          <Tag state="doing">To act on</Tag>
                        )}
                      </>
                    }
                    action={
                      a ? undefined : (
                        <Button
                          size="s"
                          tone={i === 0 ? "primary" : "secondary"}
                          onClick={() => setAct(e)}
                        >
                          Record what was done
                        </Button>
                      )
                    }
                  />
                );
              })}
            </Lines>
          ) : (
            <Quiet>None. It stayed in range.</Quiet>
          )}
        </Panel>
      </div>

      <Panel
        title="Monthly temperature chart · December 2026"
        aside="The paper form's layout, filled from the typed readings and the device. Shaded rows are outside 2–8 °C."
        actions={
          <Button
            size="s"
            tone="ghost"
            onClick={() => say(`The chart for ${fr.name}: nothing prints in this preview`)}
            aria-label={`Print the chart for ${fr.name}`}
            icon={<PrinterIcon {...ICON} className="size-4" />}
          >
            Print
          </Button>
        }
        pad
      >
        <MonthChart fr={fr} />
      </Panel>

      {rec ? <RecordDialog fr={fr} onClose={() => setRec(false)} /> : null}
      {act ? <ActDialog fr={fr} e={act} onClose={() => setAct(null)} /> : null}
      {out ? <TakeOutDialog fr={fr} v={out} onClose={() => setOut(null)} /> : null}
    </div>
  );
}

/**
 * What a fridge holds, as small cards in one row. The row drifts sideways by itself so every
 * line passes in view; it stops while a pointer or the keyboard is in it, and never moves when
 * the viewer asks for reduced motion. It can always be scrolled by hand or with the arrows.
 */
function FridgeStrip({
  title,
  where,
  items,
  onTake,
}: {
  title: string;
  where: string;
  items: { v: Vaccine; doses: number }[];
  onTake: (v: Vaccine) => void;
}) {
  const ref = useRef<HTMLUListElement>(null);
  const held = useRef(false);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let last = performance.now();
    let wait = 0;
    let pos = el.scrollLeft;
    const tick = (t: number) => {
      const dt = Math.min(64, t - last);
      last = t;
      const end = el.scrollWidth - el.clientWidth;
      if (end > 1 && !held.current) {
        if (wait > 0) wait -= dt;
        else if (pos >= end - 0.5) {
          wait = 1600;
          pos = 0;
          el.scrollTo({ left: 0, behavior: "smooth" });
        } else {
          if (Math.abs(el.scrollLeft - pos) > 2 && el.scrollLeft > 0) pos = el.scrollLeft;
          pos = Math.min(end, pos + dt * 0.03);
          el.scrollLeft = pos;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, items.length]);
  const step = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * 176 * 2, behavior: "smooth" });
  const n = items.filter((x) => x.doses > 0).length;
  return (
    <Panel
      title={title}
      count={n}
      actions={
        <div className="flex items-center gap-1">
          <Button size="s" tone="ghost" onClick={() => setPaused((p) => !p)}>
            {paused ? "Play" : "Pause"}
          </Button>
          <Button
            size="s"
            tone="ghost"
            aria-label="Scroll back"
            onClick={() => step(-1)}
            icon={<ChevronLeftIcon {...ICON} className="size-4" />}
          />
          <Button
            size="s"
            tone="ghost"
            aria-label="Scroll on"
            onClick={() => step(1)}
            icon={<ChevronRightIcon {...ICON} className="size-4" />}
          />
        </div>
      }
    >
      <ul
        ref={ref}
        aria-label={`Kept in ${where}`}
        onPointerEnter={() => (held.current = true)}
        onPointerLeave={() => (held.current = false)}
        onFocus={() => (held.current = true)}
        onBlur={() => (held.current = false)}
        className="flex snap-x [scrollbar-width:thin] gap-2 overflow-x-auto p-3"
      >
        {items.map(({ v, doses }) => (
          <li
            key={v.id}
            className="border-tk-line bg-tk-surface flex w-44 shrink-0 flex-col gap-1 rounded-md border p-2.5"
          >
            <span
              className="text-ui text-tk-ink line-clamp-2 min-h-10 font-semibold"
              title={v.name}
            >
              {v.name}
            </span>
            <span className="text-cap text-tk-ink-3 truncate">
              Batch <Code>{v.batch}</Code>
            </span>
            <span className="flex items-center justify-between gap-2">
              <span className={cx("text-cap", doses ? "text-tk-ink" : "text-tk-ink-3", NUM)}>
                {doses ? `${doses} doses` : "None here"}
              </span>
              <Button
                size="s"
                tone="ghost"
                aria-label={`Take ${v.name} out`}
                onClick={() => onTake(v)}
              >
                Take out
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Today's am or pm chart reading for a fridge, or null while it is not yet due or typed. */
export const todayReading = (s: PharmState, id: string, slot: Slot) => reading(s, id, TODAY, slot);

/** The reading for a page's figure strip: value and its time, never a limit. */
export function coldFigure(fr: Fridge) {
  const v = coldNow(fr.id);
  return {
    value: deg(v),
    note: `${coldState(v) === "ok" ? "In range 2–8 °C" : STATE_WORD[coldState(v)]} · simulated, ${NOW.time}`,
  };
}
