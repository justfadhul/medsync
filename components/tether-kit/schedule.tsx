"use client";

import type { Hue } from "./tag";
import type { ReactNode } from "react";

import { ARRIVE, cx, EASE, FOCUS, LABEL, NUM, ONE_LINE } from "./core";
import { Avatar } from "./surface";
import { HUE_EDGE, HUE_FILL } from "./tag";

/** Minutes since midnight to "7:30". */
export const clockOf = (min: number) =>
  `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;

export type SlotLook = "booked" | "now" | "done" | "missed" | "risk";
/* Cool looks only: a slot is work, so it never takes a health colour (rule C1). Each look also has its word in the legend. */
const SLOT: Record<SlotLook, string> = {
  booked: "border-tk-line-strong bg-tk-surface text-tk-ink",
  now: "border-2 border-tk-brand bg-tk-surface text-tk-ink",
  done: "border-transparent bg-tk-sunk text-tk-ink-2",
  missed: "border-dashed border-tk-ink-3 bg-tk-surface text-tk-ink-3 line-through",
  risk: "border-tk-accent-line bg-tk-accent-tint text-tk-accent",
};
export interface Slot {
  id: string;
  row: string;
  /** Minutes since midnight. */
  start: number;
  end: number;
  title: string;
  look: SlotLook;
  /** The kind of work, as a place hue (rule C6). A booked slot wears it, a slot happening now wears it inside the lilac edge; done, missed and risk keep their look. */
  hue?: Hue;
}
export interface ScheduleRow {
  id: string;
  name: string;
  sub?: string;
  /** The avatar's hue: the person's role, named in the caller's legend. */
  hue?: Hue;
  /** With it the row holds this message and no slots: "Off sick; clinic moved to room 3". */
  notice?: string;
}
export interface ScheduleGridProps {
  label: string;
  /** First and last hour on the axis, 0 to 24. */
  from: number;
  to: number;
  /** Minutes since midnight; draws the line. */
  now?: number;
  rows: readonly ScheduleRow[];
  slots: readonly Slot[];
  /** The legend: each look in the caller's words. */
  looks: Record<SlotLook, string>;
  /** A second legend for slot hues: each kind of work in the caller's words. */
  kinds?: readonly { hue: Hue; label: string }[];
  /** The open slot and its detail card, anchored under it. */
  active?: string | null;
  onSlot: (id: string | null) => void;
  detail?: (slot: Slot) => ReactNode;
  /** A full-width line above the rows: "All covered". */
  summary?: { title: string; note: string; message?: string };
  words: { who: string; gap: (minutes: number) => string; foot?: string };
}

/**
 * A day by person: one row each, time across, a slot per visit. The look of a slot is its state; the line is now;
 * a short gap between two slots is written in. Wide it is a grid; narrow, each person becomes a list of their
 * slots, so it never scrolls sideways (rule L3).
 */
export function ScheduleGrid({
  label,
  from,
  to,
  now,
  rows,
  slots,
  looks,
  kinds,
  active,
  onSlot,
  detail,
  summary,
  words,
}: ScheduleGridProps) {
  const S = from * 60;
  const span = (to - from) * 60;
  const pct = (min: number) => `${((min - S) / span) * 100}%`;
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  const hour = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "am" : "pm"}`;
  const open = slots.find((s) => s.id === active);
  const mine = (row: string) =>
    slots.filter((s) => s.row === row).sort((a, b) => a.start - b.start);
  /** In the grid a slot is drawn only where it falls inside the hours shown. */
  const seen = (row: string) => mine(row).filter((x) => x.end > S && x.start < S + span);
  const lo = (min: number) => Math.max(S, min);
  const hi = (min: number) => Math.min(S + span, min);
  const nowIn = now != null && now >= S && now <= S + span;
  const legend = (
    <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0">
      {(Object.keys(looks) as SlotLook[]).map((k) => (
        <li
          key={k}
          className={cx("text-cap text-tk-ink-3 inline-flex items-center gap-1.5", ONE_LINE)}
        >
          <span className={cx("rounded-mark size-2.5 border", SLOT[k])} />
          {looks[k]}
        </li>
      ))}
      {kinds?.map((k) => (
        <li
          key={k.hue}
          className={cx("text-cap text-tk-ink-3 inline-flex items-center gap-1.5", ONE_LINE)}
        >
          <span className={cx("rounded-mark size-2.5 border", HUE_FILL[k.hue], HUE_EDGE[k.hue])} />
          {k.label}
        </li>
      ))}
    </ul>
  );
  const button = (s: Slot, cls: string, style?: { left: string; width: string }) => (
    <button
      key={s.id}
      type="button"
      aria-expanded={s.id === active}
      onClick={() => onSlot(s.id === active ? null : s.id)}
      style={style}
      title={`${s.title} · ${clockOf(s.start)} to ${clockOf(s.end)} · ${looks[s.look]}`}
      className={cx(
        "rounded-ctl flex flex-col justify-center overflow-hidden border px-2 text-left",
        FOCUS,
        EASE,
        s.hue && s.look === "booked"
          ? cx(HUE_FILL[s.hue], HUE_EDGE[s.hue])
          : s.hue && s.look === "now"
            ? cx(HUE_FILL[s.hue], "border-tk-brand border-2")
            : SLOT[s.look],
        s.id === active && "ring-tk-accent ring-2",
        cls,
      )}
    >
      <span
        aria-hidden
        className={cx("text-cap font-medium", style && "@[4.5rem]:hidden", !style && "hidden")}
      >
        {s.title
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w.charAt(0).toUpperCase())
          .join("")}
      </span>
      <span
        className={cx("text-cap font-medium", style && "hidden @[4.5rem]:block", style && ONE_LINE)}
      >
        {s.title}
      </span>
      <span
        className={cx(
          "font-tk-mono text-micro opacity-80",
          ONE_LINE,
          NUM,
          style && "hidden @[9rem]:block",
        )}
      >
        {clockOf(s.start)} – {clockOf(s.end)}
      </span>
    </button>
  );
  return (
    <div className="@container">
      {/* Wide: the grid */}
      <div role="group" aria-label={label} className="relative hidden @4xl:block">
        <div className="grid grid-cols-[12rem_minmax(0,1fr)]">
          <div
            className={cx(
              "border-tk-line bg-tk-sunk flex h-8 items-center border-r border-b px-3",
              LABEL,
            )}
          >
            {words.who}
          </div>
          <div className="border-tk-line bg-tk-sunk relative h-8 border-b">
            {hours.map((h) => (
              <span
                key={h}
                style={{ left: pct(h * 60) }}
                className={cx(
                  "font-tk-mono text-micro text-tk-ink-3 absolute top-0 flex h-full items-center pl-1.5",
                  ONE_LINE,
                  NUM,
                )}
              >
                {hour(h)}
              </span>
            ))}
            {nowIn ? (
              <span
                style={{ left: pct(now!) }}
                className={cx(
                  "rounded-mark bg-tk-brand font-tk-mono text-micro text-tk-on-brand absolute top-1 z-10 -translate-x-1/2 px-1 font-medium",
                  NUM,
                )}
              >
                {clockOf(now!)}
              </span>
            ) : null}
          </div>
          {summary ? (
            <>
              <div className="border-tk-line flex min-h-11 flex-col justify-center border-r border-b px-3">
                <span className="text-ui text-tk-ink font-medium">{summary.title}</span>
                <span className={cx("font-tk-mono text-micro text-tk-ink-3", NUM)}>
                  {summary.note}
                </span>
              </div>
              <div className="border-tk-line flex items-center border-b p-1.5">
                {summary.message ? (
                  <span className="rounded-ctl border-tk-line-strong text-cap text-tk-ink-2 flex min-h-7 w-full items-center border border-dashed px-2">
                    {summary.message}
                  </span>
                ) : null}
              </div>
            </>
          ) : null}
          {rows.map((r) => {
            const list = seen(r.id);
            return (
              <div key={r.id} className="col-span-2 grid grid-cols-subgrid">
                <div className="border-tk-line flex h-14 items-center gap-2.5 border-r border-b px-3">
                  <Avatar name={r.name} hue={r.hue} />
                  <span className="flex min-w-0 flex-col">
                    <span
                      className={cx(
                        "text-ui font-medium",
                        r.notice ? "text-tk-ink-3" : "text-tk-ink",
                      )}
                    >
                      {r.name}
                    </span>
                    {r.sub ? (
                      <span className={cx("font-tk-mono text-micro text-tk-ink-3", NUM)}>
                        {r.sub}
                      </span>
                    ) : null}
                  </span>
                </div>
                <div className="border-tk-line relative h-14 border-b">
                  {hours.map((h) => (
                    <span
                      key={h}
                      style={{ left: pct(h * 60) }}
                      className="border-tk-line absolute inset-y-0 border-l border-dashed"
                    />
                  ))}
                  {r.notice ? (
                    <span className="rounded-ctl border-tk-line-strong bg-tk-bg text-cap text-tk-ink-2 absolute inset-2 flex items-center border border-dashed px-2">
                      {r.notice}
                    </span>
                  ) : (
                    <>
                      {list.map((s, i) => {
                        const prev = list[i - 1];
                        const gap = prev ? s.start - prev.end : 0;
                        return prev &&
                          gap >= 10 &&
                          gap <= 30 &&
                          prev.end >= S &&
                          s.start <= S + span ? (
                          <span
                            key={`g-${s.id}`}
                            style={{ left: pct(prev.end), width: `${(gap / span) * 100}%` }}
                            className="border-tk-ink-4 absolute top-1/2 flex -translate-y-1/2 items-center justify-center border-t border-dotted"
                          >
                            <span
                              className={cx(
                                "bg-tk-bg font-tk-mono text-micro text-tk-ink-3 -mt-px px-0.5",
                                NUM,
                              )}
                            >
                              {words.gap(gap)}
                            </span>
                          </span>
                        ) : null;
                      })}
                      {list.map((s) =>
                        button(s, "@container absolute inset-y-2", {
                          left: pct(lo(s.start)),
                          width: `calc(${((hi(s.end) - lo(s.start)) / span) * 100}% - 2px)`,
                        }),
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {nowIn ? (
          <span
            aria-hidden
            style={{ left: `calc(12rem + (100% - 12rem) * ${(now! - S) / span})` }}
            className="border-tk-ink pointer-events-none absolute top-8 bottom-0 border-l"
          />
        ) : null}
        {open && detail && open.end > S && open.start < S + span ? (
          <div
            style={{
              top: `calc(${2 + (summary ? 2.75 : 0) + (rows.findIndex((r) => r.id === open.row) + 1) * 3.5}rem + 2px)`,
              left: `min(calc(12rem + (100% - 12rem) * ${(lo(open.start) - S) / span}), calc(100% - 20.5rem))`,
            }}
            className={cx(
              "rounded-panel border-tk-line-strong bg-tk-surface shadow-tk-float absolute z-20 w-80 border p-3",
              ARRIVE,
            )}
          >
            {detail(open)}
          </div>
        ) : null}
      </div>
      {/* Narrow: a list by person */}
      <div className="flex flex-col @4xl:hidden">
        {summary ? (
          <div className="border-tk-line flex flex-col border-b px-3 py-1.5">
            <span className="text-ui text-tk-ink font-medium">{summary.title}</span>
            <span className="text-cap text-tk-ink-3">{summary.message ?? summary.note}</span>
          </div>
        ) : null}
        {rows.map((r) => (
          <div
            key={r.id}
            className="border-tk-line flex flex-col gap-1.5 border-b px-3 py-2 last:border-b-0"
          >
            <span className="flex items-center gap-2">
              <Avatar name={r.name} size="s" hue={r.hue} />
              <span className="text-ui text-tk-ink font-medium">{r.name}</span>
              {r.sub ? (
                <span className={cx("font-tk-mono text-micro text-tk-ink-3", NUM)}>{r.sub}</span>
              ) : null}
            </span>
            {r.notice ? (
              <span className="text-cap text-tk-ink-2">{r.notice}</span>
            ) : (
              <span className="flex flex-wrap gap-1">
                {mine(r.id).map((s) => button(s, "min-h-9 py-0.5"))}
              </span>
            )}
            {open && open.row === r.id && detail ? (
              <div
                className={cx(
                  "rounded-card border-tk-line-strong bg-tk-surface border p-3",
                  ARRIVE,
                )}
              >
                {detail(open)}
              </div>
            ) : null}
          </div>
        ))}
      </div>
      <div className="border-tk-line flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t px-3 py-2">
        {legend}
        {words.foot ? <p className="text-cap text-tk-ink-3 m-0">{words.foot}</p> : null}
      </div>
    </div>
  );
}
