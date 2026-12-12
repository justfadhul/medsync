/**
 * The store's sums, after the canvas "Stock › Main store": what each place holds and has on its way, days of cover,
 * months of stock, first-expiry picks, vouchers out and their confirmation, and the top-up a place is due.
 * All figures come from the demo's batches, levels and invented use; money is invented UGX per issue unit.
 */
import type { Batch, PharmState, PlaceId, Voucher } from "./pharmacy-data";

import { MEDS, NOW, PLACES } from "./pharmacy-data";
import { INFO } from "./pharmacy-med-info";

/** Places the store supplies. The immunisation clinic gets its vaccines from the national programme. */
export const SUPPLIED: PlaceId[] = ["disp", "wardA", "wardB"];
export const shortPlace = (id: string) => PLACES.find((p) => p.id === id)?.name ?? id;

export const live = (s: PharmState, med: string, place: PlaceId): Batch[] =>
  s.batches
    .filter((b) => b.med === med && b.place === place && !b.recalled)
    .sort((a, b) => a.months - b.months);
export const have = (s: PharmState, med: string, place: PlaceId) =>
  live(s, med, place).reduce((n, b) => n + b.units, 0);

/** Sent to a place and not yet confirmed there: vouchers and issued requisitions. */
export const onWay = (s: PharmState, med: string, place: PlaceId) =>
  s.store.vouchers
    .filter((v) => v.to === place && v.state === "on_the_way")
    .reduce((n, v) => n + v.lines.filter((l) => l.med === med).reduce((a, l) => a + l.qty, 0), 0) +
  s.reqs
    .filter((r) => r.from === place && r.state === "on_the_way")
    .reduce((n, r) => n + r.lines.filter((l) => l.med === med).reduce((a, l) => a + l.asked, 0), 0);

/** A place's share of the hospital's use, by the size of its top-up level. */
export function perDayAt(med: string, place: PlaceId): number {
  const i = INFO[med];
  if (!i) return 0;
  const mine = i.levels[place] ?? 0;
  const wards = SUPPLIED.reduce((n, p) => n + (i.levels[p] ?? 0), 0);
  if (place === "store") return i.usePerDay;
  return wards ? (i.usePerDay * mine) / wards : 0;
}

export type CoverBand = "none" | "week" | "month" | "plenty";
export const BAND_WORD: Record<CoverBand, string> = {
  none: "None left",
  week: "7 days or less",
  month: "8 to 30 days",
  plenty: "Over 30 days",
};
export interface PlaceLine {
  med: string;
  place: PlaceId;
  have: number;
  way: number;
  level: number;
  days: number | null;
  band: CoverBand;
}
/** Every line a supplied place keeps, with its cover counting what is already on its way. */
export function placeLines(s: PharmState): PlaceLine[] {
  const out: PlaceLine[] = [];
  for (const m of MEDS)
    for (const place of SUPPLIED) {
      const level = INFO[m.id]?.levels[place];
      if (!level) continue;
      const h = have(s, m.id, place);
      const way = onWay(s, m.id, place);
      const use = perDayAt(m.id, place);
      const days = use > 0 ? Math.floor((h + way) / use) : null;
      const band: CoverBand =
        h + way === 0
          ? "none"
          : days != null && days <= 7
            ? "week"
            : days != null && days <= 30
              ? "month"
              : "plenty";
      out.push({ med: m.id, place, have: h, way, level, days, band });
    }
  return out;
}

/** Months of stock in the store: here ÷ use per month. */
export const monthsOfStock = (s: PharmState, med: string) => {
  const use = (INFO[med]?.usePerDay ?? 0) * 30;
  return use > 0 ? have(s, med, "store") / use : null;
};
export type MosState = "out" | "short" | "ok" | "over" | "idle";
export const MOS_WORD: Record<MosState, string> = {
  out: "Out",
  short: "Short",
  ok: "In range",
  over: "Too much",
  idle: "Not moving",
};
export const mosState = (s: PharmState, med: string): MosState => {
  const m = monthsOfStock(s, med);
  if (have(s, med, "store") === 0) return "out";
  if (m == null) return "idle";
  return m < 2 ? "short" : m > 6 ? "over" : "ok";
};

export const cost = (med: string) => INFO[med]?.cost ?? 0;
export const valueAt = (s: PharmState, place: PlaceId) =>
  s.batches
    .filter((b) => b.place === place && !b.recalled)
    .reduce((n, b) => n + b.units * cost(b.med), 0);

/** First to expire, first out: the batches a quantity would be taken from. */
export function picks(s: PharmState, med: string, from: PlaceId, qty: number) {
  const parts: Voucher["lines"][number]["parts"] = [];
  let left = qty;
  for (const b of live(s, med, from)) {
    if (left <= 0) break;
    const take = Math.min(left, b.units);
    if (take > 0) parts.push({ batch: b.batch, expires: b.expires, months: b.months, qty: take });
    left -= take;
  }
  return parts;
}

let lastNo = 412;
/** Take stock off a place on a voucher. It counts at the other end only when confirmed. Mutates the draft. */
export function send(
  d: PharmState,
  who: string,
  v: { kind: Voucher["kind"]; from: PlaceId; to: PlaceId; why?: string; witness?: string | null },
  lines: { med: string; qty: number }[],
): Voucher | null {
  const out: Voucher["lines"] = [];
  for (const l of lines) {
    const parts = picks(d, l.med, v.from, l.qty);
    const qty = parts.reduce((n, p) => n + p.qty, 0);
    if (!qty) continue;
    for (const p of parts) {
      const b = d.batches.find(
        (x) => x.med === l.med && x.place === v.from && x.batch === p.batch && !x.recalled,
      )!;
      b.units -= p.qty;
    }
    out.push({ med: l.med, qty, parts });
  }
  if (!out.length) return null;
  lastNo += 1;
  const voucher: Voucher = {
    id: `TV-0${lastNo}`,
    ...v,
    at: `Today, ${NOW.time}`,
    state: "on_the_way",
    lines: out,
  };
  d.store.vouchers.unshift(voucher);
  d.seq += 1;
  d.audit.unshift({
    id: `a${d.seq}`,
    at: NOW.time,
    today: true,
    who,
    cat: "Stock movement",
    action: `${v.kind}: issued on a voucher`,
    details: `${voucher.id} · ${shortPlace(v.from)} to ${shortPlace(v.to)} · ${out
      .map((l) => `${MEDS.find((m) => m.id === l.med)?.name ?? l.med} ${l.qty}`)
      .join(", ")}${v.why ? ` · ${v.why}` : ""}`,
    witness: v.witness ?? null,
    tags: [],
  });
  return voucher;
}

/** The place confirms the voucher arrived: only now does it count on their shelf. Mutates the draft. */
export function confirm(d: PharmState, who: string, id: string, note: string) {
  const v = d.store.vouchers.find((x) => x.id === id);
  if (!v || v.state === "confirmed") return;
  v.state = "confirmed";
  v.note = note.trim() || undefined;
  for (const l of v.lines)
    for (const p of l.parts) {
      const b = d.batches.find(
        (x) => x.med === l.med && x.place === v.to && x.batch === p.batch && !x.recalled,
      );
      if (b) b.units += p.qty;
      else {
        d.seq += 1;
        d.batches.push({
          id: `b${d.seq}`,
          med: l.med,
          place: v.to,
          batch: p.batch,
          expires: p.expires,
          months: p.months,
          units: p.qty,
        });
      }
    }
  d.seq += 1;
  d.audit.unshift({
    id: `a${d.seq}`,
    at: NOW.time,
    today: true,
    who,
    cat: "Stock movement",
    action: "Receipt confirmed",
    details: `${v.id} · ${shortPlace(v.to)}${v.note ? ` · difference: ${v.note}` : ""}`,
    witness: null,
    tags: [],
  });
}

/** What a place's top-up run would carry: back to its level, less what it has and what is on its way. */
export function runLines(s: PharmState, place: PlaceId) {
  return placeLines(s)
    .filter((l) => l.place === place)
    .map((l) => {
      const want = Math.max(0, l.level - l.have - l.way);
      return { med: l.med, want, qty: Math.min(want, have(s, l.med, "store")) };
    })
    .filter((l) => l.want > 0);
}

export const RUN_DAY: Record<string, { when: string; due: boolean }> = {
  disp: { when: "Every weekday · due today", due: true },
  wardA: { when: "Monday and Friday · due today", due: true },
  wardB: { when: "Tuesday and Thursday · next on Tuesday 15 December", due: false },
};

/** One place holds far more than it uses while another is short of the same line. */
export function transfers(s: PharmState) {
  const lines = placeLines(s);
  const out: { key: string; med: string; from: PlaceId; to: PlaceId; qty: number }[] = [];
  for (const short of lines.filter((l) => l.band === "none" || l.band === "week"))
    for (const rich of lines.filter(
      (l) => l.med === short.med && l.place !== short.place && l.have > l.level,
    )) {
      const qty = Math.min(rich.have - rich.level, short.level - short.have - short.way);
      if (qty > 0)
        out.push({
          key: `${short.med}:${rich.place}:${short.place}`,
          med: short.med,
          from: rich.place,
          to: short.place,
          qty,
        });
    }
  return out;
}

/** Month text ("Mar 2028") to months from the demo's today, December 2026. */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function monthsFromNow(text: string): number | null {
  const m = /^([A-Za-z]{3})[a-z]* (20\d\d)$/.exec(text.trim());
  if (!m) return null;
  const i = MONTHS.findIndex((x) => x.toLowerCase() === m[1]!.toLowerCase());
  if (i < 0) return null;
  return (Number(m[2]) - 2026) * 12 + (i - 11);
}
export const tidyMonth = (text: string) => {
  const m = /^([A-Za-z]{3})[a-z]* (20\d\d)$/.exec(text.trim());
  return m ? `${m[1]![0]!.toUpperCase()}${m[1]!.slice(1).toLowerCase()} ${m[2]}` : text.trim();
};
