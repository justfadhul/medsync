/**
 * Send-outs: one hand-over of a sealed manifest as a chain-of-custody step (to the courier, signed in at the hub,
 * received at the partner). The chain so far, each specimen checked against the printed manifest with its time in
 * transit against its stability rule, the step's own checks (box label and seal, who signs and for whom, the cool
 * box and a logger reading, the partner's references, anything extra in the box), and the follow-ups a problem
 * raises: missing in transit, damaged or refused, transit limit passed. Rules come from lab-sendouts-data.ts;
 * where a rule is unset the desk says so.
 */
import type { LabState, Manifest, SendOut } from "./lab-data";
import type {
  CoolBox,
  CustodyStep,
  ItemCheck,
  SealState,
  SignHow,
  SoFar,
} from "./lab-sendouts-data";
import { useState } from "react";

import {
  Button,
  Checkbox,
  Chip,
  Code,
  cx,
  Input,
  NUM,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, Inset, TextField } from "./desk-frame";
import { DialogCols, Side } from "./desk-parts";
import { log, NOW, test, useLab } from "./lab-data";
import { byLine, opts, Recorded } from "./lab-parts";
import {
  breached,
  coldChain,
  COOL_WORD,
  CUSTODY_WORD,
  HUB,
  ITEM_CHECK_WORD,
  lc,
  problemWord,
  SEAL_WORD,
  SIGN_HOW_AT,
  SIGN_HOW_WORD,
  soFarCheck,
  soFarWord,
  spanWord,
  STABILITY,
  transitCheck,
} from "./lab-sendouts-data";

/* ─── Time ────────────────────────────────────────────────────────────────────────────────────────── */

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
/** A desk stamp ("today 10:40", "Wednesday 9 December, 08:30") as a time; null when it carries no clock time. */
export function stampMs(at: string): number | null {
  const t = at.match(/(\d{1,2}):(\d{2})/);
  const d = (at.startsWith("today") ? NOW.day : at).match(/(\d{1,2}) ([A-Z][a-z]+)/);
  const mi = d ? MONTHS.indexOf(d[2]!) : -1;
  if (!t || !d || mi < 0) return null;
  return Date.UTC(2026, mi, Number(d[1]), Number(t[1]), Number(t[2]));
}
const stamp = () => `today ${NOW.time}`;

/** The earliest timed hand-over of a send-out (normally packing) and the hours since, to now. */
export function outSince(so: SendOut): { at: string; hours: number } | null {
  const now = stampMs(stamp())!;
  const first = (so.custody ?? [])
    .map((c) => ({ at: c.at, ms: stampMs(c.at) }))
    .filter((c): c is { at: string; ms: number } => c.ms !== null)
    .sort((a, b) => a.ms - b.ms)[0];
  return first ? { at: first.at, hours: Math.max(0, (now - first.ms) / 3_600_000) } : null;
}

/* ─── Small parts ─────────────────────────────────────────────────────────────────────────────────── */

/** Time in transit so far against the rule, as a specimen state: an icon and a word, or a plain tag. */
export function SoFarTag({ c, cool }: { c: SoFar; cool?: boolean }) {
  if (breached(c)) return <StatusTag tone="caution">Transit limit passed</StatusTag>;
  if (c.kind === "if_cool")
    return cool === false ? (
      <StatusTag tone="caution">Cool chain not shown</StatusTag>
    ) : (
      <Tag>Only if kept cool</Tag>
    );
  if (c.kind === "ok" || c.kind === "any_temp")
    return <StatusTag tone="ok">Within transit limit</StatusTag>;
  return <Tag>{c.kind === "unset" ? "No transit rule" : "No transit reading"}</Tag>;
}

const COLD_WORD = { yes: "Yes, 2–8 °C", no: "No", unset: "Not set" } as const;
const sampleOf = (so: SendOut) => STABILITY[so.test]?.sample ?? test(so.test).specimen;

/** The steps a send-out passes, by its route. */
export const stepsFor = (route: "hub" | "direct" | undefined): CustodyStep[] =>
  route === "direct" ? ["packed", "courier", "received"] : ["packed", "courier", "hub", "received"];

/**
 * The chain so far for a manifest or one specimen: each hand-over with who signed, for whom, when and how. The
 * step being recorded is marked; later ones are still to come.
 */
export function CustodyChain({
  items,
  steps,
  current,
  prints,
}: {
  items: SendOut[];
  steps: CustodyStep[];
  current?: CustodyStep;
  prints?: number;
}) {
  const at = current ? steps.indexOf(current) : -1;
  const firstOut = items.map(outSince).find(Boolean);
  return (
    <Side label="Chain of custody so far">
      <ol className="border-tk-line rounded-panel m-0 flex list-none flex-col border p-1">
        {steps.map((step, i) => {
          const done = items.flatMap((x) => (x.custody ?? []).filter((c) => c.step === step));
          const e = done[0];
          const now = step === current;
          const later = at >= 0 && i > at;
          return (
            <li
              key={step}
              aria-current={now ? "step" : undefined}
              className={cx(
                "rounded-ctl flex min-w-0 flex-col gap-0.5 px-2.5 py-1.5",
                now && "bg-tk-sunk",
              )}
            >
              <span className="flex flex-wrap items-center gap-1.5">
                <span className={cx("text-cap text-tk-ink-3", NUM)}>{i + 1}</span>
                <span className="text-ui text-tk-ink font-medium">{CUSTODY_WORD[step]}</span>
                {now ? (
                  <Tag state="live">This step</Tag>
                ) : e ? (
                  <Tag state="done">Signed</Tag>
                ) : later ? (
                  <Tag>To come</Tag>
                ) : (
                  <Tag>Not recorded</Tag>
                )}
              </span>
              {e && !now ? (
                <span className="text-cap text-tk-ink-2">
                  {e.signed}
                  {e.role ? `, ${e.role}` : ""}
                  {e.org ? `, ${e.org}` : ""} · {e.at}
                  {" · "}
                  {e.how ? SIGN_HOW_WORD[e.how] : `recorded by ${e.by}`}
                  {e.box ? ` · box ${e.box}` : ""}
                  {e.seal ? ` · ${SEAL_WORD[e.seal].toLowerCase()}` : ""}
                  {e.cool ? ` · ${COOL_WORD[e.cool].toLowerCase()}` : ""}
                  {typeof e.logger === "number" ? ` · logger ${e.logger} °C` : ""}
                  {e.check && e.check !== "present"
                    ? ` · ${ITEM_CHECK_WORD[e.check].toLowerCase()}`
                    : ""}
                  {done.length < items.length
                    ? ` · ${done.length} of ${items.length} specimens`
                    : ""}
                  {step === "packed" && prints ? ` · manifest printed ${prints}×` : ""}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
      <span className={cx("text-cap text-tk-ink-2", NUM)}>
        {firstOut
          ? `Out ${spanWord(firstOut.hours)} since ${firstOut.at.replace("today ", "today, ")}. Collection time is not on the send-out, so the specimen is older than this.`
          : "No timed hand-over yet: time in transit cannot be counted."}
      </span>
    </Side>
  );
}

/** One specimen's check: three chips, read out with the specimen number. */
function CheckChips({
  spec,
  value,
  onChange,
}: {
  spec: string;
  value: ItemCheck | "";
  onChange: (v: ItemCheck) => void;
}) {
  return (
    <span role="group" aria-label={`${spec} at this hand-over`} className="flex flex-wrap gap-1">
      {(["present", "missing", "damaged"] as const).map((k) => (
        <Chip key={k} selected={value === k} onClick={() => onChange(k)}>
          {k === "damaged" ? "Damaged" : ITEM_CHECK_WORD[k]}
        </Chip>
      ))}
    </span>
  );
}

interface Row {
  so: SendOut;
  c: SoFar;
  /** Already reported missing or refused before this step. */
  gone: boolean;
}

/** The manifest's specimens as a compact table on a white panel, each checked at this hand-over. */
function ItemTable({
  rows,
  checks,
  onCheck,
  refs,
  onRef,
  cool,
}: {
  rows: Row[];
  checks: Record<string, ItemCheck | "">;
  onCheck: (id: string, v: ItemCheck) => void;
  refs?: Record<string, string>;
  onRef?: (id: string, v: string) => void;
  cool?: boolean;
}) {
  const TH = "text-cap text-tk-ink-3 px-2.5 py-1.5 text-left font-medium";
  return (
    <div className="border-tk-line bg-tk-surface rounded-panel @container overflow-hidden border">
      <table className="w-full border-collapse">
        <thead className="border-tk-line border-b">
          <tr>
            <th scope="col" className={TH}>
              Specimen
            </th>
            <th scope="col" className={cx(TH, "hidden @lg:table-cell")}>
              Cold chain
            </th>
            <th scope="col" className={cx(TH, "hidden @md:table-cell")}>
              Transit
            </th>
            <th scope="col" className={TH}>
              Check
            </th>
          </tr>
        </thead>
        <tbody className="divide-tk-line divide-y">
          {rows.map(({ so, c, gone }) => {
            const cc = coldChain(so.test);
            const tag = <SoFarTag c={c} cool={cc === "yes" ? cool : undefined} />;
            return (
              <tr key={so.id} className="align-top">
                <th scope="row" className="text-ui text-tk-ink px-2.5 py-1.5 text-left font-normal">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <Code>{so.spec}</Code>
                      {test(so.test).name}
                    </span>
                    <span className="text-cap text-tk-ink-3">
                      {sampleOf(so)}
                      <span className="@lg:hidden"> · cold chain {lc(COLD_WORD[cc])}</span>
                    </span>
                    <span className="flex flex-col gap-0.5 @md:hidden">
                      <span>{tag}</span>
                      <span className="text-cap text-tk-ink-3">{soFarWord(c)}</span>
                    </span>
                  </span>
                </th>
                <td className="text-cap text-tk-ink-2 hidden px-2.5 py-1.5 @lg:table-cell">
                  {COLD_WORD[cc]}
                </td>
                <td className="hidden px-2.5 py-1.5 @md:table-cell">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span>{tag}</span>
                    <span className="text-cap text-tk-ink-3">{soFarWord(c)}</span>
                  </span>
                </td>
                <td className="px-2.5 py-1.5">
                  {gone ? (
                    <Tag state="doing">{problemWord(so.problem!)}</Tag>
                  ) : (
                    <span className="flex min-w-0 flex-col gap-1">
                      <CheckChips
                        spec={so.spec}
                        value={checks[so.id] ?? ""}
                        onChange={(v) => onCheck(so.id, v)}
                      />
                      {refs && onRef && checks[so.id] === "present" ? (
                        <Input
                          aria-label={`Partner's reference for ${so.spec}`}
                          placeholder="Their reference"
                          value={refs[so.id] ?? ""}
                          onChange={(e) => onRef(so.id, e.target.value)}
                          className={cx("w-full max-w-44", NUM)}
                        />
                      ) : null}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ─── The hand-over dialog ────────────────────────────────────────────────────────────────────────── */

type HandStep = Exclude<CustodyStep, "packed">;
const TITLE: Record<HandStep, string> = {
  courier: "Hand to the courier",
  hub: "Signed in at the hub",
  received: "Received by the partner",
};
const AUDIT: Record<HandStep, string> = {
  courier: "Handed a manifest to the courier",
  hub: "Recorded a hub sign-in",
  received: "Recorded receipt by the partner",
};
const PLACE: Record<HandStep, string> = {
  courier: "at hand-over",
  hub: "at the hub",
  received: "at the partner",
};
const num = (v: string) => (/^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : null);
const norm = (v: string) => v.replace(/[\s-]/g, "").toUpperCase();
const partnerOf = (s: LabState, id: string) => s.partners.find((p) => p.id === id);
const itemsOf = (s: LabState, m: Manifest) =>
  m.items.map((i) => s.sendouts.find((y) => y.id === i)).filter((y): y is SendOut => !!y);

/** What a problem at this step raises, in words, for one specimen. */
function followUp(step: HandStep, so: SendOut, k: ItemCheck, mf: string) {
  if (step === "courier")
    return k === "missing"
      ? `${so.spec} comes off ${mf} and goes back to To refer; find it`
      : `${so.spec} comes off ${mf} and goes back to To refer; repack it or ask for a new sample`;
  if (k === "missing") return `${so.spec} will be marked missing in transit; trace it`;
  return step === "hub"
    ? `${so.spec} will be marked damaged, found at the hub; recollect or cancel`
    : `${so.spec} will be marked refused by the partner (leaked or broken); recollect or cancel`;
}

export function CustodyStepDialog({
  id,
  step,
  onClose,
}: {
  id: string;
  step: HandStep;
  onClose: () => void;
}) {
  const { s, mut, say, me } = useLab();
  const m = s.manifests.find((x) => x.id === id)!;
  const partner = partnerOf(s, m.partner);
  const all = itemsOf(s, m);
  const route = partner?.mon?.route ?? all[0]?.route;
  const courierParts = (m.courier ?? "").split(", ").slice(0, -1);
  const [name, setName] = useState(step === "courier" ? courierParts.slice(1).join(", ") : "");
  const [role, setRole] = useState(step === "courier" ? (courierParts[0] ?? "") : "");
  const carrier = courierParts[0] ?? "";
  const [org, setOrg] = useState(
    step === "hub" || (step === "courier" && carrier === "Hub rider")
      ? HUB
      : step === "received" || carrier === "Partner's courier"
        ? (partner?.name ?? "")
        : carrier === "Hospital driver"
          ? "This hospital"
          : "",
  );
  const [how, setHow] = useState<SignHow | "">("");
  const [box, setBox] = useState("");
  const [seal, setSeal] = useState<SealState | "">("");
  const [sealNote, setSealNote] = useState("");
  const [checks, setChecks] = useState<Record<string, ItemCheck | "">>({});
  const [refs, setRefs] = useState<Record<string, string>>({});
  const [batch, setBatch] = useState("");
  const [cool, setCool] = useState<CoolBox | "">("");
  const [now, setNow] = useState("");
  const [lo, setLo] = useState("");
  const [hi, setHi] = useState("");
  const [since, setSince] = useState("");
  const [noLogger, setNoLogger] = useState(false);
  const [extra, setExtra] = useState<"no" | "yes" | "">("");
  const [extraNote, setExtraNote] = useState("");
  const [struck, setStruck] = useState(false);

  const live = all.filter((x) => !x.problem);
  const reading = num(now);
  const a = num(lo);
  const b = num(hi);
  const sinceH = num(since);
  const trip =
    step === "received" && !noLogger && a !== null && b !== null && a <= b
      ? { min: a, max: b }
      : null;
  const rows: Row[] = all.map((so) => {
    const out = outSince(so);
    const hours = sinceH ?? out?.hours ?? 0;
    const c: SoFar = !out
      ? { kind: "none" }
      : trip
        ? transitCheck({ ...so, transit: { hours, ...trip, how: "" } })
        : soFarCheck(so, hours, step === "received" ? null : reading);
    return { so, c, gone: !!so.problem };
  });
  const present = live.filter((x) => checks[x.id] === "present");
  const missingItems = live.filter((x) => checks[x.id] === "missing");
  const damaged = live.filter((x) => checks[x.id] === "damaged");
  const unchecked = live.filter((x) => !checks[x.id]);
  const coldPresent = present.filter((x) => coldChain(x.test) === "yes");
  const needCool = coldPresent.length > 0;
  const coolOk = cool === "cold";
  const boxBad = box.trim() !== "" && norm(box) !== norm(m.id);
  const breaches = rows.filter(
    (r) =>
      !r.gone &&
      checks[r.so.id] === "present" &&
      (breached(r.c) ||
        (r.c.kind === "if_cool" &&
          coldChain(r.so.test) === "yes" &&
          needCool &&
          !!cool &&
          !coolOk)),
  );
  const problems = [...missingItems, ...damaged];
  const follow = [
    ...problems.map((so) => followUp(step, so, checks[so.id] as ItemCheck, m.id)),
    ...breaches.map(
      (r) =>
        `${r.so.spec}: ${lc(soFarWord(r.c))}${!breached(r.c) ? `, and the cool box was ${COOL_WORD[cool as CoolBox].toLowerCase()}` : ""}; ${step === "received" ? "ask the partner before they run it" : "tell the partner before they run it"}`,
    ),
  ];
  const signer = `${name.trim()}${role.trim() ? `, ${role.trim()}` : ""}${org.trim() ? `, ${org.trim()}` : ""}`;
  const missing =
    box.trim().length < 2
      ? "Read the number off the box label"
      : boxBad
        ? `The box label does not match ${m.id}: check the box before anyone signs`
        : !seal
          ? "Say whether the seal is intact"
          : seal === "broken" && sealNote.trim().length < 4
            ? "Describe the seal"
            : unchecked.length
              ? `Check each specimen: ${live.length - unchecked.length} of ${live.length} checked`
              : step === "received" && present.some((x) => (refs[x.id] ?? "").trim().length < 2)
                ? "Write the partner's reference for each specimen received"
                : needCool && !cool
                  ? "Say how the cool box is"
                  : step !== "received" && now.trim() && reading === null
                    ? "Type the logger reading as a number of °C"
                    : step === "received" && !noLogger && (a === null || b === null)
                      ? "Type the logger's lowest and highest, or say none came back"
                      : step === "received" && !noLogger && a! > b!
                        ? "The lowest is above the highest"
                        : since.trim() && sinceH === null
                          ? "Type the hours since collection as a number"
                          : step !== "courier" && !extra
                            ? "Say whether anything extra was in the box"
                            : extra === "yes" && extraNote.trim().length < 3
                              ? "Describe what was extra"
                              : name.trim().length < 3
                                ? "Name the person who signs"
                                : role.trim().length < 2
                                  ? "Give their role"
                                  : org.trim().length < 2
                                    ? "Give their organisation"
                                    : !how
                                      ? "Say how they signed"
                                      : step === "courier" && problems.length && !struck
                                        ? "Strike the specimens off the printed manifest first"
                                        : step === "courier" && !present.length
                                          ? "Nothing left to send: keep the box"
                                          : undefined;

  const counts = `${present.length} of ${live.length} present`;
  const nextStep =
    step === "courier"
      ? route === "hub"
        ? `Next: signed in at ${HUB}`
        : "Next: received at the partner"
      : step === "hub"
        ? "Next: received at the partner"
        : "Next: the result comes back";
  const loggerLine =
    step === "received"
      ? trip
        ? `Logger over the trip: ${trip.min} to ${trip.max} °C, saved as each specimen's transit reading`
        : noLogger
          ? "No logger reading came back: the transit check cannot run"
          : null
      : reading !== null
        ? `Logger now: ${reading} °C, added to the transit reading of each specimen with a rule`
        : null;

  const submit = () => {
    const out = { present: 0, missing: 0, damaged: 0 };
    mut((d) => {
      const x = d.manifests.find((y) => y.id === id)!;
      const base = {
        step,
        at: stamp(),
        by: me,
        signed: name.trim(),
        role: role.trim(),
        org: org.trim(),
        how: how as SignHow,
        box: box.trim(),
        seal: seal as SealState,
        cool: needCool ? (cool as CoolBox) : undefined,
        logger: step === "received" ? undefined : (reading ?? undefined),
        extra: extra === "yes" ? extraNote.trim() : undefined,
        note: seal === "broken" ? `Seal: ${sealNote.trim()}` : undefined,
      };
      for (const so of itemsOf(d, x)) {
        if (so.problem) continue;
        const k = checks[so.id] as ItemCheck;
        out[k] += 1;
        if (k === "present") {
          (so.custody ??= []).push({
            ...base,
            check: k,
            ref: step === "received" ? refs[so.id]!.trim() : undefined,
            note:
              [base.note, step === "received" ? `Partner reference ${refs[so.id]!.trim()}` : ""]
                .filter(Boolean)
                .join(" · ") || undefined,
          });
          const hours = sinceH ?? outSince(so)?.hours ?? 0;
          if (trip)
            so.transit = {
              hours: Math.round(hours),
              ...trip,
              how: "Box logger, read at the partner",
            };
          else if (reading !== null && step !== "received" && STABILITY[so.test]) {
            const t = so.transit;
            so.transit = {
              hours: Math.round(Math.max(hours, t?.hours ?? 0)),
              min: Math.min(reading, t?.min ?? reading),
              max: Math.max(reading, t?.max ?? reading),
              how: `Logger read ${PLACE[step]}`,
            };
          }
          if (step === "courier") {
            so.stage = "out";
            so.sent = NOW.day;
          }
          const row = breaches.find((r) => r.so.id === so.id);
          so.events.push({
            at: stamp(),
            what: `${
              step === "courier"
                ? `Signed for by ${signer} on ${m.id}`
                : step === "hub"
                  ? `Signed in at the hub by ${signer}`
                  : `Received by the partner, ref ${refs[so.id]!.trim()}`
            }${row ? `; ${lc(soFarWord(row.c))}` : ""}`,
            by: me,
          });
          continue;
        }
        if (step === "courier") {
          x.items = x.items.filter((i) => i !== so.id);
          so.manifest = undefined;
          so.stage = "to_refer";
          so.events.push({
            at: stamp(),
            what:
              k === "missing"
                ? `Not in the box at hand-over; taken off ${m.id}, back to To refer`
                : `Damaged or leaking at hand-over; taken off ${m.id}, back to To refer`,
            by: me,
          });
          continue;
        }
        if (k === "damaged") (so.custody ??= []).push({ ...base, check: k });
        so.problem =
          k === "missing"
            ? {
                kind: "lost",
                at: stamp(),
                by: me,
                reason: `Not in the box ${step === "hub" ? "signed in at the hub" : "received by the partner"}`,
                steps: [],
                found: step,
              }
            : {
                kind: "rejected",
                at: stamp(),
                by: me,
                reason: `Leaked or broken, found ${PLACE[step]}`,
                steps: [],
                found: step,
                told: step === "received" ? signer : undefined,
              };
        so.events.push({
          at: stamp(),
          what:
            k === "missing"
              ? `Reported missing in transit (${PLACE[step]})`
              : `Damaged or leaking ${PLACE[step]}`,
          by: me,
        });
      }
      if (step === "courier") x.state = "handed_over";
      if (step === "hub") x.hub = { at: stamp(), signed: signer };
      if (step === "received") {
        x.state = "received";
        x.received = { at: stamp(), signed: signer, ref: batch.trim() || "not given" };
      }
      log(
        d,
        me,
        "Send-outs",
        AUDIT[step],
        [
          m.id,
          `signed by ${signer} (${SIGN_HOW_WORD[how as SignHow].toLowerCase()})`,
          `box ${box.trim()}, ${SEAL_WORD[seal as SealState].toLowerCase()}${seal === "broken" ? `: ${sealNote.trim()}` : ""}`,
          `${out.present} of ${live.length} present`,
          missingItems.length ? `missing ${missingItems.map((y) => y.spec).join(", ")}` : "",
          damaged.length ? `damaged ${damaged.map((y) => y.spec).join(", ")}` : "",
          needCool ? `cool box ${COOL_WORD[cool as CoolBox].toLowerCase()}` : "",
          loggerLine ? loggerLine.split(",")[0]! : "",
          breaches.length ? `transit limit: ${breaches.map((r) => r.so.spec).join(", ")}` : "",
          extra === "yes" ? `extra in the box: ${extraNote.trim()}` : "",
          step === "received" && batch.trim() ? `batch ${batch.trim()}` : "",
        ]
          .filter(Boolean)
          .join(" · "),
      );
    });
    say(
      problems.length || breaches.length
        ? `${m.id} recorded. ${[
            missingItems.length ? `${missingItems.length} missing` : "",
            damaged.length ? `${damaged.length} damaged` : "",
            breaches.length ? `${breaches.length} past the transit limit` : "",
          ]
            .filter(Boolean)
            .join(", ")}: see Missing or refused.`
        : `${m.id} ${step === "courier" ? "signed for" : step === "hub" ? "signed in at the hub" : "received"} by ${name.trim()}; all ${live.length} present.`,
    );
    onClose();
  };

  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`${TITLE[step]} · ${m.id}`}
      description={`${partner?.name ?? m.partner} · ${all.length} specimen${all.length === 1 ? "" : "s"}`}
      submit={
        step === "courier"
          ? "Signed for"
          : step === "hub"
            ? "Record the hub sign-in"
            : "Record the receipt"
      }
      missing={missing}
      onSubmit={submit}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`${m.id} · ${TITLE[step].toLowerCase()}`}
              lines={[
                name.trim() ? `Signed by ${signer}` : "Signed by …",
                how ? SIGN_HOW_WORD[how] : null,
                box.trim() ? `Box label ${box.trim()}${boxBad ? ", does not match" : ""}` : null,
                seal
                  ? `${SEAL_WORD[seal]}${seal === "broken" && sealNote.trim() ? `: ${sealNote.trim()}` : ""}`
                  : null,
                `${counts}${missingItems.length ? `, ${missingItems.length} missing` : ""}${damaged.length ? `, ${damaged.length} damaged` : ""}${unchecked.length ? `, ${unchecked.length} not checked` : ""}`,
                step === "received" && present.length
                  ? `References: ${present.map((x) => `${x.spec} → ${(refs[x.id] ?? "").trim() || "…"}`).join(", ")}`
                  : null,
                step === "received" && batch.trim() ? `Batch ${batch.trim()}` : null,
                needCool && cool ? `Cool box: ${COOL_WORD[cool].toLowerCase()}` : null,
                loggerLine,
                extra === "yes" ? `Extra in the box: ${extraNote.trim() || "…"}` : null,
                ...follow,
                step === "courier"
                  ? `${m.id} now with the courier; ${present.length} specimen${present.length === 1 ? "" : "s"} Out`
                  : step === "hub"
                    ? `${m.id}: hub sign-in on the manifest`
                    : `${m.id} received by the partner`,
                nextStep,
                `Audit: ${AUDIT[step].toLowerCase()}`,
                byLine(me),
              ]}
            />
          </>
        }
      >
        <CustodyChain items={all} steps={stepsFor(route)} current={step} prints={m.prints} />
        <div className="grid gap-3 @md:grid-cols-2">
          <TextField
            label="Number on the box label"
            value={box}
            onChange={setBox}
            hint={
              boxBad
                ? `Does not match: the printed manifest is ${m.id}`
                : `The printed manifest is ${m.id}`
            }
          />
          <ChipPick<SealState>
            label="Seal"
            value={seal}
            onChange={setSeal}
            options={opts(SEAL_WORD)}
          />
        </div>
        {seal === "broken" ? (
          <TextField
            label="What the seal looked like"
            value={sealNote}
            onChange={setSealNote}
            rows={2}
          />
        ) : null}
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-cap text-tk-ink-2 font-medium">
              Specimens against the manifest
            </span>
            <span className={cx("text-cap text-tk-ink-2", NUM)}>{counts}</span>
            {missingItems.length ? (
              <StatusTag tone="caution">{missingItems.length} missing</StatusTag>
            ) : null}
            {damaged.length ? <StatusTag tone="caution">{damaged.length} damaged</StatusTag> : null}
            {unchecked.length ? (
              <span className="ml-auto">
                <Button
                  size="s"
                  tone="ghost"
                  onClick={() =>
                    setChecks((c) => {
                      const n = { ...c };
                      for (const x of unchecked) n[x.id] = "present";
                      return n;
                    })
                  }
                >
                  Mark the rest present
                </Button>
              </span>
            ) : null}
          </span>
          <ItemTable
            rows={rows}
            checks={checks}
            onCheck={(k, v) => setChecks((c) => ({ ...c, [k]: v }))}
            refs={step === "received" ? refs : undefined}
            onRef={step === "received" ? (k, v) => setRefs((r) => ({ ...r, [k]: v })) : undefined}
            cool={needCool && cool ? coolOk : undefined}
          />
        </div>
        {follow.length ? (
          <Inset>
            <span className="font-medium">What will happen</span>
            {follow.map((f) => (
              <span key={f} className="text-cap text-tk-ink-2">
                {f}
              </span>
            ))}
          </Inset>
        ) : null}
        {step === "courier" && problems.length ? (
          <Checkbox
            label={`Struck ${problems.map((x) => x.spec).join(", ")} off the printed manifest`}
            note="The courier initials the change"
            checked={struck}
            onChange={(e) => setStruck(e.target.checked)}
          />
        ) : null}
        {needCool ? (
          <ChipPick<CoolBox>
            label={`Cool box ${PLACE[step]}`}
            value={cool}
            onChange={setCool}
            options={opts(COOL_WORD)}
            note={`For ${coldPresent.map((x) => x.spec).join(", ")}: a 2–8 °C hold is set for ${coldPresent.length === 1 ? "this test" : "these tests"}`}
          />
        ) : null}
        {step === "received" ? (
          <>
            {!noLogger ? (
              <div className="grid grid-cols-2 items-end gap-3">
                {(
                  [
                    ["Logger lowest °C", lo, setLo],
                    ["Logger highest °C", hi, setHi],
                  ] as const
                ).map(([label, v, set]) => (
                  <label key={label} className="flex min-w-0 flex-col gap-1">
                    <span className="text-cap text-tk-ink-2 font-medium">{label}</span>
                    <Input
                      inputMode="decimal"
                      value={v}
                      onChange={(e) => set(e.target.value)}
                      className={cx("w-full", NUM)}
                    />
                  </label>
                ))}
              </div>
            ) : null}
            <Checkbox
              label="No logger reading came back"
              note="The transit check cannot run; the partner is asked for one"
              checked={noLogger}
              onChange={(e) => setNoLogger(e.target.checked)}
            />
            <TextField
              label="Hours since collection, if the request form gives it"
              optional
              value={since}
              onChange={setSince}
              hint="Otherwise the desk counts from packing"
            />
          </>
        ) : (
          <TextField
            label={`Logger or thermometer ${PLACE[step]}, °C`}
            optional
            value={now}
            onChange={setNow}
            hint="Checked against each specimen's transit rule"
          />
        )}
        {step !== "courier" ? (
          <>
            <ChipPick<"no" | "yes">
              label="Anything in the box not on the manifest"
              value={extra}
              onChange={setExtra}
              options={[
                { value: "no", label: "Nothing extra" },
                { value: "yes", label: "Something extra" },
              ]}
            />
            {extra === "yes" ? (
              <TextField
                label="What was extra"
                value={extraNote}
                onChange={setExtraNote}
                rows={2}
                placeholder="Specimen number, test, label as written"
              />
            ) : null}
          </>
        ) : null}
        <div className="grid gap-3 @md:grid-cols-3">
          <TextField label="Signed by" value={name} onChange={setName} />
          <TextField label="Their role" value={role} onChange={setRole} />
          <TextField label="Organisation" value={org} onChange={setOrg} />
        </div>
        <ChipPick<SignHow>
          label="How they signed"
          value={how}
          onChange={setHow}
          options={SIGN_HOW_AT[step].map((v) => ({ value: v, label: SIGN_HOW_WORD[v] }))}
        />
        {step === "received" ? (
          <TextField
            label="Partner's batch or delivery note number"
            optional
            value={batch}
            onChange={setBatch}
          />
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}
