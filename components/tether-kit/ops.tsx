"use client";

import type { Option } from "./form";
import type { Dob } from "./inputs";
import type { Hue, WorkState } from "./tag";
import type { ReactNode } from "react";
import { useState } from "react";

import { Button } from "./button";
import { cx, EASE, FOCUS, LABEL, NUM, ONE_LINE, TOUCH } from "./core";
import { Field, Input, Select, Textarea } from "./form";
import { DateOfBirthField, PhoneField } from "./inputs";
import { SearchField } from "./library";
import { Meter, Sparkline } from "./spark";
import { Avatar } from "./surface";
import { Code } from "./table";
import { Label, Tag } from "./tag";

const ROW =
  "flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-tk-line py-1.5 last:border-b-0";
const MUTED = "text-cap text-tk-ink-3";

/* ─── Front desk and queue ──────────────────────────────────────────────────────────────────────────── */

/** How long against a target. Ink only: a long wait is the clinic's state, not the patient's (rule C1). Over is said in words. */
export function WaitMeter({
  minutes,
  target,
  words,
}: {
  minutes: number;
  target?: number;
  words: { waited: (m: number) => string; over: (m: number) => string };
}) {
  const over = target != null && minutes > target ? minutes - target : 0;
  return (
    <span className="inline-flex min-w-24 flex-col gap-0.5">
      <span className={cx("text-cap", NUM, over ? "text-tk-ink font-semibold" : "text-tk-ink-2")}>
        {over ? words.over(over) : words.waited(minutes)}
      </span>
      {target != null ? (
        <Meter value={Math.min(minutes, target)} max={target} label={words.waited(minutes)} />
      ) : null}
    </span>
  );
}

/** One person in a queue: place in line, name and second identifier, the triage tag, the wait, the step, one action. */
export function QueueRow({
  position,
  name,
  who,
  code,
  triage,
  wait,
  step,
  action,
}: {
  position: number;
  name: string;
  who: string;
  code?: string;
  triage?: ReactNode;
  wait?: ReactNode;
  step: { state: WorkState; words: string };
  action?: ReactNode;
}) {
  return (
    <div className={ROW}>
      <span className={cx("font-tk-mono text-cap text-tk-ink-3 w-5 text-right", NUM)}>
        {position}
      </span>
      <span className="flex min-w-40 flex-1 flex-col">
        <span className="text-ui text-tk-ink font-medium">{name}</span>
        <span className={cx("flex flex-wrap gap-x-2", MUTED)}>
          {who}
          {code ? <Code>{code}</Code> : null}
        </span>
      </span>
      {triage}
      {wait}
      <Tag state={step.state}>{step.words}</Tag>
      {action}
    </div>
  );
}

export interface CheckIn {
  name: string;
  dob: Dob;
  phone: string;
  reason: string;
  payer: string;
}
export const EMPTY_CHECK_IN: CheckIn = {
  name: "",
  dob: { day: "", month: "", year: "", estimated: false },
  phone: "",
  reason: "",
  payer: "",
};
/** Arrival at the desk: who, how to reach them, why they came, who pays. It says what is missing before it will submit. */
export function CheckInForm({
  value,
  onChange,
  onSubmit,
  payers,
  today,
  words,
}: {
  value: CheckIn;
  onChange: (v: CheckIn) => void;
  onSubmit: (v: CheckIn) => void;
  payers: readonly Option[];
  today: Date;
  words: {
    name: string;
    dob: string;
    phone: string;
    reason: string;
    payer: string;
    submit: string;
    needName: string;
    needReason: string;
    day: string;
    month: string;
    year: string;
    estimated: string;
    age: (years: number) => string;
  };
}) {
  const [tried, setTried] = useState(false);
  const noName = !value.name.trim();
  const noReason = !value.reason.trim();
  const set = <K extends keyof CheckIn>(k: K, v: CheckIn[K]) => onChange({ ...value, [k]: v });
  return (
    <form
      noValidate
      className="@container flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (!noName && !noReason) onSubmit(value);
      }}
    >
      <div className="grid gap-3 @lg:grid-cols-2">
        <Field label={words.name} error={tried && noName ? words.needName : undefined}>
          {(ids) => (
            <Input
              {...ids}
              value={value.name}
              onChange={(e) => set("name", e.target.value)}
              autoComplete="off"
            />
          )}
        </Field>
        <Field label={words.phone} optional>
          {(ids) => <PhoneField {...ids} value={value.phone} onChange={(v) => set("phone", v)} />}
        </Field>
        <DateOfBirthField
          label={words.dob}
          value={value.dob}
          onChange={(v) => set("dob", v)}
          today={today}
          words={words}
        />
        <Field label={words.payer}>
          {(ids) => (
            <Select {...ids} value={value.payer} onChange={(e) => set("payer", e.target.value)}>
              {payers.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <Field label={words.reason} error={tried && noReason ? words.needReason : undefined}>
        {(ids) => (
          <Textarea
            {...ids}
            rows={2}
            value={value.reason}
            onChange={(e) => set("reason", e.target.value)}
          />
        )}
      </Field>
      <div className="flex justify-end">
        <Button type="submit" tone="primary">
          {words.submit}
        </Button>
      </div>
    </form>
  );
}

export interface PatientHit {
  id: string;
  name: string;
  /** Age and sex, or date of birth: the second identifier (rule K7). */
  who: string;
  code: string;
  note?: string;
}
/** Find a patient by name, number or phone. Every hit shows two identifiers; nothing found offers to register. */
export function PatientSearch({
  query,
  onQuery,
  hits,
  onPick,
  words,
  onRegister,
}: {
  query: string;
  onQuery: (q: string) => void;
  hits: readonly PatientHit[];
  onPick: (id: string) => void;
  onRegister?: (query: string) => void;
  words: {
    label: string;
    placeholder: string;
    none: (q: string) => string;
    register: string;
    start: string;
    found: (n: number) => string;
    /** The clear button's name. */
    clear?: string;
  };
}) {
  const q = query.trim();
  return (
    <div className="flex flex-col gap-2">
      <SearchField
        label={words.label}
        placeholder={words.placeholder}
        value={query}
        onChange={onQuery}
        clearLabel={words.clear ?? "Clear search"}
      />
      <p role="status" className={cx("m-0", MUTED)}>
        {!q ? words.start : hits.length ? words.found(hits.length) : words.none(q)}
      </p>
      {q && hits.length ? (
        <ul className="m-0 flex list-none flex-col p-0">
          {hits.map((h) => (
            <li key={h.id} className="border-tk-line border-b last:border-b-0">
              <button
                type="button"
                onClick={() => onPick(h.id)}
                className={cx(
                  "rounded-ctl hover:bg-tk-hover flex w-full flex-wrap items-center gap-x-3 gap-y-0.5 px-1 py-1.5 text-left",
                  TOUCH,
                  FOCUS,
                  EASE,
                )}
              >
                <Avatar name={h.name} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-ui text-tk-ink font-medium">{h.name}</span>
                  <span className={cx("flex flex-wrap gap-x-2", MUTED)}>
                    {h.who}
                    <Code>{h.code}</Code>
                  </span>
                </span>
                {h.note ? <span className={MUTED}>{h.note}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {q && !hits.length && onRegister ? (
        <div>
          <Button onClick={() => onRegister(q)}>{words.register}</Button>
        </div>
      ) : null}
    </div>
  );
}

export interface SlotDay {
  key: string;
  label: string;
  slots: readonly { time: string; taken?: string }[];
}
/** Choose an appointment time. A taken slot stays in place and says so; the chosen one is the selected look (rule S1). */
export function BookingSlotPicker({
  label,
  days,
  value,
  onChange,
  none,
}: {
  label: string;
  days: readonly SlotDay[];
  value: { day: string; time: string } | null;
  onChange: (v: { day: string; time: string }) => void;
  none: string;
}) {
  return (
    <div role="group" aria-label={label} className="@container">
      <div className="grid gap-3 @md:grid-cols-3">
        {days.map((d) => (
          <section key={d.key} className="flex flex-col gap-1">
            <h4 className={cx("m-0", LABEL)}>{d.label}</h4>
            {d.slots.length ? (
              <div className="flex flex-wrap gap-1">
                {d.slots.map((s) => {
                  const on = value?.day === d.key && value.time === s.time;
                  return (
                    <button
                      key={s.time}
                      type="button"
                      aria-pressed={on}
                      aria-disabled={s.taken ? true : undefined}
                      title={s.taken}
                      onClick={() => !s.taken && onChange({ day: d.key, time: s.time })}
                      className={cx(
                        "rounded-ctl font-tk-mono text-cap h-7 border px-2",
                        NUM,
                        TOUCH,
                        FOCUS,
                        EASE,
                        s.taken
                          ? "border-tk-line text-tk-ink-4 cursor-not-allowed border-dashed line-through"
                          : on
                            ? "border-tk-accent-line bg-tk-accent-tint text-tk-accent font-medium"
                            : "border-tk-line-strong bg-tk-surface text-tk-ink hover:bg-tk-hover",
                      )}
                    >
                      {s.time}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className={MUTED}>{none}</span>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

/** A clinic today: where, who runs it, how full, and whether it is open. */
export function ClinicCard({
  name,
  room,
  lead,
  booked,
  capacity,
  state,
  words,
  action,
}: {
  name: string;
  room: string;
  lead?: string;
  booked: number;
  capacity: number;
  state: { state: WorkState; words: string };
  words: { booked: (booked: number, capacity: number) => string };
  action?: ReactNode;
}) {
  return (
    <article className="rounded-card border-tk-line bg-tk-surface flex min-w-0 flex-col gap-2 border p-3">
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h4 className="text-ui text-tk-ink m-0 min-w-0 flex-1 font-semibold">{name}</h4>
        <Tag state={state.state}>{state.words}</Tag>
      </header>
      <span className={cx("flex flex-wrap gap-x-2", MUTED)}>
        <span>{room}</span>
        {lead ? <span>{lead}</span> : null}
      </span>
      <span className="flex flex-col gap-1">
        <span className={cx("text-cap text-tk-ink-2", NUM)}>{words.booked(booked, capacity)}</span>
        <Meter value={booked} max={capacity} label={words.booked(booked, capacity)} />
      </span>
      {action}
    </article>
  );
}

/** A room right now: its state as a tag, who is in it, and since when. */
export function RoomStatus({
  name,
  state,
  who,
  since,
  action,
}: {
  name: string;
  state: { state: WorkState; words: string };
  who?: string;
  since?: string;
  action?: ReactNode;
}) {
  return (
    <div className={ROW}>
      <span className="text-ui text-tk-ink w-24 font-medium">{name}</span>
      <Tag state={state.state}>{state.words}</Tag>
      <span className="text-cap text-tk-ink-2 min-w-0 flex-1">{who}</span>
      {since ? <span className={cx(MUTED, NUM)}>{since}</span> : null}
      {action}
    </div>
  );
}

/* ─── People and rota ───────────────────────────────────────────────────────────────────────────────── */

/** A staff role: a place label in one cool hue, never a health colour. */
export function RoleTag({ hue = "slate", children }: { hue?: Hue; children: ReactNode }) {
  return <Label hue={hue}>{children}</Label>;
}

/** A member of staff: name, role, where they are working, and whether they are on shift. */
export function StaffRow({
  name,
  role,
  place,
  shift,
  contact,
  action,
}: {
  name: string;
  role: ReactNode;
  place?: string;
  shift?: { state: WorkState; words: string };
  contact?: string;
  action?: ReactNode;
}) {
  return (
    <div className={ROW}>
      <Avatar name={name} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-ui text-tk-ink font-medium">{name}</span>
        <span className={cx("flex flex-wrap gap-x-2", MUTED)}>
          {place ? <span>{place}</span> : null}
          {contact ? <span className={cx("font-tk-mono", NUM)}>{contact}</span> : null}
        </span>
      </span>
      {role}
      {shift ? <Tag state={shift.state}>{shift.words}</Tag> : null}
      {action}
    </div>
  );
}

export interface ShiftKind {
  id: string;
  /** One or two letters in the cell: "D", "N". */
  code: string;
  label: string;
  /** Off is drawn empty. */
  off?: boolean;
}
/** Who works when. Each cell is a button that steps through the shift kinds; totals per day sit underneath. */
export function RosterGrid({
  label,
  days,
  staff,
  kinds,
  value,
  onChange,
  words,
}: {
  label: string;
  days: readonly string[];
  staff: readonly { id: string; name: string; role?: string }[];
  kinds: readonly ShiftKind[];
  value: Record<string, readonly string[]>;
  onChange?: (staffId: string, day: number, kind: string) => void;
  /** `none` is what the grid says when nobody is on the roster yet. */
  words: {
    staff: string;
    onDuty: string;
    cell: (name: string, day: string, shift: string) => string;
    none?: string;
  };
}) {
  const kind = (id: string | undefined) =>
    kinds.find((k) => k.id === id) ?? kinds[kinds.length - 1]!;
  const next = (id: string | undefined) =>
    kinds[(kinds.findIndex((k) => k.id === kind(id).id) + 1) % kinds.length]!.id;
  const th = "h-7 border-b border-tk-line bg-tk-sunk px-2 text-cap font-medium text-tk-ink-3";
  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-x-auto">
        <table aria-label={label} className="text-ui w-full border-collapse">
          <thead>
            <tr>
              <th scope="col" className={cx(th, "text-left")}>
                {words.staff}
              </th>
              {days.map((d) => (
                <th key={d} scope="col" className={cx(th, "text-center")}>
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!staff.length && words.none ? (
              <tr>
                <td colSpan={days.length + 1} className={cx("px-2 py-3", MUTED)}>
                  {words.none}
                </td>
              </tr>
            ) : null}
            {staff.map((s) => (
              <tr key={s.id} className="border-tk-line border-b">
                <th scope="row" className="px-2 py-1 text-left font-normal">
                  <span className="text-ui text-tk-ink block font-medium">{s.name}</span>
                  {s.role ? <span className={MUTED}>{s.role}</span> : null}
                </th>
                {days.map((d, i) => {
                  const k = kind(value[s.id]?.[i]);
                  const cls = cx(
                    "mx-auto flex size-7 items-center justify-center rounded-ctl border font-tk-mono text-cap font-medium",
                    k.off
                      ? "border-dashed border-tk-line text-tk-ink-4"
                      : "border-tk-accent-line bg-tk-accent-tint text-tk-accent",
                  );
                  return (
                    <td key={d} className="p-0.5 text-center">
                      {onChange ? (
                        <button
                          type="button"
                          aria-label={words.cell(s.name, d, k.label)}
                          title={k.label}
                          onClick={() => onChange(s.id, i, next(k.id))}
                          className={cx(cls, "hover:border-tk-accent", TOUCH, FOCUS, EASE)}
                        >
                          {k.off ? "·" : k.code}
                        </button>
                      ) : (
                        <span title={k.label} className={cls}>
                          {k.off ? "·" : k.code}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="text-cap text-tk-ink-2 px-2 py-1 text-left font-medium">
                {words.onDuty}
              </th>
              {days.map((d, i) => (
                <td key={d} className={cx("text-cap text-tk-ink text-center font-semibold", NUM)}>
                  {staff.filter((s) => !kind(value[s.id]?.[i]).off).length}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0">
        {kinds.map((k) => (
          <li key={k.id} className={cx("inline-flex items-center gap-1", MUTED)}>
            <span className="font-tk-mono text-tk-ink-2 font-medium">{k.off ? "·" : k.code}</span>
            {k.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface Assignee {
  id: string;
  name: string;
  role?: string;
  /** The most this person should hold; shown, never enforced here. */
  limit?: number;
}
/** Share patients between staff. No dragging: each card has a "move to" list, so it works from the keyboard and on a phone. */
export function AssignmentBoard({
  label,
  people,
  items,
  value,
  onAssign,
  words,
}: {
  label: string;
  people: readonly Assignee[];
  items: readonly { id: string; title: string; note?: string; tag?: ReactNode }[];
  value: Record<string, string | null>;
  onAssign: (itemId: string, personId: string | null) => void;
  words: {
    unassigned: string;
    moveTo: (title: string) => string;
    none: string;
    load: (n: number, limit?: number) => string;
  };
}) {
  const cols: { id: string | null; title: string; role?: string; limit?: number }[] = [
    { id: null, title: words.unassigned },
    ...people.map((p) => ({ id: p.id, title: p.name, role: p.role, limit: p.limit })),
  ];
  return (
    <div role="group" aria-label={label} className="@container">
      <div className="grid gap-3 @md:grid-cols-2 @3xl:grid-cols-4">
        {cols.map((c) => {
          const mine = items.filter((i) => (value[i.id] ?? null) === c.id);
          const over = c.limit != null && mine.length > c.limit;
          return (
            <section
              key={c.id ?? "none"}
              className={cx(
                "rounded-card flex min-w-0 flex-col gap-1.5 border p-2",
                c.id ? "border-tk-line bg-tk-sunk" : "border-tk-line-strong border-dashed",
              )}
            >
              <header className="flex flex-wrap items-baseline gap-x-2">
                <h4 className="text-ui text-tk-ink m-0 font-semibold">{c.title}</h4>
                {c.role ? <span className={MUTED}>{c.role}</span> : null}
                <span
                  className={cx(
                    "text-cap ml-auto",
                    NUM,
                    over ? "text-tk-ink font-semibold" : "text-tk-ink-3",
                  )}
                >
                  {words.load(mine.length, c.limit)}
                </span>
              </header>
              {mine.length ? (
                mine.map((i) => (
                  <div
                    key={i.id}
                    className="rounded-ctl border-tk-line bg-tk-surface flex flex-col gap-1 border p-2"
                  >
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-ui text-tk-ink min-w-0 flex-1 font-medium">
                        {i.title}
                      </span>
                      {i.tag}
                    </span>
                    {i.note ? <span className={MUTED}>{i.note}</span> : null}
                    <Select
                      aria-label={words.moveTo(i.title)}
                      value={c.id ?? ""}
                      onChange={(e) => onAssign(i.id, e.target.value || null)}
                    >
                      <option value="">{words.unassigned}</option>
                      {people.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                ))
              ) : (
                <span className={MUTED}>{words.none}</span>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** A request waiting for a decision. Approving is one press; rejecting asks for the reason first, because the asker will read it. */
export function ApprovalItem({
  title,
  by,
  at,
  facts,
  decided,
  onApprove,
  onReject,
  words,
  busy,
  disabledReason,
}: {
  /** The decision is being saved: the pressed button spins and neither can be pressed twice. */
  busy?: boolean;
  /** Why this person cannot decide it: "Only the head of department can approve leave". Both buttons say it. */
  disabledReason?: string;
  title: string;
  by: string;
  at: string;
  facts?: readonly { label: string; value: ReactNode }[];
  decided?: { state: WorkState; words: string; note?: string };
  onApprove: () => void;
  onReject: (reason: string) => void;
  words: {
    approve: string;
    reject: string;
    reason: string;
    needReason: string;
    confirmReject: string;
    back: string;
  };
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  return (
    <article className="rounded-card border-tk-line bg-tk-surface flex flex-col gap-2 border p-3">
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-ui text-tk-ink font-semibold">{title}</span>
          <span className={MUTED}>
            {by} · <span className={NUM}>{at}</span>
          </span>
        </span>
        {decided ? <Tag state={decided.state}>{decided.words}</Tag> : null}
      </header>
      {facts?.length ? (
        <dl className="m-0 flex flex-wrap gap-x-6 gap-y-1">
          {facts.map((f) => (
            <div key={f.label} className="flex flex-col">
              <dt className={LABEL}>{f.label}</dt>
              <dd className="text-ui text-tk-ink m-0">{f.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {decided ? (
        decided.note ? (
          <p className="text-cap text-tk-ink-2 m-0">{decided.note}</p>
        ) : null
      ) : rejecting ? (
        <div className="flex flex-col gap-2">
          <Field
            label={words.reason}
            error={tried && !reason.trim() ? words.needReason : undefined}
          >
            {(ids) => (
              <Textarea
                {...ids}
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            )}
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button tone="ghost" onClick={() => setRejecting(false)}>
              {words.back}
            </Button>
            <Button
              busy={busy}
              disabledReason={disabledReason}
              onClick={() => {
                setTried(true);
                if (reason.trim()) onReject(reason.trim());
              }}
            >
              {words.confirmReject}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap justify-end gap-2">
          <Button disabledReason={disabledReason} onClick={() => setRejecting(true)}>
            {words.reject}
          </Button>
          <Button tone="primary" busy={busy} disabledReason={disabledReason} onClick={onApprove}>
            {words.approve}
          </Button>
        </div>
      )}
    </article>
  );
}

/* ─── Money, stock and reports ──────────────────────────────────────────────────────────────────────── */

const money = (n: number) => n.toLocaleString("en-UG");
/** One charge: what, how many, and the amount, digits lined up. A waived line says so and counts as nothing. */
export function PaymentLine({
  item,
  qty,
  amount,
  currency = "UGX",
  waived,
  note,
}: {
  item: string;
  qty?: number;
  amount: number;
  currency?: string;
  waived?: string;
  note?: string;
}) {
  return (
    <div className={ROW}>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-ui text-tk-ink">
          {item}
          {qty != null && qty !== 1 ? (
            <span className={cx("text-tk-ink-3", NUM)}> × {qty}</span>
          ) : null}
        </span>
        {note ? <span className={MUTED}>{note}</span> : null}
      </span>
      {waived ? <Tag state="done">{waived}</Tag> : null}
      <span
        className={cx(
          "text-ui",
          NUM,
          waived ? "text-tk-ink-3 line-through" : "text-tk-ink font-medium",
        )}
      >
        {money(amount)} <span className={MUTED}>{currency}</span>
      </span>
    </div>
  );
}
export interface Charge {
  key: string;
  item: string;
  qty?: number;
  amount: number;
  waived?: string;
}
/** A receipt: the charges, what was paid and how, and what is still owed. The sums are done here from the lines given. */
export function Receipt({
  title,
  number,
  lines,
  paid,
  method,
  currency = "UGX",
  words,
  action,
}: {
  title: string;
  number: string;
  lines: readonly Charge[];
  paid: number;
  method?: string;
  currency?: string;
  /** `none` is what the receipt says when nothing has been charged yet; with no lines it never says "settled". */
  words: { total: string; paid: string; due: string; settled: string; none?: string };
  action?: ReactNode;
}) {
  const total = lines.reduce((n, l) => n + (l.waived ? 0 : l.amount), 0);
  const due = Math.max(0, total - paid);
  const sum = (label: string, n: number, strong?: boolean) => (
    <div className="flex items-baseline justify-between gap-3 py-0.5">
      <dt className={cx("text-ui", strong ? "text-tk-ink font-semibold" : "text-tk-ink-2")}>
        {label}
      </dt>
      <dd className={cx("text-ui m-0", NUM, strong ? "text-tk-ink font-semibold" : "text-tk-ink")}>
        {money(n)} <span className={MUTED}>{currency}</span>
      </dd>
    </div>
  );
  return (
    <article
      data-tk-keep
      className="rounded-card border-tk-line bg-tk-surface flex flex-col gap-2 border p-3"
    >
      <header className="flex flex-wrap items-baseline gap-x-2">
        <h4 className="text-ui text-tk-ink m-0 min-w-0 flex-1 font-semibold">{title}</h4>
        <Code>{number}</Code>
      </header>
      <div>
        {!lines.length && words.none ? <p className={cx("m-0", MUTED)}>{words.none}</p> : null}
        {lines.map((l) => (
          <PaymentLine
            key={l.key}
            item={l.item}
            qty={l.qty}
            amount={l.amount}
            waived={l.waived}
            currency={currency}
          />
        ))}
      </div>
      <dl className="border-tk-line-strong m-0 border-t pt-1">
        {sum(words.total, total, true)}
        {sum(method ? `${words.paid} · ${method}` : words.paid, paid)}
        {sum(words.due, due, true)}
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {due === 0 && lines.length ? <Tag state="done">{words.settled}</Tag> : <span />}
        {action}
      </div>
    </article>
  );
}

/** A stocked item: how much is on hand against the reorder level the store set. Low is said in words, in ink. */
export function StockLine({
  item,
  onHand,
  unit,
  reorderAt,
  expiry,
  words,
  action,
}: {
  item: string;
  onHand: number;
  unit: string;
  reorderAt?: number;
  expiry?: string;
  words: { low: string; out: string; reorderAt: (n: number) => string };
  action?: ReactNode;
}) {
  const out = onHand <= 0;
  const low = !out && reorderAt != null && onHand <= reorderAt;
  return (
    <div className={ROW}>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-ui text-tk-ink font-medium">{item}</span>
        <span className={cx("flex flex-wrap gap-x-2", MUTED)}>
          {reorderAt != null ? <span className={NUM}>{words.reorderAt(reorderAt)}</span> : null}
          {expiry ? <span className={NUM}>{expiry}</span> : null}
        </span>
      </span>
      {out ? (
        <Tag state="todo">{words.out}</Tag>
      ) : low ? (
        <Tag state="doing">{words.low}</Tag>
      ) : null}
      {reorderAt != null ? (
        <span className="w-20">
          <Meter
            value={Math.min(onHand, reorderAt * 3)}
            max={reorderAt * 3}
            label={`${onHand} ${unit}`}
          />
        </span>
      ) : null}
      <span className={cx("text-ui text-tk-ink w-20 text-right font-semibold", NUM)}>
        {onHand} <span className={cx("font-normal", MUTED)}>{unit}</span>
      </span>
      {action}
    </div>
  );
}

export interface Activity {
  key: string;
  who: string;
  what: string;
  target?: string;
  at: string;
}
/** What staff did, newest first: who, the verb, the thing, the time. */
export function ActivityFeed({
  label,
  items,
  empty,
}: {
  label: string;
  items: readonly Activity[];
  empty: string;
}) {
  if (!items.length) return <p className={cx("m-0", MUTED)}>{empty}</p>;
  return (
    <ol aria-label={label} className="m-0 flex list-none flex-col p-0">
      {items.map((a) => (
        <li
          key={a.key}
          className="border-tk-line flex items-start gap-2 border-b py-1.5 last:border-b-0"
        >
          <Avatar name={a.who} size="s" />
          <span className="text-ui text-tk-ink-2 min-w-0 flex-1">
            <span className="text-tk-ink font-medium">{a.who}</span> {a.what}
            {a.target ? <span className="text-tk-ink font-medium"> {a.target}</span> : null}
          </span>
          <time className={cx("font-tk-mono text-micro text-tk-ink-3", ONE_LINE, NUM)}>{a.at}</time>
        </li>
      ))}
    </ol>
  );
}

/** A report on a tile: the figure, its period, the shape of the trend, and a way in. */
export function ReportTile({
  title,
  value,
  unit,
  period,
  trend,
  onOpen,
  open,
  loading,
  missing,
}: {
  /** The figure is being counted: the title stays, the figure is a placeholder, and this is what is read out. */
  loading?: string;
  /** What to say when there is no figure (value is null): "Not counted yet". Never a zero that was not measured. */
  missing?: string;
  title: string;
  value: ReactNode;
  unit?: string;
  period: string;
  trend?: readonly number[];
  onOpen?: () => void;
  open?: string;
}) {
  return (
    <article className="rounded-card border-tk-line bg-tk-surface flex min-w-0 flex-col gap-1 border p-3">
      <span className={LABEL}>{title}</span>
      <span className="flex flex-wrap items-end justify-between gap-2">
        <span className="flex items-baseline gap-1">
          {loading ? (
            <span
              role="status"
              aria-label={loading}
              className="rounded-mark bg-tk-hover my-1 inline-block h-6 w-16 animate-pulse motion-reduce:animate-none"
            />
          ) : value == null && missing ? (
            <span className="text-ui text-tk-ink-3">{missing}</span>
          ) : (
            <>
              <span className={cx("text-head text-tk-ink font-semibold", NUM)}>{value}</span>
              {unit ? <span className={MUTED}>{unit}</span> : null}
            </>
          )}
        </span>
        {trend && trend.length > 1 && !loading ? (
          <Sparkline points={trend} label={`${title}: ${period}`} width={88} height={24} />
        ) : null}
      </span>
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span className={MUTED}>{period}</span>
        {onOpen ? (
          <Button size="s" tone="link" onClick={onOpen}>
            {open}
          </Button>
        ) : null}
      </span>
    </article>
  );
}
