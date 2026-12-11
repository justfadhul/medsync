"use client";

/**
 * The visit ticket (ADR 0490: one ticket), made to look like a real one at the owner's request (11 Dec 2026):
 * a white boarding pass with a notched tear line and a stub. It is the kit's one part with a paper shadow and
 * mask cut-outs; its inks are still the kit's tokens. Build it from `ticketView()` in packages/patient-core and
 * the screen's copy: the kit holds no words.
 *
 * What it must never do: show a position, a count ahead or a wait (MR4); colour the payment (MR5); draw a
 * barcode or QR that nothing scans. A visit with no code says so in words, so the desk asks.
 */
import type { ReactNode, PointerEvent as ReactPointerEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { ArrowRightIcon } from "lucide-react";

import { cx, ICON, LABEL, NUM } from "./core";
import { Avatar } from "./surface";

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
  /** The day in full, under the first time: "Tuesday 2 December". */
  dayLine: string;
  /** "08:00 to 10:00" for a clinic day, "10:40" for a doctor's time. A " to " is drawn as an arrow. */
  window: string;
  /** "Seen in turn" or "Come 15 minutes early": never a position, a count ahead or a wait (MR4). */
  note?: string;
  /** Where the visit stands at the desk, as a workflow Tag ("Booked", "Checked in"). */
  status?: ReactNode;
  /**
   * The visit's properties, one to a row: a small icon and the label on the left, the value as a quiet chip on
   * the right. Keep it to four or so (clinic, place, who is seen, the kind of visit) so the pass stays the size of a pass.
   */
  details: readonly {
    label: string;
    value: string;
    icon?: ReactNode;
    /**
     * When the fact is one of several (a clinic run by three doctors, and the visit is with the clinic): all of
     * them. The chip then shows one at a time and changes every few seconds, with "1 of 3" beside it (rule M7).
     */
    values?: readonly string[];
  }[];
  /** Who the ticket is for: { label: "Patient", value: "…" }, with one small line under the name (number, age). */
  holder?: {
    label: string;
    value: string;
    sub?: string;
    /**
     * The holder's picture beside the name, so the desk can match the face to the ticket: the photo on file, or
     * null when there is none and their initials stand in. Left out, no picture is drawn.
     */
    photo?: string | null;
  };
  /** Over the first time: "Arrive from", or "Your time" for a doctor's time. */
  fromLabel: string;
  /** Over the second time of a window: "Until". */
  toLabel?: string;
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
  /** Under the ticket, off the paper: what the desk can do with it (Buttons). */
  actions?: ReactNode;
  /**
   * Check-in tears the stub off (rule M6). Given, the stub can be pulled away along the tear line with a
   * finger or mouse; let go past the tear and it comes off and this is called, let go before and it goes back.
   * The caller's own button must do the same job for the keyboard: set `torn` and the stub leaves by itself.
   */
  onTear?: () => void;
  /** The stub has been torn off: the pass ends at its tear line. */
  torn?: boolean;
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
 * The paper: a white pass with rounded corners and one tear line, a half-circle notch bitten out of each end of
 * it. The notches are real holes made with a mask, so the page shows through in either theme. A mask clips a box
 * shadow, so the paper's shadow is a drop-shadow on its wrapper, which follows the cuts.
 */
const notch = (at: string, r: number) =>
  `radial-gradient(circle at ${at}, transparent ${r}px, black ${r + 0.5}px)`;
const tear = (r: number, upright = false) => {
  const image = upright
    ? [notch("50% 0", r), notch("50% 100%", r)].join(", ")
    : [notch("0 50%", r), notch("100% 50%", r)].join(", ");
  return {
    WebkitMaskImage: image,
    WebkitMaskComposite: "source-in",
    maskImage: image,
    maskComposite: "intersect",
  };
};
const PAPER =
  "[filter:drop-shadow(0_1px_1px_color-mix(in_srgb,var(--tk-ink)_12%,transparent))_drop-shadow(0_8px_16px_color-mix(in_srgb,var(--tk-ink)_12%,transparent))]";
const DOTS = "border-tk-ink-4 border-dotted";

/*
 * The perforation: the tear line is a row of real holes, half of each on the pass and half on the stub. Joined,
 * they read as punched dots; apart, each side keeps a scalloped edge. A half is three pieces: a corner cap with
 * a quarter notch at each end and the punched run between them.
 */
function Perforation({ side }: { side: "pass" | "stub" }) {
  const y = side === "pass" ? "100%" : "0";
  const cap = (x: string) => {
    const image = notch(`${x} ${y}`, 12);
    return { WebkitMaskImage: image, maskImage: image };
  };
  const holes = `radial-gradient(circle at 50% ${y}, transparent 2.5px, black 3px)`;
  const run = {
    WebkitMaskImage: holes,
    maskImage: holes,
    WebkitMaskSize: "12px 100%",
    maskSize: "12px 100%",
    WebkitMaskRepeat: "repeat-x",
    maskRepeat: "repeat-x",
    WebkitMaskPosition: "center",
    maskPosition: "center",
  };
  return (
    <div aria-hidden className={cx("relative z-10 flex h-6", side === "pass" ? "-mt-3" : "-mb-3")}>
      <span style={cap("0")} className="bg-tk-surface w-7 shrink-0" />
      <span style={run} className="bg-tk-surface min-w-0 flex-1" />
      <span style={cap("100%")} className="bg-tk-surface w-7 shrink-0" />
    </div>
  );
}

const still = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** How far the stub is pulled before it comes off, in px. */
const TEAR_AT = 96;
/** How far the stub has swung open when the last hole gives, in degrees. */
const PEEL = 14;

/**
 * The stub, and the one movement the ticket has (rule M6): it peels off at check-in. Pulled, it stays joined at
 * the far end of the tear line and swings open from the end the hand took, so the perforation parts hole by
 * hole; pulled past the tear it is loose and follows the hand. Let go loose and it drops away (400 ms) and
 * `onTear` is called; let go sooner and it closes again (250 ms). When `torn` is set from outside (the Check in
 * button), it peels open (250 ms) and then drops the same. Under reduced motion nothing moves: the stub is
 * simply gone.
 */
function Stub({
  torn,
  onTear,
  children,
}: {
  torn: boolean;
  onTear?: () => void;
  children: ReactNode;
}) {
  const [pull, setPull] = useState<{ x: number; y: number } | null>(null);
  // Which end opens: 1 the right (joined at the left), -1 the left.
  const [open, setOpen] = useState<1 | -1>(1);
  const [phase, setPhase] = useState<"on" | "peel" | "fall" | "gone">(torn ? "gone" : "on");
  const from = useRef<{ x: number; y: number } | null>(null);
  // Torn from outside, or untorn again (a demo reset, a check-in undone).
  const [was, setWas] = useState(torn);
  if (was !== torn) {
    setWas(torn);
    if (torn) setPhase(still() ? "gone" : pull ? "fall" : "peel");
    else {
      setPhase("on");
      setPull(null);
    }
  }
  useEffect(() => {
    if (phase !== "peel" && phase !== "fall") return;
    const t = setTimeout(
      () => setPhase(phase === "peel" ? "fall" : "gone"),
      phase === "peel" ? 250 : 400,
    );
    return () => clearTimeout(t);
  }, [phase]);
  if (phase === "gone") return null;

  const far = pull ? Math.hypot(pull.x, pull.y) : 0;
  const loose = far >= TEAR_AT;
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!onTear || torn || still() || (e.target as HTMLElement).closest("button, a, input")) return;
    const box = e.currentTarget.getBoundingClientRect();
    setOpen(e.clientX < box.left + box.width / 2 ? -1 : 1);
    from.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!from.current) return;
    setPull({ x: e.clientX - from.current.x, y: Math.max(0, e.clientY - from.current.y) });
  };
  const up = () => {
    if (!from.current) return;
    from.current = null;
    if (loose) onTear?.();
    else setPull(null);
  };
  const turn = (deg: number) => `rotate(${open * deg}deg)`;
  const transform =
    phase === "fall"
      ? `translate(${pull?.x ?? 0}px, ${(pull?.y ?? 0) + 160}px) ${turn(PEEL + 8)}`
      : phase === "peel"
        ? turn(PEEL)
        : pull
          ? loose
            ? `translate(${pull.x * 0.6}px, ${pull.y * 0.6}px) ${turn(PEEL)}`
            : turn((far / TEAR_AT) * PEEL)
          : undefined;
  return (
    <div
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      style={{
        transform,
        transformOrigin: open === 1 ? "0 12px" : "100% 12px",
        opacity: phase === "fall" ? 0 : 1,
      }}
      className={cx(
        "relative touch-none select-none",
        onTear && !torn && (pull ? "cursor-grabbing" : "cursor-grab"),
        phase === "fall"
          ? "ease-tk transition-[transform,opacity] duration-400"
          : phase === "peel" || !pull
            ? "ease-tk transition-transform duration-250"
            : "ease-tk transition-transform duration-100",
        "motion-reduce:transition-none",
      )}
    >
      {children}
    </div>
  );
}

const CHIP = "bg-tk-sunk text-tk-ink text-ui rounded-ctl px-1.5 py-0.5 font-medium";
/** How long each of several values is shown, in ms. */
const TURN_EVERY = 2400;

/**
 * One fact that is any of several (rule M7): the chip shows one value, and every few seconds it lifts out (150
 * ms) and the next settles in, with "1 of 3" beside it so it is plain there are more. All of them are read out
 * together to a screen reader, and under reduced motion they are simply listed.
 */
function Turning({ values }: { values: readonly string[] }) {
  const [at, setAt] = useState(0);
  const [out, setOut] = useState(false);
  const [listed] = useState(still);
  useEffect(() => {
    if (listed) return;
    let swap: ReturnType<typeof setTimeout> | undefined;
    const tick = setInterval(() => {
      setOut(true);
      swap = setTimeout(() => {
        setAt((i) => (i + 1) % values.length);
        setOut(false);
      }, 150);
    }, TURN_EVERY);
    return () => {
      clearInterval(tick);
      clearTimeout(swap);
    };
  }, [listed, values.length]);
  if (listed) return <span className={CHIP}>{values.join(", ")}</span>;
  return (
    <>
      <span className="sr-only">{values.join(", ")}</span>
      <span
        aria-hidden
        className={cx(
          CHIP,
          "ease-tk transition-[opacity,transform] duration-150",
          out ? "-translate-y-1 opacity-0" : "translate-y-0 opacity-100",
        )}
      >
        {values[at % values.length]}
      </span>
      <span aria-hidden className={cx("text-cap text-tk-ink-3", NUM)}>
        {(at % values.length) + 1} of {values.length}
      </span>
    </>
  );
}

/**
 * The visit ticket, drawn as a boarding pass (the owner's reference, 11 Dec 2026). From the top: the hospital; a
 * dotted line from "from" to "to" with an arrow; the window's two times large, with the day under the first and
 * the note as a pill between them; a tinted band of boxed facts (clinic, room, block); who it is for and the
 * payment line; then the tear line between two notches, and the stub with the code where a pass carries its
 * barcode. `compact` gives one small pass per visit for a list.
 */
export function Ticket(p: TicketProps) {
  if (p.compact) return <TicketCompact {...p} />;
  const [from, to] = p.window.split(" to ");
  return (
    <div className={cx("w-full max-w-88 min-w-0", p.className)}>
      <article aria-label={p.label} className={cx("text-tk-ink flex min-w-0 flex-col", PAPER)}>
        <div className="bg-tk-surface rounded-panel flex min-w-0 flex-col gap-3 px-5 pt-5 pb-4">
          <div className="flex items-center gap-2.5">
            {p.hospitalInitials ? (
              <span
                aria-hidden
                className="bg-tk-accent text-tk-surface text-cap rounded-ctl grid size-8 shrink-0 place-items-center font-semibold"
              >
                {p.hospitalInitials}
              </span>
            ) : null}
            <span className="text-body min-w-0 flex-1 font-semibold">{p.hospitalName}</span>
            {p.kicker ? <span className={LABEL}>{p.kicker}</span> : null}
          </div>

          <div className="flex flex-col gap-1">
            <div aria-hidden className={cx("flex items-center gap-1.5", LABEL)}>
              <span>{p.fromLabel}</span>
              <span className="border-tk-accent size-2 shrink-0 rounded-full border-2" />
              <span className={"border-tk-accent-line h-0 flex-1 border-t-2 border-dotted"} />
              <ArrowRightIcon {...ICON} className="text-tk-accent size-4 shrink-0" />
              <span className={"border-tk-accent-line h-0 flex-1 border-t-2 border-dotted"} />
              {to ? (
                <>
                  <span className="bg-tk-accent size-2 shrink-0 rounded-full" />
                  <span>{p.toLabel}</span>
                </>
              ) : null}
            </div>
            <span className="sr-only">{p.window}</span>
            <div aria-hidden className="flex items-start justify-between gap-3">
              <span className={cx("text-fig font-semibold", NUM)}>{from}</span>
              {to ? <span className={cx("text-fig font-semibold", NUM)}>{to}</span> : null}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-ui text-tk-ink-2">{p.dayLine}</span>
              {p.note ? (
                <span className="bg-tk-accent-tint text-tk-accent text-cap rounded-full px-2.5 py-0.5 font-semibold">
                  {p.note}
                </span>
              ) : null}
            </div>
          </div>

          {p.details.length ? (
            <dl className="m-0 flex flex-col gap-1">
              {p.details.map((d) => (
                <div
                  key={d.label}
                  className="grid min-h-6 grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-x-3"
                >
                  <dt className="text-ui text-tk-ink-3 flex min-w-0 items-center gap-2">
                    {d.icon ? (
                      <span className="text-tk-accent grid size-4 shrink-0 place-items-center">
                        {d.icon}
                      </span>
                    ) : null}
                    {d.label}
                  </dt>
                  <dd className="m-0 flex min-w-0 flex-wrap items-center gap-x-2">
                    {d.values && d.values.length > 1 ? (
                      <Turning values={d.values} />
                    ) : (
                      <span className={cx(CHIP, NUM)}>{d.value}</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}

          {p.holder ? (
            <div className="flex min-w-0 items-center gap-2.5">
              {p.holder.photo !== undefined ? (
                <Avatar name={p.holder.value} size="l" photo={p.holder.photo ?? undefined} />
              ) : null}
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-center justify-between gap-2">
                  <span className={LABEL}>{p.holder.label}</span>
                  {p.status}
                </div>
                <span className="text-body font-semibold">{p.holder.value}</span>
                {p.holder.sub ? (
                  <span className={cx("text-cap text-tk-ink-2", NUM)}>{p.holder.sub}</span>
                ) : null}
              </div>
            </div>
          ) : p.status ? (
            <div className="flex justify-end">{p.status}</div>
          ) : null}
          {p.children}
        </div>

        {/* The tear line: the pass keeps the upper half of the holes, the stub carries the lower half. */}
        <Perforation side="pass" />

        <Stub torn={!!p.torn} onTear={p.onTear}>
          <Perforation side="stub" />
          <div className="bg-tk-surface rounded-panel flex min-w-0 flex-col items-center px-5 pt-5 pb-5 text-center">
            <span className={LABEL}>{p.codeLabel}</span>
            <Code p={p} size="fig" />
            {p.codeHint ? <span className="text-cap text-tk-ink-3">{p.codeHint}</span> : null}
          </div>
        </Stub>
      </article>
      {p.actions ? (
        <div className="mt-3 flex flex-wrap justify-center gap-2">{p.actions}</div>
      ) : null}
    </div>
  );
}

/** The compact pass: the day, the clinic and window, then the tear line on its side and the code past it. */
function TicketCompact(p: TicketProps) {
  const first = p.details[0];
  return (
    <div className={cx("min-w-0", PAPER, p.className)}>
      <article aria-label={p.label} className="text-tk-ink flex min-w-0 items-stretch">
        <div className="bg-tk-surface rounded-panel flex min-w-0 flex-1 items-center gap-3 py-2.5 pr-4 pl-3">
          <div className="bg-tk-accent-tint rounded-card flex w-12 shrink-0 flex-col items-center py-1">
            {p.weekday ? <span className="text-cap text-tk-ink-2">{p.weekday}</span> : null}
            <span className={cx("text-head font-semibold", NUM)}>{p.day}</span>
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="text-ui font-semibold">{first ? first.value : p.hospitalName}</span>
            <span className="text-cap text-tk-ink-2 flex flex-wrap items-center gap-x-1.5">
              <TicketWindow window={p.window} />
              {p.note ? <span>· {p.note}</span> : null}
            </span>
            {p.holder ? <span className="text-cap text-tk-ink-3">{p.holder.value}</span> : null}
          </div>
        </div>
        <div
          aria-hidden
          style={tear(7, true)}
          className="bg-tk-surface relative z-10 -mx-3 flex w-10 shrink-0 justify-center py-3"
        >
          <span className={cx("w-0 border-l-2", DOTS)} />
        </div>
        <div className="bg-tk-surface rounded-panel flex shrink-0 flex-col items-end justify-center gap-1 py-2.5 pr-3 pl-4">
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
