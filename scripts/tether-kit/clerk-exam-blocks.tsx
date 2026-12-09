/**
 * The examination's structured blocks and links, from the catalogue's scales (PROMPT-CLERKING-EXAM-V2
 * §5): the pulses grid (Cardiovascular), power, reflexes and plantars with the UMN/LMN hint
 * (Nervous), the AMTS (Nervous), the intimate-examination gate (Rectal and genital), and the
 * read-only rows that show a fact owned elsewhere with a way to open its owner.
 */
import type { Derived } from "./clerk-data";
import type { ExamItem } from "@/lib/clerking/exam/catalogue";
import type { Blocks, ExamDraft, Gate } from "@/lib/clerking/exam/payload";
import { useState } from "react";
import { ArrowUpRightIcon, LinkIcon } from "lucide-react";

import { Button, Chip, cx, FOCUS, ICON, Input, NUM, StatusTag, Tag } from "@/components/tether-kit";
import * as A from "@/lib/clerking/exam/answers";
import { motorPattern } from "@/lib/clerking/exam/classifiers";
import { itemSummary } from "@/lib/clerking/exam/compose";
import { EXAM_CATALOGUE as CAT } from "@/lib/clerking/exam/load";
import { amts, gcsText } from "@/lib/clerking/exam/scores";

type OnEx = (fn: (e: ExamDraft) => ExamDraft) => void;
type Side = "R" | "L";
const SIDES: Side[] = ["R", "L"];
const slug = (s: string) => s.toLowerCase().replace(/\s+/g, "_");

const SC = CAT.data.scales as unknown as {
  amts: { items: { n: number; text: string; uganda_adaptation: boolean }[]; note?: string };
  ninds_reflex: { plantar_options: string[] };
  pulses_grid: { values: string[] };
  mrc_power: { grades: [number, string][] };
};

/** A block's frame: a title, its actions and its body. */
function Frame({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="rounded-ctl border-tk-line bg-tk-surface flex flex-col gap-2 border p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-ui text-tk-ink m-0 font-semibold">{title}</h4>
        {aside ? <span className="flex flex-wrap items-center gap-1.5">{aside}</span> : null}
      </div>
      {children}
    </section>
  );
}

/** One small square value in a grid cell; the same value again clears it. */
function Cell({
  on,
  text,
  title,
  onClick,
  wide,
}: {
  on: boolean;
  text: string;
  title?: string;
  onClick?: () => void;
  wide?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={title}
      disabled={!onClick}
      onClick={onClick}
      className={cx(
        "rounded-mark text-cap h-6 border font-medium",
        wide ? "px-1.5" : "min-w-6 px-1",
        on
          ? "border-tk-accent-line bg-tk-accent-tint text-tk-accent"
          : "border-tk-line text-tk-ink-2 hover:bg-tk-hover",
        !onClick && "cursor-default",
        NUM,
        FOCUS,
      )}
    >
      {text}
    </button>
  );
}

/** A right and left grid: one row per movement, reflex or pulse. */
function SideGrid({
  rows,
  values,
  get,
  onPick,
  wide,
}: {
  rows: { key: string; root?: string }[];
  values: { id: string; text: string; title?: string }[];
  get: (row: string, side: Side) => string | undefined;
  onPick?: (row: string, side: Side, id: string) => void;
  wide?: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="text-cap text-tk-ink-3 text-left">
            <th className="py-1 pr-3 font-normal">&nbsp;</th>
            <th className="py-1 pr-3 font-normal">Right</th>
            <th className="py-1 font-normal">Left</th>
          </tr>
        </thead>
        <tbody className="divide-tk-line divide-y">
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row" className="text-ui text-tk-ink py-1.5 pr-3 text-left font-normal">
                {r.key}
                {r.root ? <span className="text-cap text-tk-ink-3"> · {r.root}</span> : null}
              </th>
              {SIDES.map((sd) => (
                <td key={sd} className="py-1.5 pr-3">
                  <span className="flex flex-wrap gap-0.5">
                    {values.map((v) => (
                      <Cell
                        key={v.id}
                        on={get(r.key, sd) === v.id}
                        text={v.text}
                        title={v.title}
                        wide={wide}
                        onClick={onPick ? () => onPick(r.key, sd, v.id) : undefined}
                      />
                    ))}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ─── Pulses ──────────────────────────────────────────────────────── */

type Pulse = NonNullable<NonNullable<Blocks["pulses"]>[string]["R"]>;

export function PulsesBlock({
  ex,
  onEx,
  rows,
  readOnly,
}: {
  ex: ExamDraft;
  onEx?: OnEx;
  rows?: readonly string[];
  readOnly?: boolean;
}) {
  const list = rows ?? CAT.grids.pulses;
  const values = SC.pulses_grid.values.map((w) => ({ id: w.toLowerCase(), text: w }));
  const cells = ex.blocks.pulses ?? {};
  return (
    <Frame
      title="Peripheral pulses"
      aside={
        readOnly || !onEx ? null : (
          <Button size="s" onClick={() => onEx((d) => A.fillGrid(d, "pulses", list, "present"))}>
            Rest present
          </Button>
        )
      }
    >
      <SideGrid
        wide
        rows={list.map((k) => ({ key: k }))}
        values={values}
        get={(row, sd) => cells[row]?.[sd]}
        onPick={
          readOnly || !onEx
            ? undefined
            : (row, sd, id) => onEx((d) => A.setGridCell(d, "pulses", row, sd, id as Pulse))
        }
      />
    </Frame>
  );
}

/* ─── Power, reflexes, plantars ───────────────────────────────────── */

type Mrc = NonNullable<NonNullable<Blocks["power"]>[string]["R"]>;
type Plantar = NonNullable<NonNullable<Blocks["plantars"]>["R"]>;
const MRC: Mrc[] = ["0", "1", "2", "3", "4-", "4", "4+", "5"];

export function MotorBlock({ ex, x, onEx }: { ex: ExamDraft; x: Derived; onEx: OnEx }) {
  const b = ex.blocks;
  const hint = motorPattern(x.exam.x);
  const grade = (n: string) => SC.mrc_power.grades.find((g) => String(g[0]) === n[0])?.[1];
  const power = CAT.grids.power.map((r) => ({ key: r.movement, root: r.root }));
  const reflexes = CAT.grids.reflexes.map((r) => ({ key: r.reflex, root: r.root }));
  const plantars = SC.ninds_reflex.plantar_options.map((w) => ({ id: slug(w), text: w }));
  const setPlantar = (sd: Side, id: string) =>
    onEx((d) => {
      const cur = { ...d.blocks.plantars };
      if (cur[sd] === id) delete cur[sd];
      else cur[sd] = id as Plantar;
      return A.setBlocks(d, { plantars: cur.R || cur.L ? cur : undefined });
    });
  return (
    <div className="flex flex-col gap-2">
      {hint ? (
        <span aria-live="polite">
          <StatusTag tone="info">{hint}</StatusTag>
        </span>
      ) : null}
      <div className="grid gap-2 @5xl:grid-cols-2">
        <Frame
          title="Power (MRC)"
          aside={
            <Button
              size="s"
              onClick={() =>
                onEx((d) =>
                  A.fillGrid(
                    d,
                    "power",
                    power.map((r) => r.key),
                    "5",
                  ),
                )
              }
            >
              Rest 5
            </Button>
          }
        >
          <SideGrid
            rows={power}
            values={MRC.map((m) => ({ id: m, text: m, title: grade(m) }))}
            get={(row, sd) => b.power?.[row]?.[sd]}
            onPick={(row, sd, id) => onEx((d) => A.setGridCell(d, "power", row, sd, id as Mrc))}
          />
        </Frame>
        <div className="flex flex-col gap-2">
          <Frame
            title="Reflexes (NINDS)"
            aside={
              <Button
                size="s"
                onClick={() =>
                  onEx((d) =>
                    A.fillGrid(
                      d,
                      "reflexes",
                      reflexes.map((r) => r.key),
                      2,
                    ),
                  )
                }
              >
                Rest 2
              </Button>
            }
          >
            <SideGrid
              rows={reflexes}
              values={[0, 1, 2, 3, 4].map((n) => ({ id: String(n), text: String(n) }))}
              get={(row, sd) => {
                const v = b.reflexes?.[row]?.[sd];
                return v === undefined ? undefined : String(v);
              }}
              onPick={(row, sd, id) =>
                onEx((d) => A.setGridCell(d, "reflexes", row, sd, Number(id)))
              }
            />
          </Frame>
          <Frame title="Plantars">
            <SideGrid
              wide
              rows={[{ key: "Plantar response" }]}
              values={plantars}
              get={(_, sd) => b.plantars?.[sd]}
              onPick={(_, sd, id) => setPlantar(sd, id)}
            />
          </Frame>
        </div>
      </div>
    </div>
  );
}

/* ─── AMTS ────────────────────────────────────────────────────────── */

export function AmtsBlock({ ex, onEx }: { ex: ExamDraft; onEx: OnEx }) {
  const given = ex.blocks.amts ?? {};
  const score = amts(ex);
  const cut = CAT.refNumber("REF-EX-AMTS-IMPAIRED") ?? 6;
  const low = !!score?.complete && score.score <= cut;
  const answer = (n: number, a: "correct" | "incorrect") =>
    onEx((d) => {
      const next = { ...d.blocks.amts };
      if (next[n] === a) delete next[n];
      else next[n] = a;
      return A.setBlocks(d, { amts: Object.keys(next).length ? next : undefined });
    });
  return (
    <Frame
      title="AMTS · Abbreviated Mental Test"
      aside={
        score ? (
          score.complete ? (
            <>
              <StatusTag tone={low ? "caution" : "ok"}>AMTS {score.score}/10</StatusTag>
              {low ? (
                <span className="text-cap text-tk-ink-2">
                  {cut} or less suggests delirium or dementia
                </span>
              ) : null}
            </>
          ) : (
            <Tag>{score.answered} of 10 asked</Tag>
          )
        ) : (
          <span className="text-cap text-tk-ink-3">Optional</span>
        )
      }
    >
      <ol className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
        {SC.amts.items.map((q) => (
          <li key={q.n} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
            <span className="text-ui text-tk-ink">
              <span className={cx("text-tk-ink-3", NUM)}>{q.n}. </span>
              {q.text}
              {q.uganda_adaptation ? (
                <span className="text-cap text-tk-ink-3"> · Uganda wording</span>
              ) : null}
            </span>
            <span className="flex gap-1">
              <Chip selected={given[q.n] === "correct"} onClick={() => answer(q.n, "correct")}>
                Correct
              </Chip>
              <Chip selected={given[q.n] === "incorrect"} onClick={() => answer(q.n, "incorrect")}>
                Incorrect
              </Chip>
            </span>
          </li>
        ))}
      </ol>
      {SC.amts.note ? <span className="text-cap text-tk-ink-3">{SC.amts.note}</span> : null}
    </Frame>
  );
}

/* ─── The intimate-examination gate ───────────────────────────────── */

const CONSENT: { id: Gate["consent"]; label: string }[] = [
  { id: "verbal", label: "Verbal consent given" },
  { id: "best_interests", label: "Unable to consent: best-interests decision recorded" },
];
const CHAPERONE: { id: Gate["chaperone"]; label: string }[] = [
  { id: "present", label: "Offered and present" },
  { id: "declined", label: "Offered and declined" },
  { id: "not_offered_emergency", label: "Not offered: emergency" },
];

export const gateIsOpen = (d: ExamDraft) =>
  !!d.gate?.reason?.trim() &&
  !!d.gate.consent &&
  !!d.gate.chaperone &&
  (d.gate.chaperone !== "present" || !!d.gate.name?.trim());

export function IntimateGate({
  ex,
  onEx,
  reason0,
  onDeclined,
}: {
  ex: ExamDraft;
  onEx: OnEx;
  reason0: string;
  onDeclined: () => void;
}) {
  const g = ex.gate;
  const [draft, setDraft] = useState({
    reason: g?.reason ?? reason0,
    consent: g?.consent,
    chaperone: g?.chaperone,
    name: g?.name ?? "",
    role: g?.role ?? "",
  });
  const open = gateIsOpen(ex);
  const ready =
    !!draft.reason.trim() &&
    !!draft.consent &&
    !!draft.chaperone &&
    (draft.chaperone !== "present" || !!draft.name.trim());
  if (open && g)
    return (
      <div className="rounded-ctl bg-tk-sunk flex flex-wrap items-center gap-2 px-3 py-2">
        <StatusTag tone="ok">Consent and chaperone recorded</StatusTag>
        <span className="text-cap text-tk-ink-2">
          {g.chaperone === "present"
            ? `Chaperone: ${g.name}${g.role ? `, ${g.role}` : ""}.`
            : CHAPERONE.find((c) => c.id === g.chaperone)?.label}{" "}
          {g.consent === "verbal" ? "Verbal consent." : "Best-interests decision."} Reason:{" "}
          {g.reason}
        </span>
        <Button
          size="s"
          onClick={() =>
            onEx((d) => {
              const { gate: _g, ...rest } = d;
              return rest;
            })
          }
        >
          Change
        </Button>
      </div>
    );
  return (
    <div className="rounded-ctl border-tk-line flex flex-col gap-2 border p-3">
      <span className="text-ui text-tk-ink font-semibold">Before an intimate examination</span>
      <span className="text-cap text-tk-ink-3">
        Items stay locked until consent and the chaperone are recorded. The record goes into the
        note and is audited with who and when.
      </span>
      <label className="text-cap text-tk-ink-2 flex flex-col gap-1">
        Reason for the examination
        <Input
          value={draft.reason}
          onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
        />
      </label>
      <span className="text-cap text-tk-ink-2">Consent</span>
      <span className="flex flex-wrap gap-1">
        {CONSENT.map((c) => (
          <Chip
            key={c.id}
            selected={draft.consent === c.id}
            onClick={() => setDraft({ ...draft, consent: c.id })}
          >
            {c.label}
          </Chip>
        ))}
        <Chip selected={false} onClick={onDeclined}>
          Patient declined
        </Chip>
      </span>
      <span className="text-cap text-tk-ink-2">Chaperone</span>
      <span className="flex flex-wrap gap-1">
        {CHAPERONE.map((c) => (
          <Chip
            key={c.id}
            selected={draft.chaperone === c.id}
            onClick={() => setDraft({ ...draft, chaperone: c.id })}
          >
            {c.label}
          </Chip>
        ))}
      </span>
      {draft.chaperone === "present" ? (
        <span className="grid gap-2 @xl:grid-cols-2">
          <label className="text-cap text-tk-ink-2 flex flex-col gap-1">
            Name of the chaperone
            <Input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
          <label className="text-cap text-tk-ink-2 flex flex-col gap-1">
            Role
            <Input
              value={draft.role}
              onChange={(e) => setDraft({ ...draft, role: e.target.value })}
            />
          </label>
        </span>
      ) : null}
      <span>
        <Button
          tone="primary"
          size="s"
          disabledReason={ready ? undefined : "Reason, consent and chaperone first"}
          onClick={() =>
            onEx((d) => ({
              ...d,
              gate: {
                reason: draft.reason.trim(),
                consent: draft.consent!,
                chaperone: draft.chaperone!,
                ...(draft.chaperone === "present"
                  ? {
                      name: draft.name.trim(),
                      ...(draft.role.trim() ? { role: draft.role.trim() } : {}),
                    }
                  : {}),
                at: new Date().toISOString(),
                by: "Sample clinician",
              },
            }))
          }
        >
          Record and unlock
        </Button>
      </span>
    </div>
  );
}

/* ─── A fact owned elsewhere ──────────────────────────────────────── */

export function LinkRow({
  item,
  ex,
  x,
  onGo,
}: {
  item: ExamItem;
  ex: ExamDraft;
  x: Derived;
  onGo: (system: string, part?: string, item?: string) => void;
}) {
  const r = item.response as { owner: string; also?: string };
  const owners = [r.owner, ...(r.also ? [r.also] : [])];
  const xr = x.exam.x;
  const shown = owners.map((id) => {
    if (id === "ex.general.consciousness") {
      const c = xr.exam.blocks.consciousness;
      const t = gcsText(c) ?? (c?.acvpu ? `ACVPU ${c.acvpu}` : null);
      return {
        id,
        label: "Consciousness",
        text: t,
        place: { system: "general", part: "consciousness" },
      };
    }
    if (id === "ex.cardiovascular.pulses_grid") {
      const p = ex.blocks.pulses ?? {};
      const bits = ["Dorsalis pedis", "Posterior tibial"].flatMap((row) =>
        SIDES.map((sd) => (p[row]?.[sd] ? `${row} ${sd} ${p[row]![sd]}` : null)),
      );
      const t = bits.filter(Boolean).join(", ");
      return {
        id,
        label: "Foot pulses",
        text: t || null,
        place: { system: "cardiovascular", part: "palpation" },
      };
    }
    const owner = CAT.item(id);
    const place = CAT.placeOf(id);
    const s = owner ? itemSummary(xr, x.exam.results, owner, ex.entries[id]) : null;
    return {
      id,
      label: owner?.label ?? id,
      text: s?.text ?? null,
      place: place ? { system: place.system.id, part: place.part.id, item: id } : null,
    };
  });
  const sys = (s: string) => CAT.system(s)?.name ?? s;
  return (
    <li className="grid items-start gap-x-4 gap-y-1.5 px-3 py-2.5 @xl:grid-cols-[12rem_minmax(0,1fr)]">
      <span className="text-ui text-tk-ink flex items-center gap-2 pt-0.5 font-medium">
        <LinkIcon {...ICON} className="text-tk-ink-3 size-3.5 shrink-0" aria-label="Linked" />
        {item.label}
      </span>
      <span className="flex flex-col gap-1">
        {shown.map((o) => {
          const pl = o.place as { system: string; part?: string; item?: string } | null;
          return (
            <span key={o.id} className="flex flex-wrap items-center gap-2">
              <span className="text-ui text-tk-ink">
                {o.text ?? <span className="text-tk-ink-3">{o.label}: not recorded yet</span>}
              </span>
              {pl ? (
                <button
                  type="button"
                  onClick={() => onGo(pl.system, pl.part, pl.item)}
                  className={cx(
                    "rounded-ctl text-cap text-tk-accent inline-flex items-center gap-0.5 font-medium",
                    FOCUS,
                  )}
                >
                  Recorded in {sys(pl.system)}
                  <ArrowUpRightIcon {...ICON} className="size-3" />
                </button>
              ) : null}
            </span>
          );
        })}
      </span>
    </li>
  );
}
