"use client";

/**
 * The visit ticket (ADR 0490: one ticket), made to look like a real one at the owner's request (11 Dec 2026):
 * paper with cut corners, a punched tear line and a stub. It is the kit's one part with a paper shadow and
 * mask cut-outs; its inks are still the kit's tokens. Build it from `ticketView()` in packages/patient-core and
 * the screen's copy: the kit holds no words.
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
  /** The word printed up the stub's edge, as "Admit one" is: "Visit ticket". */
  stubLabel?: string;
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

/*
 * The paper. Every cut is a real hole made with a mask, so the page shows through in either theme: cut
 * corners, a half-circle notch at each end of the tear line and a row of punched holes along it. A mask clips a
 * box shadow, so the paper's shadow is a drop-shadow on its wrapper, which follows the cuts.
 */
const hole = (at: string, r: number) =>
  `radial-gradient(circle at ${at}, transparent ${r}px, black ${r + 0.5}px)`;
const corners = (r: number) => {
  const image = [hole("0 0", r), hole("100% 0", r), hole("0 100%", r), hole("100% 100%", r)].join(
    ", ",
  );
  return {
    WebkitMaskImage: image,
    WebkitMaskComposite: "source-in",
    maskImage: image,
    maskComposite: "intersect",
  };
};
/** The tear line: two notches at its ends and a punched hole every 12 px between them. */
const tear = (across: boolean, notch: number) => {
  const ends = across
    ? [hole("0 50%", notch), hole("100% 50%", notch)]
    : [hole("50% 0", notch), hole("50% 100%", notch)];
  const image = [...ends, "radial-gradient(circle at 50% 50%, transparent 2px, black 2.5px)"].join(
    ", ",
  );
  const size = across ? "100% 100%, 100% 100%, 12px 100%" : "100% 100%, 100% 100%, 100% 12px";
  const repeat = across ? "no-repeat, no-repeat, repeat-x" : "no-repeat, no-repeat, repeat-y";
  const position = across ? "0 0, 0 0, 6px 0" : "0 0, 0 0, 0 6px";
  return {
    WebkitMaskImage: image,
    WebkitMaskSize: size,
    WebkitMaskRepeat: repeat,
    WebkitMaskPosition: position,
    WebkitMaskComposite: "source-in",
    maskImage: image,
    maskSize: size,
    maskRepeat: repeat,
    maskPosition: position,
    maskComposite: "intersect",
  };
};
const PAPER =
  "[filter:drop-shadow(0_1px_1px_color-mix(in_srgb,var(--tk-ink)_14%,transparent))_drop-shadow(0_8px_16px_color-mix(in_srgb,var(--tk-ink)_14%,transparent))]";
/** The small print on the dark half. */
const PRINT = "text-micro font-semibold tracking-widest uppercase";

/**
 * The visit ticket, as paper: a dark half with the hospital, the day large, the window and its boxed fields, as on
 * a boarding pass; a tear line of punched holes between two notches; and the light stub, the part you keep, with
 * who it is for, the payment line and the code. It lies sideways when it has 38rem of room and stands up below
 * that: a container query, so it follows its column, not the screen. `compact` gives a small stub for a list.
 */
export function Ticket(p: TicketProps) {
  if (p.compact) return <TicketCompact {...p} />;
  return (
    <div className={cx("@container/ticket w-full min-w-0", PAPER, p.className)}>
      <article
        aria-label={p.label}
        style={corners(12)}
        className="flex min-w-0 flex-col @[38rem]/ticket:flex-row"
      >
        <div className="bg-tk-act text-tk-on-act flex min-w-0 flex-1 flex-col gap-5 p-6">
          <div className="flex items-start gap-3">
            {p.hospitalInitials ? (
              <span
                aria-hidden
                className="border-tk-on-act/40 text-cap rounded-ctl grid size-9 shrink-0 place-items-center border font-semibold"
              >
                {p.hospitalInitials}
              </span>
            ) : null}
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-body font-semibold">{p.hospitalName}</span>
              {p.kicker ? <span className={cx(PRINT, "text-tk-on-act/70")}>{p.kicker}</span> : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className={cx("text-fig scale-150 px-2 font-semibold", NUM)}>{p.day}</span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className={cx(PRINT, "text-tk-on-act/70")}>{p.dayLine}</span>
              <TicketWindow window={p.window} className="text-head font-semibold" />
              {p.note ? <span className="text-ui text-tk-on-act/80">{p.note}</span> : null}
            </div>
          </div>

          {p.details.length ? (
            <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2">
              {p.details.map((d) => (
                <div
                  key={d.label}
                  className="border-tk-on-act/30 rounded-ctl flex min-w-0 flex-col border px-3 py-2"
                >
                  <dt className={cx(PRINT, "text-tk-on-act/70")}>{d.label}</dt>
                  <dd className="text-ui m-0 font-semibold">{d.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>

        {/* The tear line: across the ticket when it stands up, down it when it lies sideways. */}
        <div
          aria-hidden
          style={tear(true, 11)}
          className="bg-tk-surface h-6 w-full shrink-0 @[38rem]/ticket:hidden"
        />
        <div
          aria-hidden
          style={tear(false, 11)}
          className="bg-tk-surface hidden w-6 shrink-0 @[38rem]/ticket:block"
        />

        <div className="bg-tk-surface text-tk-ink relative flex min-w-0 flex-col gap-3 px-6 pt-1 pb-6 @[38rem]/ticket:w-72 @[38rem]/ticket:shrink-0 @[38rem]/ticket:pt-6 @[38rem]/ticket:pr-10 @[38rem]/ticket:pl-2">
          {p.stubLabel ? (
            // Printed up the stub's edge when the ticket lies sideways; across its top when it stands up.
            <span
              className={cx(
                PRINT,
                "text-tk-ink-3 @[38rem]/ticket:absolute @[38rem]/ticket:top-1/2 @[38rem]/ticket:right-4 @[38rem]/ticket:translate-x-1/2 @[38rem]/ticket:-translate-y-1/2 @[38rem]/ticket:rotate-90",
              )}
            >
              {p.stubLabel}
            </span>
          ) : null}
          <div className="flex flex-wrap items-start justify-between gap-2">
            {p.holder ? (
              <div className="flex min-w-0 flex-col">
                <span className={LABEL}>{p.holder.label}</span>
                <span className="text-title text-tk-ink font-semibold">{p.holder.value}</span>
              </div>
            ) : null}
            {p.status}
          </div>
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

/** The compact ticket: the day in its dark block, a tear line, the clinic and window, a tear line, the code. */
function TicketCompact(p: TicketProps) {
  const first = p.details[0];
  return (
    <div className={cx("min-w-0", PAPER, p.className)}>
      <article aria-label={p.label} style={corners(8)} className="flex min-w-0 items-stretch">
        <div className="bg-tk-act text-tk-on-act flex w-16 shrink-0 flex-col items-center justify-center px-1 py-3">
          {p.weekday ? <span className={cx(PRINT, "text-tk-on-act/70")}>{p.weekday}</span> : null}
          <span className={cx("text-fig font-semibold", NUM)}>{p.day}</span>
        </div>
        <div aria-hidden style={tear(false, 7)} className="bg-tk-surface w-4 shrink-0" />
        <div className="bg-tk-surface flex min-w-0 flex-1 flex-col justify-center px-2 py-3">
          <span className="text-ui text-tk-ink font-semibold">
            {first ? first.value : p.hospitalName}
          </span>
          <span className="text-cap text-tk-ink-2 flex flex-wrap items-center gap-x-1.5">
            <TicketWindow window={p.window} />
            {p.note ? <span>· {p.note}</span> : null}
          </span>
          {p.holder ? <span className="text-cap text-tk-ink-3">{p.holder.value}</span> : null}
        </div>
        <div aria-hidden style={tear(false, 7)} className="bg-tk-surface w-4 shrink-0" />
        <div className="bg-tk-surface flex shrink-0 flex-col items-end justify-center gap-1 py-3 pr-4 pl-1">
          {p.status}
          <Code p={p} size="title" />
        </div>
      </article>
    </div>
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
