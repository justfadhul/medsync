/**
 * The look every digitised card shares, in Tether's own layout (not the Ministry's paper layout, owner, 14 Dec 2026):
 * the person's identity at the head of the workbench, the reveal that keeps an HIV result or an ART record hidden
 * until someone opens it with a reason, and the sheet parts the Card and Print views are drawn from. Calm and
 * data-first: small quiet labels over strong values, hairlines, coded answers as small chips, ink only, so it prints
 * in black and white. Sheet sizes are in `em` so one sheet scales from the A4 page to the card-sized slip.
 */
import type { FieldDef, Values } from "./card-model";
import type { ReactNode } from "react";
import { useState } from "react";
import { EyeIcon, EyeOffIcon, LockIcon, ScrollTextIcon } from "lucide-react";

import { Avatar, Button, cx, Dialog, ICON, Notice, NUM, RadioGroup } from "@/components/tether-kit";
import { Line, Lines, Panel } from "../desk-frame";
import { answered, fmtDate, list, str } from "./card-model";

/* ─── Reveal: hidden until someone opens it with a reason; every show and re-hide is logged ─────────── */

export interface RevealReason {
  value: string;
  label: string;
}

export interface RevealLogItem {
  n: number;
  at: string;
  by: string;
  /** What was opened, in words: "1 Dec 2026 · serial 3". */
  what: string;
  where: string;
  act: "shown" | "hidden";
  reason?: string;
}

export const clock = () => new Date().toTimeString().slice(0, 5);

/**
 * Who may see what, and the log. `title` and `verb` name the act ("Show the HIV result", "Show the result");
 * `subject` is the person, for the dialog's line. One hook, so the workbench and the library behave alike.
 */
export function useReveal({
  by,
  title,
  verb,
  subject,
  reasons,
}: {
  by: string;
  title: string;
  verb: string;
  subject: string;
  reasons: readonly RevealReason[];
}) {
  const [shownIds, setShown] = useState<ReadonlySet<string>>(new Set());
  const [log, setLog] = useState<RevealLogItem[]>([]);
  const [asking, setAsking] = useState<{ id: string; what: string; where: string } | null>(null);
  const add = (item: Omit<RevealLogItem, "n" | "at" | "by">) =>
    setLog((l) => [{ n: l.length + 1, at: clock(), by, ...item }, ...l]);
  return {
    isShown: (id: string) => shownIds.has(id),
    ask: (id: string, what: string, where: string) => setAsking({ id, what, where }),
    hide: (id: string, what: string, where: string) => {
      setShown((s) => {
        const n = new Set(s);
        n.delete(id);
        return n;
      });
      add({ what, where, act: "hidden" });
    },
    log,
    dialog: (
      <RevealDialog
        open={!!asking}
        title={title}
        verb={verb}
        line={asking ? `${subject} · ${asking.what}` : ""}
        reasons={reasons}
        onCancel={() => setAsking(null)}
        onConfirm={(reason) => {
          if (!asking) return;
          setShown((s) => new Set(s).add(asking.id));
          add({
            what: asking.what,
            where: asking.where,
            act: "shown",
            reason: reasons.find((r) => r.value === reason)?.label,
          });
          setAsking(null);
        }}
      />
    ),
  };
}
export type Reveal = ReturnType<typeof useReveal>;

function RevealDialog({
  open,
  title,
  verb,
  line,
  reasons,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  verb: string;
  line: string;
  reasons: readonly RevealReason[];
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState<string | null>(null);
  const close = () => {
    setReason(null);
    onCancel();
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title={title}
      description={`${line}. Opening it is written to the access log with your name, the time and the reason.`}
      actions={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button
            tone="primary"
            icon={<EyeIcon {...ICON} className="size-4" />}
            disabledReason={reason ? undefined : "Choose why you are opening it"}
            onClick={() => {
              if (!reason) return;
              onConfirm(reason);
              setReason(null);
            }}
          >
            {verb}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <RadioGroup<string>
          label="Why are you opening it?"
          value={reason}
          onChange={setReason}
          options={reasons}
        />
        <Notice>The list of reasons awaits the CSO’s sign-off.</Notice>
      </div>
    </Dialog>
  );
}

/** A hidden value said in words, with the one way to open it. */
export function Hidden({
  onShow,
  words = "Hidden",
  show = "Show",
}: {
  onShow?: () => void;
  words?: string;
  show?: string;
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className="bg-tk-sunk text-tk-ink-2 rounded-mark text-cap inline-flex items-center gap-1 px-1.5 py-0.5 font-medium">
        <LockIcon {...ICON} className="size-3 shrink-0" />
        {words}
      </span>
      {onShow ? (
        <Button
          size="s"
          tone="ghost"
          icon={<EyeIcon {...ICON} className="size-3.5" />}
          onClick={onShow}
        >
          {show}
        </Button>
      ) : null}
    </span>
  );
}

export function HideAgain({
  onHide,
  words = "Hide again",
}: {
  onHide: () => void;
  words?: string;
}) {
  return (
    <Button
      size="s"
      tone="ghost"
      icon={<EyeOffIcon {...ICON} className="size-3.5" />}
      onClick={onHide}
    >
      {words}
    </Button>
  );
}

export function RevealLog({ items, empty }: { items: readonly RevealLogItem[]; empty: string }) {
  return (
    <Panel
      title="Access log"
      count={items.length}
      icon={<ScrollTextIcon {...ICON} className="size-4" />}
    >
      {items.length ? (
        <Lines label="Access log">
          {items.map((l) => (
            <Line
              key={l.n}
              title={`${l.act === "shown" ? "Opened" : "Hidden again"} · ${l.what}`}
              note={`${l.by} · ${l.where}${l.reason ? ` · ${l.reason}` : ""}`}
              meta={l.at}
            />
          ))}
        </Lines>
      ) : (
        <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">{empty}</p>
      )}
    </Panel>
  );
}

/* ─── The person at the head of every view (rule K1) ───────────────────────────────────────────────── */

export interface Tile {
  label: string;
  value: ReactNode;
  note?: ReactNode;
}

/**
 * The person's identity: name, then sex, age and date of birth, the card's numbers and the address, then a strip of
 * tiles with what the reader asks first. Not the kit's PatientBar: these cards keep allergies and weight their own
 * way, and the bar would mark a missing allergy in amber where it is not a clinical gap.
 */
export function IdentityHeader({
  name,
  facts,
  place,
  tiles,
}: {
  name: string;
  facts: readonly ReactNode[];
  place: { title: string; note: string };
  tiles: readonly Tile[];
}) {
  return (
    <header className="rounded-card border-tk-line bg-tk-surface @container flex flex-col border">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3 px-4 py-3.5">
        <span className="flex min-w-0 flex-1 basis-80 items-start gap-3">
          <Avatar name={name} size="l" />
          <span className="flex min-w-0 flex-col gap-1">
            <span className="text-head text-tk-ink font-semibold">{name}</span>
            <span className={cx("text-cap text-tk-ink-2 flex flex-wrap gap-x-3 gap-y-0.5", NUM)}>
              {facts.map((f, i) => (
                <span key={i}>{f}</span>
              ))}
            </span>
          </span>
        </span>
        <span className="flex min-w-0 flex-col items-start gap-0.5 @2xl:items-end">
          <span className="text-ui text-tk-ink font-medium">{place.title}</span>
          <span className="text-cap text-tk-ink-3">{place.note}</span>
        </span>
      </div>
      <dl className="border-tk-line divide-tk-line m-0 grid grid-cols-2 border-t @2xl:grid-cols-4 @2xl:divide-x">
        {tiles.map((t) => (
          <div key={t.label} className="flex min-w-0 flex-col gap-1 px-4 py-3">
            <dt className="text-cap text-tk-ink-3">{t.label}</dt>
            <dd className={cx("text-body text-tk-ink m-0 font-semibold", NUM)}>{t.value}</dd>
            {t.note ? <dd className="text-cap text-tk-ink-3 m-0">{t.note}</dd> : null}
          </div>
        ))}
      </dl>
    </header>
  );
}

/* ─── Sheet parts: the Card and Print views ─────────────────────────────────────────────────────────── */

/** The head of a sheet: whose card, which form, and its numbers, then the identity attributes. */
export function SheetHead({
  kicker,
  title,
  number,
  ids,
}: {
  kicker: string;
  title: string;
  /** The card's own number on the right: "Serial 3". */
  number?: ReactNode;
  ids: readonly { label: string; value: ReactNode; strong?: boolean }[];
}) {
  return (
    <header className="flex flex-col gap-[0.9em]">
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
        <span className="flex min-w-0 flex-col gap-[0.15em]">
          <span className="text-tk-ink-3 text-[0.8em]">{kicker}</span>
          <span className="text-tk-ink text-[1.45em] leading-tight font-semibold">{title}</span>
        </span>
        {number ? (
          <span className={cx("text-tk-ink text-[0.95em] font-medium", NUM)}>{number}</span>
        ) : null}
      </div>
      <dl className="border-tk-line m-0 grid grid-cols-2 gap-x-[1.2em] gap-y-[0.7em] border-y py-[0.8em] @lg:grid-cols-3">
        {ids.map((x) => (
          <div
            key={x.label}
            className={cx("flex min-w-0 flex-col", x.strong && "col-span-2 @lg:col-span-1")}
          >
            <dt className="text-tk-ink-3 text-[0.78em]">{x.label}</dt>
            <dd
              className={cx(
                "text-tk-ink m-0",
                NUM,
                x.strong ? "text-[1.15em] font-semibold" : "font-medium",
              )}
            >
              {x.value}
            </dd>
          </div>
        ))}
      </dl>
    </header>
  );
}

/** A quiet titled group of attributes; the source on the right, small. */
export function SheetSection({
  title,
  source,
  children,
}: {
  title: string;
  source?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-[0.55em] pt-[1.1em]">
      <h3 className="border-tk-line m-0 flex flex-wrap items-baseline justify-between gap-x-2 border-b pb-[0.3em]">
        <span className="text-tk-ink text-[1em] font-semibold">{title}</span>
        {source ? <span className="text-tk-ink-3 text-[0.75em] font-normal">{source}</span> : null}
      </h3>
      <dl className="m-0 grid grid-cols-1 gap-x-[1.4em] gap-y-[0.6em] @xs:grid-cols-2">
        {children}
      </dl>
    </section>
  );
}

/** One attribute: a small quiet label over a strong value. `wide` takes both columns. */
export function Attr({
  label,
  note,
  wide,
  children,
}: {
  label: string;
  note?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cx("flex min-w-0 flex-col gap-[0.15em]", wide && "@xs:col-span-2")}>
      <dt className="text-tk-ink-3 text-[0.78em]">
        {label}
        {note ? <span className="text-tk-ink-3"> · {note}</span> : null}
      </dt>
      <dd className="text-tk-ink m-0 font-medium">{children}</dd>
    </div>
  );
}

/** A line to write on, for a blank sheet. */
export function WriteLine({ tall }: { tall?: boolean }) {
  return (
    <span
      aria-hidden
      className={cx(
        "border-tk-line-strong block border-b border-dotted",
        tall ? "h-[3.2em]" : "h-[1.3em]",
      )}
    />
  );
}

/** A value that was not recorded, said in words (rule N1). */
export function NotRecorded({ words = "Not recorded" }: { words?: string }) {
  return <span className="text-tk-ink-3 font-normal">{words}</span>;
}

/** One coded answer as a small chip. */
export function CodeChip({ children }: { children: ReactNode }) {
  return (
    <span className="border-tk-line-strong rounded-mark inline-flex items-center border px-[0.45em] py-[0.05em] text-[0.92em] font-medium">
      {children}
    </span>
  );
}

/** An answer to tick by hand, on a blank sheet. */
export function TickBox({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-[0.35em] font-normal">
      <span
        aria-hidden
        className="border-tk-ink-2 rounded-mark inline-block size-[0.9em] shrink-0 border"
      />
      {label}
    </span>
  );
}

/**
 * A field's value on a sheet: chips for the chosen answers, the typed value with its unit, a date in letters; on a
 * blank sheet, boxes to tick or a line to write on; masked on screen when it is sensitive and `hide` is set.
 */
export function SheetValue({
  f,
  v,
  blank,
  hide,
}: {
  f: FieldDef;
  v: Values;
  blank: boolean;
  hide?: boolean;
}) {
  if (blank) {
    if (f.options)
      return (
        <span className="flex flex-wrap gap-x-[0.9em] gap-y-[0.25em]">
          {f.options.map((o) => (
            <TickBox key={o.value} label={o.label} />
          ))}
        </span>
      );
    return <WriteLine tall={f.kind === "long"} />;
  }
  if (!answered(v, f)) return <NotRecorded />;
  if (hide && f.sensitive)
    return (
      <span className="text-tk-ink-3 inline-flex items-center gap-[0.3em] font-normal">
        <LockIcon {...ICON} className="size-[0.9em] shrink-0" />
        Hidden on screen
      </span>
    );
  if (f.options) {
    const chosen = f.kind === "multi" ? list(v, f.key) : [str(v, f.key)];
    return (
      <span className="flex flex-wrap gap-[0.3em]">
        {chosen.map((x) => (
          <CodeChip key={x}>{f.options!.find((o) => o.value === x)?.label ?? x}</CodeChip>
        ))}
      </span>
    );
  }
  const x = str(v, f.key);
  if (f.kind === "date") return <span className={NUM}>{fmtDate(x)}</span>;
  return (
    <span className={NUM}>
      {x}
      {f.unit ? <span className="text-tk-ink-3 font-normal"> {f.unit}</span> : null}
    </span>
  );
}

/** The foot of a sheet: who signs, with a line to sign on, and the date. */
export function SignOff({
  items,
  note,
}: {
  items: readonly { label: string; value?: ReactNode }[];
  note?: ReactNode;
}) {
  return (
    <footer className="border-tk-line mt-[1.4em] flex flex-col gap-[0.8em] border-t pt-[0.9em]">
      <div className="grid grid-cols-1 gap-x-[1.4em] gap-y-[0.9em] @2xs:grid-cols-3">
        {items.map((x) => (
          <div key={x.label} className="flex min-w-0 flex-col gap-[0.2em]">
            <span className="text-tk-ink min-h-[1.3em] font-medium">{x.value ?? ""}</span>
            <span className="border-tk-ink-2 text-tk-ink-3 border-t pt-[0.15em] text-[0.78em]">
              {x.label}
            </span>
          </div>
        ))}
      </div>
      {note ? <div className="text-tk-ink-3 text-[0.72em]">{note}</div> : null}
    </footer>
  );
}
