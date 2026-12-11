"use client";

/**
 * The visit ticket, as staff see it (ADR 0490: one ticket). The same facts as the patient's own ticket, in the
 * staff kit's plain materials: a hairline card, a dashed tear line, the stub on the sunk tint. No paper cut-outs,
 * no shadow, no colour of its own. Build it from `ticketView()` in packages/patient-core and the screen's copy:
 * the kit holds no words.
 *
 * What it must never do: show a position, a count ahead or a wait (MR4); colour the payment (MR5); draw a
 * barcode or QR that nothing scans. A visit with no code says so in words, so the desk asks.
 */
import type { ReactNode } from "react";
import { ArrowRightIcon } from "lucide-react";

import { cx, ICON, LABEL, NUM } from "./core";

/** "K7M 42Q" read as "K, 7, M. 4, 2, Q": a code is spoken a character at a time, in its groups. */
export function spokenCode(code: string): string {
  return code
    .split(/\s+/)
    .filter(Boolean)
    .map((g) => g.split("").join(", "))
    .join(". ");
}

export interface TicketProps {
  /** The ticket's name for screen readers: "Visit ticket, Tuesday 2 December". */
  label: string;
  hospitalName: string;
  /** "SH": shown in a square beside the hospital. */
  hospitalInitials?: string;
  /** The small line under the hospital: "Visit ticket". */
  kicker?: string;
  /** "2" */
  day: string;
  /** "Tuesday · December" */
  dayLine: string;
  /** "08:00 to 10:00" for a clinic day, "10:40" for a doctor's time. A " to " is drawn as an arrow. */
  window: string;
  /** "Seen in turn" or "Come 15 minutes early": never a position, a count ahead or a wait (MR4). */
  note?: string;
  /** Where the visit stands at the desk, as a workflow Tag ("Booked", "Checked in"). */
  status?: ReactNode;
  /** Clinic, room, block. */
  details: readonly { label: string; value: string }[];
  /** Who the ticket is for: { label: "Patient", value: "…" }. */
  holder?: { label: string; value: string };
  /** The desk code, grouped ("K7M 42Q"); null when the visit has none. */
  code: string | null;
  /** Over the code: "Desk code". */
  codeLabel: string;
  /** Under the code: "The patient reads this code at the desk". */
  codeHint?: string;
  /** Shown in the code's place when there is none: "No code". */
  noCode: string;
  /** On the stub, above the code: the payment line (TicketLine). */
  children?: ReactNode;
  /** Under the stub: what the desk can do with this ticket (Buttons). */
  actions?: ReactNode;
  /** One row per visit for a list: the day, the clinic and window, the code. */
  compact?: boolean;
  /** "Tue": the compact ticket's weekday over the day. */
  weekday?: string;
  className?: string;
}

/** "08:00 to 10:00" drawn with an arrow; the words are kept for screen readers. */
function TicketWindow({ window: w, className }: { window: string; className?: string }) {
  const parts = w.split(" to ");
  if (parts.length !== 2) return <span className={cx(NUM, className)}>{w}</span>;
  return (
    <span className={cx("inline-flex flex-wrap items-center gap-1.5", NUM, className)}>
      <span className="sr-only">{w}</span>
      <span aria-hidden>{parts[0]}</span>
      <ArrowRightIcon {...ICON} className="text-tk-ink-3 size-4 shrink-0" />
      <span aria-hidden>{parts[1]}</span>
    </span>
  );
}

function Code({ p, size }: { p: TicketProps; size: "fig" | "title" }) {
  return p.code ? (
    <span
      aria-label={spokenCode(p.code)}
      className={cx(
        "font-tk-mono text-tk-ink font-semibold tracking-widest",
        size === "fig" ? "text-fig" : "text-title",
        NUM,
      )}
    >
      {p.code}
    </span>
  ) : (
    <span className={cx("text-tk-ink-2 font-medium", size === "fig" ? "text-title" : "text-ui")}>
      {p.noCode}
    </span>
  );
}

/**
 * The visit ticket. It lies sideways when it has 36rem of room and stands up below that: a container query, so it
 * follows its column, not the screen. `compact` gives one row per visit for a list.
 */
export function Ticket(p: TicketProps) {
  if (p.compact) return <TicketCompact {...p} />;
  return (
    <div className={cx("@container/ticket w-full min-w-0", p.className)}>
      <article
        aria-label={p.label}
        className="border-tk-line-strong bg-tk-surface rounded-card flex min-w-0 flex-col overflow-hidden border @[36rem]/ticket:flex-row"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-4 p-4">
          <div className="flex flex-wrap items-start gap-2.5">
            {p.hospitalInitials ? (
              <span
                aria-hidden
                className="border-tk-line-strong text-tk-ink-2 text-cap rounded-ctl grid size-8 shrink-0 place-items-center border font-semibold"
              >
                {p.hospitalInitials}
              </span>
            ) : null}
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-body text-tk-ink font-semibold">{p.hospitalName}</span>
              {p.kicker ? <span className={LABEL}>{p.kicker}</span> : null}
            </div>
            {p.status}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className={cx("text-fig text-tk-ink font-semibold", NUM)}>{p.day}</span>
            <div className="flex min-w-0 flex-col">
              <span className={LABEL}>{p.dayLine}</span>
              <TicketWindow window={p.window} className="text-head text-tk-ink font-semibold" />
              {p.note ? <span className="text-ui text-tk-ink-2">{p.note}</span> : null}
            </div>
          </div>

          {p.details.length ? (
            <dl className="m-0 flex flex-wrap gap-x-6 gap-y-2">
              {p.details.map((d) => (
                <div key={d.label} className="flex min-w-24 flex-col">
                  <dt className={LABEL}>{d.label}</dt>
                  <dd className="text-ui text-tk-ink m-0 font-medium">{d.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>

        {/* The stub: past a dashed tear line, across the ticket when it stands up and down it when it lies. */}
        <div className="border-tk-line-strong bg-tk-sunk flex min-w-0 flex-col gap-3 border-t border-dashed p-4 @[36rem]/ticket:w-72 @[36rem]/ticket:shrink-0 @[36rem]/ticket:border-t-0 @[36rem]/ticket:border-l">
          {p.holder ? (
            <div className="flex min-w-0 flex-col">
              <span className={LABEL}>{p.holder.label}</span>
              <span className="text-title text-tk-ink font-semibold">{p.holder.value}</span>
            </div>
          ) : null}
          {p.children}
          <div className="mt-auto flex flex-col">
            <span className={LABEL}>{p.codeLabel}</span>
            <Code p={p} size="fig" />
            {p.codeHint ? <span className="text-cap text-tk-ink-3">{p.codeHint}</span> : null}
          </div>
          {p.actions ? <div className="flex flex-wrap gap-2">{p.actions}</div> : null}
        </div>
      </article>
    </div>
  );
}

/** One row per visit: the day, a tear line, the clinic and window, a tear line, the code. */
function TicketCompact(p: TicketProps) {
  const first = p.details[0];
  return (
    <article
      aria-label={p.label}
      className={cx(
        "border-tk-line-strong bg-tk-surface rounded-card flex min-w-0 items-stretch overflow-hidden border",
        p.className,
      )}
    >
      <div className="bg-tk-sunk flex w-14 shrink-0 flex-col items-center justify-center px-1 py-2">
        {p.weekday ? <span className={LABEL}>{p.weekday}</span> : null}
        <span className={cx("text-head text-tk-ink font-semibold", NUM)}>{p.day}</span>
      </div>
      <div className="border-tk-line-strong flex min-w-0 flex-1 flex-col justify-center border-l border-dashed px-3 py-2">
        <span className="text-ui text-tk-ink font-semibold">
          {first ? first.value : p.hospitalName}
        </span>
        <span className="text-cap text-tk-ink-2 flex flex-wrap items-center gap-x-1.5">
          <TicketWindow window={p.window} />
          {p.note ? <span>· {p.note}</span> : null}
        </span>
        {p.holder ? <span className="text-cap text-tk-ink-3">{p.holder.value}</span> : null}
      </div>
      <div className="border-tk-line-strong flex shrink-0 flex-col items-end justify-center gap-1 border-l border-dashed px-3 py-2">
        {p.status}
        <Code p={p} size="title" />
      </div>
    </article>
  );
}

/**
 * A line on the ticket's stub: the payment ("UGX 20,000 to pay at the desk", "Paid, receipt 0042"), with an
 * optional action. Plain ink between dashed rules: payment is never red (MR5).
 */
export function TicketLine({
  children,
  action,
  className,
}: {
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "border-tk-line-strong text-ui text-tk-ink flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-y border-dashed py-2 font-medium",
        className,
      )}
    >
      <span className={cx("min-w-0", NUM)}>{children}</span>
      {action}
    </div>
  );
}
