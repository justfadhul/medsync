/**
 * Set-up (real workspace: /pharmacy/setup), after the design canvas "The other Set-up tabs": Going live (readiness,
 * the four phases and the checklist with owners and dates), Places (places that hold stock, fridges, suppliers),
 * Medicines and supplies (the catalogue set-up, unchanged), Rules (every rule group, who owns it, its signatures,
 * changes waiting and the history), People and roster (on duty now, the week roster, swaps, leave, licences,
 * prescribers) and Messages (the SMS provider, what gets sent, the outbox and opt-outs).
 *
 * A rule is shown by its name, what it applies to, who owns it and whether it is signed. What a rule says (a list,
 * a limit, a range) is signed by its owner, the Clinical Safety Officer for anything clinical, and is never shown
 * in this preview. Fridge readings are said as in or out of the signed range on the label, never against a number.
 */
import type { PharmState, PlaceId } from "./pharmacy-data";
import type {
  Dept,
  FridgeRec,
  GoItem,
  Leave,
  OutState,
  PlaceKind,
  PlaceRec,
  Proposal,
  RuleEvent,
  RuleGroup,
  RuleHow,
  RuleRec,
  SetupState,
  SetupTab,
  ShiftId,
  Slot,
  Supplier,
  Swap,
} from "./pharmacy-setup-seed";
import type { ReactNode } from "react";
import { Fragment, useState } from "react";
import {
  BanIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FileTextIcon,
  LockIcon,
  MessageSquareWarningIcon,
  PlusIcon,
} from "lucide-react";

import {
  Avatar,
  Button,
  Checkbox,
  ChipGroup,
  cx,
  FOCUS,
  IconButton,
  Input,
  Label,
  Menu,
  NUM,
  ProgressBar,
  RadioGroup,
  RollNumber,
  SearchBox,
  Segments,
  Select,
  Stepper,
  SwapText,
  Switch,
  Tag,
  Textarea,
} from "@/components/tether-kit";
import {
  FormDialog,
  Inset,
  Line,
  Lines,
  Panel,
  Person,
  PickField,
  Quiet,
  TextField,
  Views,
} from "./desk-frame";
import { MEDS, NOW, PLACES } from "./pharmacy-data";
import { IN_CHARGE_ONLY, usePharm } from "./pharmacy-desk";
import { Flag } from "./pharmacy-flags";
import { INFO, ugx } from "./pharmacy-med-info";
import { SetupMedicines } from "./pharmacy-medicines";
import {
  DEVICES,
  GO_GROUPS,
  GO_OWNERS,
  HOURS,
  PLACE_KINDS,
  ROSTER_PLACES,
  SETUP_SEED,
  SHIFTS,
  SLOT_TIMES,
  slotKey,
  TODAY,
  WEEK0,
} from "./pharmacy-setup-seed";
import { have, mosState, placeLines, valueAt } from "./pharmacy-store-logic";

/* ─── Dates, numbers and the shared store ───────────────────────────────────────────────────────────── */

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dOf = (iso: string) =>
  new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)));
const fmtD = (iso: string) => {
  const d = dOf(iso);
  return `${DOW[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
};
const between = (a: string, b: string) => Math.round((dOf(b).getTime() - dOf(a).getTime()) / 864e5);
const addDays = (iso: string, n: number) =>
  new Date(dOf(iso).getTime() + n * 864e5).toISOString().slice(0, 10);
const dateOf = (wk: number, d: number) => addDays(WEEK0, wk * 7 + d);
/** Today in the roster: week 0, Friday. */
const TODAY_D = between(WEEK0, TODAY);
const STAMP = `11 Dec, ${NOW.time}`;
const n0 = (n: number) => n.toLocaleString("en-GB");
const plural = (n: number, one: string, many = `${one}s`) => `${n0(n)} ${n === 1 ? one : many}`;
const isPlace = (id: string): id is PlaceId => PLACES.some((p) => p.id === id);
const pname = (X: SetupState, id: string) =>
  X.places.find((p) => p.id === id)?.name ?? PLACES.find((p) => p.id === id)?.name ?? id;

/** The pharmacy desk plus Set-up's own records, with one way to change them. */
function useSetup() {
  const p = usePharm();
  const X = p.s.setup ?? SETUP_SEED;
  const up = (fn: (x: SetupState, d: PharmState) => void) =>
    p.mut((d) => {
      d.setup ??= structuredClone(SETUP_SEED);
      fn(d.setup, d);
    });
  const lock = p.inCharge ? undefined : IN_CHARGE_ONLY;
  return { ...p, X, up, lock };
}

/* ─── Small shared parts ────────────────────────────────────────────────────────────────────────────── */

const TH = "text-cap text-tk-ink-3 px-4 py-2 font-medium whitespace-nowrap";

function Tbl({
  label,
  head,
  right = [],
  rows,
  empty,
}: {
  label: string;
  head: string[];
  right?: number[];
  rows: { key: string; cells: ReactNode[] }[];
  empty?: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <caption className="sr-only">{label}</caption>
        <thead className="border-tk-line border-b">
          <tr>
            {head.map((h, i) => (
              <th
                key={h || i}
                scope="col"
                className={cx(TH, right.includes(i) ? "text-right" : "text-left")}
              >
                {h || <span className="sr-only">Action</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-tk-line border-b last:border-b-0">
              {r.cells.map((c, i) => (
                <td
                  key={i}
                  className={cx(
                    "text-ui text-tk-ink-2 px-4 py-2 align-top",
                    right.includes(i) && cx("text-right whitespace-nowrap", NUM),
                  )}
                >
                  {c}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && empty ? (
            <tr>
              <td colSpan={head.length} className="text-ui text-tk-ink-3 px-3 py-6 text-center">
                {empty}
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

/** Quiet filter chips with counts, as on the main store. */
function Chips<V extends string>({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value: V;
  onChange: (v: V) => void;
  items: { value: V; label: string; n?: number }[];
}) {
  return (
    <span role="group" aria-label={label} className="flex flex-wrap gap-1">
      {items.map((it) => (
        <button
          key={it.value}
          type="button"
          aria-pressed={value === it.value}
          onClick={() => onChange(it.value)}
          className={cx(
            "text-ui rounded-ctl inline-flex min-h-7 items-center gap-1.5 px-2.5 whitespace-nowrap",
            value === it.value
              ? "bg-tk-sunk text-tk-ink font-medium"
              : "text-tk-ink-2 hover:bg-tk-hover",
            FOCUS,
          )}
        >
          {it.label}
          {it.n !== undefined ? (
            <span className={cx("text-cap text-tk-ink-3", NUM)}>{it.n}</span>
          ) : null}
        </button>
      ))}
    </span>
  );
}

function Find({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <SearchBox
      label={label}
      placeholder={label}
      value={value}
      onChange={onChange}
      className="w-full max-w-60"
    />
  );
}

interface TileDef {
  id: string;
  label: string;
  value: string;
  note: string;
  flag?: { tone: "critical" | "caution" | "ok"; word: string } | null;
}
/** A flat strip of figures; each can filter what is under it. */
function Tiles({
  label,
  tiles,
  on,
  onPick,
}: {
  label: string;
  tiles: TileDef[];
  on?: string;
  onPick?: (id: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="divide-tk-line grid grid-cols-2 gap-y-2 @3xl:auto-cols-fr @3xl:grid-flow-col @3xl:grid-cols-none @3xl:divide-x"
    >
      {tiles.map((t) => {
        const inner = (
          <>
            <span className="text-cap text-tk-ink-3">{t.label}</span>
            <span className="flex flex-wrap items-center gap-2">
              <RollNumber value={t.value} className="text-head text-tk-ink font-semibold" />
              {t.flag ? <Flag tone={t.flag.tone}>{t.flag.word}</Flag> : null}
            </span>
            <span className="text-cap text-tk-ink-3">{t.note}</span>
          </>
        );
        return onPick && t.id ? (
          <button
            key={t.label}
            type="button"
            aria-pressed={on === t.id}
            onClick={() => onPick(on === t.id ? "" : t.id)}
            className={cx(
              "rounded-ctl flex min-w-0 flex-col gap-1 px-3 py-1.5 text-left",
              on === t.id ? "bg-tk-sunk" : "hover:bg-tk-hover",
              FOCUS,
            )}
          >
            {inner}
          </button>
        ) : (
          <div key={t.label} className="flex min-w-0 flex-col gap-1 px-3 py-1.5">
            {inner}
          </div>
        );
      })}
    </div>
  );
}

/** A thin neutral bar for money and progress that carries no judgement. */
function Bar({ part, label }: { part: number; label: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="bg-tk-line relative block h-1 w-full max-w-48 overflow-hidden rounded-full"
    >
      <span
        className="bg-tk-accent absolute inset-y-0 left-0 rounded-full"
        style={{ width: `${Math.round(Math.min(1, Math.max(0, part)) * 100)}%` }}
      />
    </span>
  );
}

const ruleState = (g: RuleGroup) =>
  g.sig.a && g.sig.b ? "signed" : g.sig.a || g.sig.b ? "one" : "none";
const RULE_STATE_TAG = {
  signed: (
    <Tag state="done">
      <SwapText>Signed</SwapText>
    </Tag>
  ),
  one: (
    <Tag state="doing">
      <SwapText>One signature</SwapText>
    </Tag>
  ),
  none: (
    <Tag state="todo">
      <SwapText>Not signed</SwapText>
    </Tag>
  ),
};

/** The rule groups that govern a tab, as chips; each opens its rules by name. */
function RuleChips({ ids, openRules }: { ids: string[]; openRules: (gid: string) => void }) {
  const { X } = useSetup();
  const [open, setOpen] = useState<string | null>(null);
  const g = X.groups.find((x) => x.id === open);
  return (
    <div
      role="group"
      aria-label="Rules that apply here"
      className="flex flex-wrap items-center gap-1.5"
    >
      <span className="text-cap text-tk-ink-3 pr-1">Rules</span>
      {ids.map((id) => {
        const grp = X.groups.find((x) => x.id === id);
        if (!grp) return null;
        const waiting = X.proposals.filter((p) => p.gid === id).length;
        const st = ruleState(grp);
        return (
          <button
            key={id}
            type="button"
            aria-haspopup="dialog"
            onClick={() => setOpen(id)}
            className={cx(
              "border-tk-line text-ui text-tk-ink rounded-ctl hover:bg-tk-hover inline-flex min-h-7 items-center gap-1.5 border px-2",
              FOCUS,
            )}
          >
            {grp.title}
            <span className={cx("text-cap text-tk-ink-3", NUM)}>{grp.rules.length}</span>
            {st !== "signed" ? <span className="text-cap text-tk-ink-2">· not signed</span> : null}
            {waiting ? <span className="text-cap text-tk-ink-2">· {waiting} to sign</span> : null}
          </button>
        );
      })}
      <FormDialog
        open={!!g}
        onClose={() => setOpen(null)}
        title={g?.title ?? ""}
        description={
          g
            ? `Owner: ${g.owner}. Signed by the in-charge and the ${g.second.replace("Medical superintendent", "medical superintendent")}.`
            : undefined
        }
        extra={
          <Button
            onClick={() => {
              const id = open!;
              setOpen(null);
              openRules(id);
            }}
          >
            Open in Rules
          </Button>
        }
      >
        {g ? (
          <>
            <span className="flex flex-wrap items-center gap-2">
              {RULE_STATE_TAG[ruleState(g)]}
              <span className="text-cap text-tk-ink-3">Shows on {g.pages.join(", ")}</span>
            </span>
            <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
              {g.rules.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-3 py-1.5"
                >
                  <span className="text-ui text-tk-ink font-medium">{r.name}</span>
                  <span className="text-cap text-tk-ink-3">{r.applies}</span>
                </li>
              ))}
            </ul>
            <p className="text-cap text-tk-ink-3 m-0 max-w-[65ch]">
              What each rule says is signed by its owner and is not shown in this preview. A change
              is proposed on Rules and applies once both have signed.
            </p>
          </>
        ) : null}
      </FormDialog>
    </div>
  );
}

/* ─── Set-up ────────────────────────────────────────────────────────────────────────────────────────── */

export function SetupPage() {
  const { s, X, inCharge, view, setView } = useSetup();
  const { mut } = usePharm();
  const v = view("setup", "live") as SetupTab;
  const [ruleSel, setRuleSel] = useState("cd");
  const toTab = (t: SetupTab) => setView("setup", t);
  const openRules = (gid: string) => {
    setRuleSel(gid);
    toTab("rules");
  };
  const goLeft = X.go.items.filter((it) => goStatus(s, X, it) !== "done").length;
  const rulesWaiting =
    X.proposals.length +
    X.groups.filter((g) => ruleState(g) !== "signed").length +
    s.rules.filter((r) => r.state !== "signed").length;
  const peopleWaiting =
    X.swaps.filter((r) => r.status === "colleague" || r.status === "incharge").length +
    X.leaves.filter((l) => l.status === "pending").length;
  return (
    <>
      {inCharge ? null : (
        <div className="border-tk-line bg-tk-sunk rounded-ctl flex flex-wrap items-center gap-x-3 gap-y-2 border px-3 py-2">
          <LockIcon aria-hidden className="text-tk-ink-3 size-4 shrink-0" />
          <span className="text-ui text-tk-ink-2 min-w-0 flex-1">
            <b className="text-tk-ink font-medium">Read only.</b> You can ask for a swap or leave
            and propose a rule change.
          </span>
          <Button
            size="s"
            onClick={() =>
              mut((d) => {
                d.role = "incharge";
                d.station = "store";
              })
            }
          >
            Sign in as the in-charge
          </Button>
        </div>
      )}
      <Views
        label="Set-up views"
        value={v}
        onChange={(x) => setView("setup", x)}
        tabs={[
          { value: "live", label: "Going live", count: goLeft || undefined },
          { value: "places", label: "Places" },
          { value: "items", label: "Medicines and supplies" },
          { value: "rules", label: "Rules", count: rulesWaiting || undefined },
          { value: "people", label: "People and roster", count: peopleWaiting || undefined },
          { value: "messages", label: "Messages" },
        ]}
      />
      {v === "live" ? <GoingLive toTab={toTab} /> : null}
      {v === "places" ? <PlacesTab toTab={toTab} openRules={openRules} /> : null}
      {v === "items" ? <SetupMedicines /> : null}
      {v === "rules" ? <RulesTab sel={ruleSel} setSel={setRuleSel} toTab={toTab} /> : null}
      {v === "people" ? <PeopleTab toTab={toTab} openRules={openRules} /> : null}
      {v === "messages" ? <MessagesTab openRules={openRules} /> : null}
    </>
  );
}

/* ─── Going live ────────────────────────────────────────────────────────────────────────────────────── */

/** An item MedSync checks itself counts from the records where it can, else from its own tally. */
function progOf(s: PharmState, X: SetupState, it: GoItem): [number, number, string] | null {
  if (it.kind !== "auto") return null;
  if (it.id === "rules") {
    const lists = s.rules.every((r) => r.state === "signed") ? 1 : 0;
    return [
      X.groups.filter((g) => ruleState(g) === "signed").length + lists,
      X.groups.length + 1,
      "groups signed",
    ];
  }
  if (it.id === "roster")
    return [[0, 1].filter((w) => X.published[w]).length, 2, "weeks published"];
  if (it.id === "lic") {
    const lic = X.people.filter((p) => p.lic);
    return [lic.filter((p) => p.lic!.exp >= TODAY).length, lic.length, "people"];
  }
  if (it.id === "sensor")
    return [X.fridges.filter((f) => f.sensor).length, X.fridges.length, "fridges"];
  if (it.id === "places") {
    const open = X.places.filter((p) => !p.closed);
    return [
      open.filter((p) => p.device && (p.slots.length || p.kind === "Quarantine")).length,
      open.length,
      "places",
    ];
  }
  return it.prog ?? null;
}
function goStatus(s: PharmState, X: SetupState, it: GoItem): "done" | "doing" | "todo" {
  const p = progOf(s, X, it);
  if (p) return p[0] >= p[1] ? "done" : p[0] > 0 ? "doing" : "todo";
  return it.status;
}

const PHASES: { id: SetupState["go"]["phase"]; title: string; body: string }[] = [
  {
    id: "setup",
    title: "Set up",
    body: "Work through the checklist. Nothing here affects patients.",
  },
  {
    id: "practice",
    title: "Practice day",
    body: "Everyone signs in in practice mode and dispenses sample prescriptions. Practice data is wiped.",
  },
  {
    id: "live",
    title: "Parallel run · 2 weeks",
    body: "MedSync is the record. Paper registers continue beside it, and differences are checked daily.",
  },
  {
    id: "retired",
    title: "Paper retired",
    body: "The in-charge and the medical superintendent stop the paper registers.",
  },
];
const TAB_WORD: Record<SetupTab, string> = {
  live: "Going live",
  places: "Places",
  items: "Medicines and supplies",
  rules: "Rules",
  people: "People and roster",
  messages: "Messages",
};

/* ─── Recording a decision ──────────────────────────────────────────────────────────────────────────── */

/** What each answer changes on the desk, in words staff will recognise. Workflow only, no clinical advice. */
const EFFECT: Record<string, Record<string, string>> = {
  q1: {
    "Pharmacist only":
      "Hand-over needs a pharmacist signed in. With none on duty, Dispense opens read-only and medicines are owed.",
    "Pharmacist or pharmacy technician":
      "Technicians can check and hand over. Controlled drugs follow their own rule in Rules.",
    "Pharmacist, technician, or a named nurse at night":
      "The nurses named below can hand over from 17:00 to 08:00. Their hand-overs show on Today for a pharmacist to review in the morning.",
  },
  q24: {
    "Electronic and paper side by side":
      "Registers are kept in MedSync and on paper. Balance checks compare both.",
    "Electronic only, paper retired after the parallel run":
      "Paper registers stop when the parallel run ends; MedSync is the only register.",
  },
  hmis: {
    "Columns match the paper forms": "Reports leave draft and can be submitted.",
    "Columns need changes (say which)": "Reports stay drafts. Say which columns below.",
  },
};
const CADRES = [
  "Pharmacist",
  "Pharmacy technician",
  "Nurse",
  "Midwife",
  "Doctor",
  "Clinical officer",
] as const;
const SOURCES = [
  { value: "Minutes", label: "Meeting minutes" },
  { value: "Memo", label: "Memo or letter" },
  { value: "Policy", label: "Hospital policy" },
] as const;
const REVIEW = [
  { value: "6", label: "In 6 months" },
  { value: "12", label: "In a year" },
  { value: "0", label: "No review" },
] as const;

function AnswerDialog({ it, onClose }: { it: GoItem; onClose: () => void }) {
  const { s, X, up, me, say, lock } = useSetup();
  const G = X.go;
  const changing = it.status === "done" && !!it.answer;
  const prev = it.answer ?? "";
  const pickWit = it.id === "wit";
  const firstChoice = it.choices?.find((c) => prev.startsWith(c)) ?? null;
  const [choice, setChoice] = useState<string | null>(firstChoice);
  const [cadres, setCadres] = useState<string[]>(
    pickWit && prev ? CADRES.filter((c) => prev.includes(c)) : [],
  );
  const [names, setNames] = useState<string[]>(it.rec?.names ?? []);
  const [text, setText] = useState("");
  const [by, setBy] = useState(it.by ?? me);
  const [source, setSource] = useState<string>(it.rec?.source ?? "Minutes");
  const [ref, setRef] = useState(it.rec?.ref ?? "");
  const [from, setFrom] = useState<"golive" | "now">("golive");
  const [review, setReview] = useState<string>("12");
  const [why, setWhy] = useState("");
  const [filed, setFiled] = useState(false);
  const nightNurse = it.id === "q1" && choice?.includes("nurse");
  const needWhich = it.id === "hmis" && choice?.includes("changes");
  const nurses = X.people.filter((p) => /nurse|midwife/i.test(p.cadre));
  const deciders = [
    ...new Set([
      ...X.people.filter((p) => p.dept === "pharmacy").map((p) => p.name),
      "Medical superintendent",
      "Medicines and therapeutics committee",
    ]),
  ];
  const effect = pickWit
    ? cadres.length
      ? `Only ${cadres.join(", ").toLowerCase()} appear in the witness picker on wards and in the pharmacy.`
      : ""
    : choice
      ? (EFFECT[it.id]?.[choice] ?? "")
      : "";
  const dueIn = between(TODAY, it.due);
  const state = goStatus(s, X, it);
  const missing = pickWit
    ? !cadres.length
      ? "Pick at least one cadre"
      : undefined
    : it.choices
      ? !choice
        ? "Pick an answer"
        : undefined
      : !text.trim()
        ? "Type the answer"
        : undefined;
  const block =
    missing ??
    (nightNurse && !names.length
      ? "Name the nurses"
      : needWhich && !text.trim()
        ? "Say which columns"
        : !by
          ? "Say who decided"
          : changing && !why.trim()
            ? "Say why it changed"
            : !filed
              ? "Confirm the signed decision is filed"
              : lock);
  const answerOf = () => {
    const base = pickWit ? cadres.join(", ") : (choice ?? text.trim());
    const extra = [
      nightNurse && names.length ? `Named: ${names.join(", ")}` : "",
      choice || pickWit ? text.trim() : "",
    ].filter(Boolean);
    return [base, ...extra].join(". ");
  };
  const reviewWord = (() => {
    if (review === "0") return "";
    const [y, m] = TODAY.split("-").map(Number) as [number, number];
    const t = new Date(Date.UTC(y, m - 1 + Number(review), 1));
    return `review ${t.toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}`;
  })();
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={it.name}
      description={
        changing ? "Change the recorded answer. The old one stays on the record." : undefined
      }
      submit={changing ? "Save the new answer" : "Save answer"}
      missing={block}
      onSubmit={() => {
        const answer = answerOf();
        up((x) => {
          const y = x.go.items.find((i) => i.id === it.id)!;
          if (changing)
            y.history = [
              { answer: prev, by: it.by ?? "", at: it.at ?? "", why: why.trim() },
              ...(y.history ?? []),
            ];
          y.status = "done";
          y.answer = answer;
          y.by = by;
          y.at = STAMP;
          y.rec = {
            source,
            ref: ref.trim(),
            from: from === "golive" ? `from go-live, ${fmtD(G.target)}` : `from ${fmtD(TODAY)}`,
            review: reviewWord,
            names: nightNurse ? names : undefined,
          };
          x.go.log.unshift({
            when: STAMP,
            what: `${by} ${changing ? "changed" : "recorded"} the answer to "${it.name}"`,
          });
        });
        say(changing ? "New answer recorded. The old one is kept." : "Answer recorded.");
        onClose();
      }}
    >
      <div className="grid items-start gap-5 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          {pickWit ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-cap text-tk-ink-2 font-medium">Cadres who may witness</span>
              <ChipGroup
                label="Cadres who may witness"
                value={cadres}
                onChange={setCadres}
                options={CADRES.map((c) => ({ value: c, label: c }))}
              />
            </div>
          ) : it.choices ? (
            <RadioGroup
              label="Answer"
              value={choice}
              onChange={setChoice}
              options={it.choices.map((c) => ({
                value: c,
                label: c,
                note: EFFECT[it.id]?.[c],
              }))}
            />
          ) : null}
          {nightNurse ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-cap text-tk-ink-2 font-medium">
                Named nurses{" "}
                <span className={cx("text-tk-ink-3 font-normal", NUM)}>{names.length} chosen</span>
              </span>
              <ChipGroup
                label="Named nurses"
                value={names}
                onChange={setNames}
                options={nurses.map((n) => ({ value: n.name, label: n.name }))}
              />
            </div>
          ) : null}
          <TextField
            label={needWhich ? "Which columns" : it.choices || pickWit ? "Details" : "The answer"}
            optional={!!(it.choices || pickWit) && !needWhich}
            rows={2}
            value={text}
            onChange={setText}
            placeholder={needWhich ? "e.g. Section 3, add a column for donated stock" : undefined}
          />
          <div className="grid gap-3 @md:grid-cols-2">
            <PickField
              label="Decided by"
              value={by}
              onChange={setBy}
              options={deciders.map((d) => ({ value: d, label: d }))}
            />
            <TextField
              label="Reference"
              optional
              value={ref}
              onChange={setRef}
              placeholder="e.g. MTC minute 4/12"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-cap text-tk-ink-2 font-medium">Written down in</span>
            <Segments
              label="Written down in"
              value={source}
              onChange={setSource}
              options={SOURCES}
            />
          </div>
          <div className="grid gap-3 @md:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <span className="text-cap text-tk-ink-2 font-medium">Applies</span>
              <Segments
                label="Applies"
                value={from}
                onChange={setFrom}
                options={[
                  { value: "golive", label: `At go-live` },
                  { value: "now", label: "From today" },
                ]}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-cap text-tk-ink-2 font-medium">Review</span>
              <Segments label="Review" value={review} onChange={setReview} options={REVIEW} />
            </div>
          </div>
          {changing ? (
            <TextField label="Why it changed" rows={2} value={why} onChange={setWhy} />
          ) : null}
          <Checkbox
            label="The signed decision is filed"
            note={`${SOURCES.find((x) => x.value === source)!.label}${ref.trim() ? `, ${ref.trim()}` : ""}`}
            checked={filed}
            onChange={(e) => setFiled(e.target.checked)}
          />
        </div>

        <aside className="flex min-w-0 flex-col gap-3" aria-label="About this decision">
          <Inset>
            <span className="flex flex-wrap items-center gap-2">
              <Tag state={state === "done" ? "done" : "todo"}>
                {state === "done" ? "Answered" : dueIn < 0 ? "Overdue" : "To answer"}
              </Tag>
              {it.blocks && state !== "done" ? <Label>Blocks go-live</Label> : null}
            </span>
            <span className={cx("text-cap text-tk-ink-2 pt-1", NUM)}>
              Owner: {it.owner} ·{" "}
              {dueIn < 0
                ? `was due ${fmtD(it.due)}, ${plural(-dueIn, "day")} late`
                : `due ${fmtD(it.due)}`}
            </span>
          </Inset>
          {changing ? null : (
            <div className="flex flex-col gap-1">
              <span className="text-cap text-tk-ink-3 font-medium">Until it is answered</span>
              <span className="text-ui text-tk-ink-2">{it.why}</span>
            </div>
          )}
          <div className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-3 font-medium">Will be recorded as</span>
            {missing ? (
              <span className="text-ui text-tk-ink-3">Pick an answer to see the record.</span>
            ) : (
              <>
                <span className="text-ui text-tk-ink">&ldquo;{answerOf()}&rdquo;</span>
                {effect && pickWit ? (
                  <span className="text-cap text-tk-ink-2">{effect}</span>
                ) : null}
                <span className={cx("text-cap text-tk-ink-3", NUM)}>
                  {[
                    `Decided by ${by}`,
                    `${SOURCES.find((x) => x.value === source)!.label}${ref.trim() ? ` ${ref.trim()}` : ""}`,
                    from === "golive" ? `from go-live, ${fmtD(G.target)}` : "from today",
                    reviewWord,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </>
            )}
          </div>
          {changing ? (
            <div className="flex flex-col gap-1">
              <span className="text-cap text-tk-ink-3 font-medium">Recorded now</span>
              <span className="text-ui text-tk-ink">&ldquo;{prev}&rdquo;</span>
              <span className="text-cap text-tk-ink-3">
                {it.by}
                {it.at ? ` · ${it.at}` : ""}
              </span>
            </div>
          ) : null}
          {it.history?.length ? (
            <div className="flex flex-col gap-1">
              <span className="text-cap text-tk-ink-3 font-medium">Earlier answers</span>
              <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
                {it.history.map((h, i) => (
                  <li key={i} className="flex flex-col gap-0.5 py-1.5">
                    <span className="text-ui text-tk-ink-2">&ldquo;{h.answer}&rdquo;</span>
                    <span className="text-cap text-tk-ink-3">
                      {h.by} · {h.at} · changed because: {h.why}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </aside>
      </div>
    </FormDialog>
  );
}

function Ring({ part, label }: { part: number; label: string }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex size-20 shrink-0 items-center justify-center">
      <svg aria-hidden viewBox="0 0 72 72" className="absolute inset-0 size-full -rotate-90">
        <circle cx="36" cy="36" r={r} fill="none" strokeWidth="7" className="stroke-tk-line" />
        <circle
          cx="36"
          cy="36"
          r={r}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${(c * Math.min(1, part)).toFixed(1)} ${c.toFixed(1)}`}
          className="stroke-tk-accent"
        />
      </svg>
      <span className="flex flex-col items-center">
        <span className={cx("text-head text-tk-ink font-semibold", NUM)}>{label}</span>
        <span className="text-micro text-tk-ink-3 tracking-wide uppercase">Ready</span>
      </span>
    </span>
  );
}

type GoFilter = "all" | "blocking" | "overdue" | "auto" | "done";

function GoingLive({ toTab }: { toTab: (t: SetupTab) => void }) {
  const { s, X, up, lock, me, say } = useSetup();
  const G = X.go;
  const [filter, setFilter] = useState<GoFilter>("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [ans, setAns] = useState<GoItem | null>(null);
  const [goOpen, setGoOpen] = useState(false);
  const live = G.phase === "live" || G.phase === "retired";
  const st = (it: GoItem) => goStatus(s, X, it);
  const late = (it: GoItem) => st(it) !== "done" && it.due < TODAY;
  const all = G.items;
  const doneN = all.filter((it) => st(it) === "done").length;
  const blockLeft = all.filter((it) => it.blocks && st(it) !== "done");
  const overdue = all.filter(late);
  const frac = (it: GoItem) => {
    const p = progOf(s, X, it);
    return p ? Math.min(1, p[0] / p[1]) : it.status === "done" ? 1 : 0;
  };
  const pct = live ? 100 : Math.round((all.reduce((a, it) => a + frac(it), 0) / all.length) * 100);
  const dleft = between(TODAY, G.target);
  const blockersLate = blockLeft.filter((it) => it.due > G.target);
  const log = (x: SetupState, what: string) => x.go.log.unshift({ when: STAMP, what });
  const practiceDone = G.phase !== "setup" || st(all.find((i) => i.id === "train")!) === "done";
  const canGo = !blockLeft.length && !live;
  const show = (it: GoItem) =>
    filter === "blocking"
      ? it.blocks && st(it) !== "done"
      : filter === "overdue"
        ? late(it)
        : filter === "auto"
          ? it.kind === "auto"
          : filter === "done"
            ? st(it) === "done"
            : true;
  const phaseIdx = PHASES.findIndex((p) => p.id === G.phase);

  const act = (it: GoItem) => {
    if (it.kind === "record") {
      setAns(it);
      return;
    }
    if (it.kind === "mark") {
      const done = it.status === "done";
      up((x) => {
        const y = x.go.items.find((i) => i.id === it.id)!;
        y.status = done ? "todo" : "done";
        y.by = done ? undefined : me;
        y.at = done ? undefined : STAMP;
        log(x, `${me} ${done ? "reopened" : "marked"} "${it.name}"${done ? "" : " done"}`);
      });
      say(done ? "Reopened." : "Marked done.");
      return;
    }
    const p = it.prog!;
    const next = Math.min(p[1], p[0] + Math.max(1, Math.ceil((p[1] - p[0]) / 2)));
    up((x) => {
      const y = x.go.items.find((i) => i.id === it.id)!;
      y.prog = [next, p[1], p[2]];
      if (next >= p[1]) log(x, `"${it.name}" now complete (checked automatically)`);
    });
    say(next >= p[1] ? `${it.name}: complete.` : `${it.name}: ${next} of ${p[1]} ${p[2]} now.`);
  };
  const derived = (it: GoItem) => ["rules", "roster", "lic", "sensor", "places"].includes(it.id);

  return (
    <>
      <Panel title="Readiness" pad aside={`Go-live on ${fmtD(G.target)}`}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <Ring part={pct / 100} label={`${pct}%`} />
          <div className="flex min-w-0 flex-1 basis-72 flex-col gap-1.5">
            <span className="flex flex-wrap items-center gap-2">
              <Tag state={live ? "live" : G.phase === "practice" ? "doing" : "todo"}>
                {G.phase === "retired"
                  ? "Live · paper retired"
                  : live
                    ? "Live · parallel run"
                    : G.phase === "practice"
                      ? "Practice day running"
                      : "Preparing"}
              </Tag>
            </span>
            <p className="text-head text-tk-ink m-0 font-semibold">
              {live
                ? `Live since ${G.liveAt}.`
                : blockLeft.length
                  ? `${plural(blockLeft.length, "thing blocks", "things block")} going live`
                  : "Ready to go live"}
            </p>
            <p className="text-ui text-tk-ink-2 m-0 max-w-[65ch]">
              {live
                ? "Paper registers continue for the 2-week parallel run. Differences between paper and MedSync are checked daily."
                : `${doneN} of ${all.length} done${overdue.length ? ` · ${overdue.length} overdue` : ""}${
                    blockersLate.length
                      ? ` · ${plural(blockersLate.length, "blocker is", "blockers are")} due after the go-live date`
                      : ""
                  }.`}
            </p>
            <span className="flex flex-wrap items-end gap-2 pt-1">
              <label className="text-cap text-tk-ink-2 flex flex-col gap-1 font-medium">
                Go-live date
                <Input
                  type="date"
                  value={G.target}
                  min={addDays(TODAY, 1)}
                  disabledReason={live ? "Already live" : lock}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val || val <= TODAY) return;
                    up((x) => {
                      x.go.target = val;
                      log(x, `${me} set the go-live date to ${fmtD(val)}`);
                    });
                  }}
                />
              </label>
              <Label>{live ? "Live" : dleft > 0 ? `in ${plural(dleft, "day")}` : "today"}</Label>
            </span>
          </div>
          <div className="flex max-w-80 min-w-0 flex-col items-start gap-1.5">
            <Button
              tone="primary"
              disabledReason={live ? "Already live" : !canGo ? "Opens when nothing blocks" : lock}
              onClick={() => setGoOpen(true)}
            >
              {live ? "Live" : "Go live"}
            </Button>
            <span className="text-cap text-tk-ink-3">
              {live
                ? "Switched on by the in-charge and the medical superintendent."
                : canGo
                  ? "Needs two signatures: the in-charge and the medical superintendent."
                  : "Opens when the blockers are done. Then the in-charge and the medical superintendent sign."}
            </span>
          </div>
        </div>
      </Panel>

      <Panel title="How the switch happens">
        <ol className="divide-tk-line m-0 grid list-none gap-0 p-0 @3xl:grid-cols-4 @3xl:divide-x">
          {PHASES.map((p, i) => {
            const done = i < phaseIdx || (p.id === "retired" && G.phase === "retired");
            const cur = i === phaseIdx && !done;
            const action =
              p.id === "practice" && !live ? (
                <Button
                  size="s"
                  disabledReason={lock}
                  onClick={() => {
                    const on = G.phase !== "practice";
                    up((x) => {
                      x.go.phase = on ? "practice" : "setup";
                      log(
                        x,
                        on
                          ? `${me} started a practice day`
                          : "Practice day ended; practice data wiped",
                      );
                      if (!on) {
                        const t = x.go.items.find((y) => y.id === "train")!;
                        t.prog = [t.prog![1], t.prog![1], t.prog![2]];
                      }
                    });
                    say(
                      on
                        ? "Practice mode is on for everyone. Sample patients only."
                        : "Practice day ended. Practice data was wiped.",
                    );
                  }}
                >
                  {G.phase === "practice" ? "End practice day" : "Start practice day"}
                </Button>
              ) : p.id === "retired" && G.phase === "live" ? (
                <Button
                  size="s"
                  disabledReason={lock}
                  onClick={() => {
                    up((x) => {
                      x.go.phase = "retired";
                      log(x, "Paper registers retired");
                    });
                    say("Paper registers retired. MedSync is the only record.");
                  }}
                >
                  Retire paper
                </Button>
              ) : null;
            return (
              <li
                key={p.id}
                aria-current={cur ? "step" : undefined}
                className={cx("flex flex-col gap-1.5 px-3 py-3", cur && "bg-tk-sunk")}
              >
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className={cx(
                      "text-cap inline-flex size-5 shrink-0 items-center justify-center rounded-full font-semibold",
                      done || cur
                        ? "bg-tk-ink text-tk-surface"
                        : "border-tk-line-strong text-tk-ink-2 border",
                      NUM,
                    )}
                  >
                    {done ? "✓" : i + 1}
                  </span>
                  <span className="text-ui text-tk-ink font-semibold">{p.title}</span>
                  <span className="ml-auto">
                    <Tag state={done ? "done" : cur ? "doing" : "todo"}>
                      {done ? "Done" : cur ? "Now" : "Next"}
                    </Tag>
                  </span>
                </span>
                <span className="text-cap text-tk-ink-2">{p.body}</span>
                {action ? <span className="pt-0.5">{action}</span> : null}
              </li>
            );
          })}
        </ol>
      </Panel>

      <Panel
        title="Checklist"
        count={`${doneN} of ${all.length}`}
        actions={
          <Chips
            label="Show"
            value={filter}
            onChange={setFilter}
            items={[
              { value: "all", label: "All", n: all.length },
              { value: "blocking", label: "Blocking", n: blockLeft.length },
              { value: "overdue", label: "Overdue", n: overdue.length },
              { value: "auto", label: "Checked automatically" },
              { value: "done", label: "Done", n: doneN },
            ]}
          />
        }
      >
        <div
          aria-hidden
          className="text-cap text-tk-ink-3 border-tk-line hidden grid-cols-[1.25rem_minmax(0,1fr)_9rem_8rem_15rem] gap-x-3 border-b px-3 py-1.5 font-medium @3xl:grid"
        >
          <span />
          <span>Item</span>
          <span>Owner</span>
          <span>Due</span>
          <span className="text-right">Status</span>
        </div>
        {GO_GROUPS.map((title, gi) => {
          const list = all.filter((it) => it.g === gi);
          const vis = list.filter(show);
          if (!vis.length) return null;
          const gd = list.filter((it) => st(it) === "done").length;
          return (
            <section
              key={title}
              aria-label={title}
              className="border-tk-line border-b last:border-b-0"
            >
              <div className="bg-tk-sunk flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5">
                <h3 className="text-cap text-tk-ink m-0 font-semibold">{title}</h3>
                <span className={cx("text-cap text-tk-ink-3", NUM)}>
                  {gd} of {list.length}
                </span>
                <span className="ml-auto">
                  <ProgressBar
                    done={gd}
                    total={list.length}
                    label={`${gd} of ${list.length} done`}
                  />
                </span>
              </div>
              <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                {vis.map((it) => {
                  const state = st(it);
                  const p = progOf(s, X, it);
                  const dueIn = between(TODAY, it.due);
                  const isLate = late(it);
                  const word =
                    state === "done"
                      ? "Done"
                      : state === "doing"
                        ? "In progress"
                        : isLate
                          ? "Overdue"
                          : "To do";
                  const label =
                    it.kind === "record"
                      ? state === "done"
                        ? "Change answer"
                        : "Record answer"
                      : it.kind === "mark"
                        ? state === "done"
                          ? "Undo"
                          : "Mark done"
                        : state !== "done" && !derived(it)
                          ? "Check again"
                          : null;
                  const primary = label === "Record answer" || label === "Mark done";
                  const dueWord =
                    state === "done"
                      ? "done"
                      : isLate
                        ? `${plural(-dueIn, "day")} late`
                        : `${dueIn === 0 ? "today" : `in ${plural(dueIn, "day")}`}${
                            it.blocks && it.due > G.target ? " · after go-live" : ""
                          }`;
                  return (
                    <li key={it.id} className="hover:bg-tk-hover flex flex-col gap-2 px-3 py-2">
                      <div className="grid grid-cols-[1.25rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1.5 @3xl:grid-cols-[1.25rem_minmax(0,1fr)_9rem_8rem_15rem]">
                        <span
                          aria-hidden
                          className={cx(
                            "text-micro mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full font-semibold",
                            state === "done"
                              ? "bg-tk-ink text-tk-surface"
                              : state === "doing"
                                ? "bg-tk-accent-tint text-tk-ink"
                                : "border-tk-line-strong border",
                            NUM,
                          )}
                        >
                          {state === "done"
                            ? "✓"
                            : state === "doing"
                              ? Math.round(frac(it) * 100)
                              : ""}
                        </span>
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="text-ui text-tk-ink font-medium">{it.name}</span>
                            {it.blocks && state !== "done" ? <Label>Blocks go-live</Label> : null}
                          </span>
                          <span className="text-cap text-tk-ink-2">{it.why}</span>
                          {p ? (
                            <span className="flex flex-wrap items-center gap-2 pt-0.5">
                              <ProgressBar
                                done={p[0]}
                                total={p[1]}
                                label={`${p[0]} of ${p[1]} ${p[2]}`}
                              />
                              <span className={cx("text-cap text-tk-ink-2", NUM)}>
                                {p[0]} of {p[1]} {p[2]}
                              </span>
                              <span className="text-cap text-tk-ink-3">
                                · counted automatically
                              </span>
                            </span>
                          ) : null}
                          {it.kind === "record" && it.answer ? (
                            <span className="text-ui text-tk-ink">&ldquo;{it.answer}&rdquo;</span>
                          ) : null}
                          {it.kind === "record" && it.rec ? (
                            <span className={cx("text-cap text-tk-ink-3", NUM)}>
                              {[
                                `${it.rec.source}${it.rec.ref ? ` ${it.rec.ref}` : ""}`,
                                it.rec.from,
                                it.rec.review,
                                it.history?.length
                                  ? plural(it.history.length, "earlier answer")
                                  : "",
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          ) : null}
                          {state === "done" && it.by ? (
                            <span className={cx("text-cap text-tk-ink-3", NUM)}>
                              Done by {it.by}
                              {it.at ? ` · ${it.at}` : ""}
                            </span>
                          ) : null}
                          <span className={cx("text-cap text-tk-ink-3 @3xl:hidden", NUM)}>
                            {it.owner} ·{" "}
                            {state === "done"
                              ? `was due ${fmtD(it.due)}`
                              : `due ${fmtD(it.due)} · ${dueWord}`}
                          </span>
                        </span>
                        <span className="text-cap text-tk-ink-2 hidden pt-0.5 @3xl:block">
                          {it.owner}
                        </span>
                        <span className={cx("hidden flex-col pt-0.5 @3xl:flex", NUM)}>
                          <span className="text-cap text-tk-ink-2">{fmtD(it.due)}</span>
                          <span className="text-cap text-tk-ink-3">{dueWord}</span>
                        </span>
                        <span className="col-start-2 flex flex-wrap items-center gap-1.5 @3xl:col-start-auto @3xl:justify-end">
                          <Tag
                            state={state === "done" ? "done" : state === "doing" ? "doing" : "todo"}
                          >
                            {word}
                          </Tag>
                          {label && primary && !live ? (
                            <Button
                              size="s"
                              tone="primary"
                              disabledReason={lock}
                              onClick={() => act(it)}
                            >
                              {label}
                            </Button>
                          ) : null}
                          <Menu
                            label={`More for: ${it.name}`}
                            items={[
                              ...(it.link
                                ? [{ id: "open", label: `Open ${TAB_WORD[it.link]}` }]
                                : []),
                              ...(label && !primary && !live
                                ? [{ id: "act", label, disabledReason: lock }]
                                : []),
                              {
                                id: "owner",
                                label: "Change owner and due date",
                                disabledReason: lock,
                              },
                            ]}
                            onSelect={(id) =>
                              id === "open"
                                ? toTab(it.link!)
                                : id === "act"
                                  ? act(it)
                                  : setEditing(editing === it.id ? null : it.id)
                            }
                          />
                        </span>
                      </div>
                      {editing === it.id ? (
                        <div className="bg-tk-sunk rounded-ctl flex flex-wrap items-end gap-3 px-3 py-2 sm:ml-8">
                          <label className="text-cap text-tk-ink-2 flex flex-col gap-1 font-medium">
                            Owner
                            <Select
                              value={it.owner}
                              onChange={(e) => {
                                const v = e.target.value;
                                up((x) => {
                                  x.go.items.find((y) => y.id === it.id)!.owner = v;
                                });
                              }}
                            >
                              {GO_OWNERS.map((o) => (
                                <option key={o}>{o}</option>
                              ))}
                            </Select>
                          </label>
                          <label className="text-cap text-tk-ink-2 flex flex-col gap-1 font-medium">
                            Due
                            <Input
                              type="date"
                              value={it.due}
                              onChange={(e) => {
                                const v = e.target.value;
                                if (v)
                                  up((x) => {
                                    x.go.items.find((y) => y.id === it.id)!.due = v;
                                  });
                              }}
                            />
                          </label>
                          <Button
                            size="s"
                            onClick={() => {
                              setEditing(null);
                              up((x) =>
                                log(
                                  x,
                                  `${me} set "${it.name}" to ${it.owner}, due ${fmtD(it.due)}`,
                                ),
                              );
                              say("Owner and due date saved.");
                            }}
                          >
                            Done
                          </Button>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        {!all.some(show) ? (
          <Quiet>
            {filter === "blocking"
              ? "Nothing blocks going live."
              : filter === "overdue"
                ? "Nothing is overdue."
                : "Nothing here."}
          </Quiet>
        ) : null}
      </Panel>

      <Panel title="Activity" count={G.log.length}>
        <Lines label="Activity">
          {G.log.slice(0, 8).map((l, i) => (
            <Line key={`${l.when}${i}`} title={l.what} meta={l.when} />
          ))}
        </Lines>
      </Panel>

      {ans ? <AnswerDialog key={ans.id} it={ans} onClose={() => setAns(null)} /> : null}

      <FormDialog
        open={goOpen}
        onClose={() => setGoOpen(false)}
        title={`Go live on ${fmtD(G.target)}`}
        description="From then, every dispense, count and handover is recorded in MedSync. Paper registers continue beside it for the 2-week parallel run."
      >
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {(
            [
              ["Nothing blocks", !blockLeft.length],
              ["Practice day done", practiceDone],
              [
                all.length - doneN
                  ? `${plural(all.length - doneN, "item")} left that do not block, to finish during the parallel run`
                  : "Every item done",
                all.length === doneN,
              ],
            ] as [string, boolean][]
          ).map(([t, ok]) => (
            <li key={t} className="text-ui text-tk-ink flex items-center gap-2">
              {ok ? <Tag state="done">Done</Tag> : <Tag state="todo">Not yet</Tag>}
              {t}
            </li>
          ))}
        </ul>
        <Inset>
          <span className="font-medium">Two signatures switch it on</span>
          <span className="flex flex-wrap gap-2 pt-1">
            {(
              [
                ["a", "In-charge"],
                ["b", "Medical superintendent"],
              ] as const
            ).map(([k, who]) => (
              <Button
                key={k}
                size="s"
                tone={G.sig[k] ? "secondary" : "primary"}
                disabledReason={G.sig[k] ? `${who} signed` : k === "a" ? lock : undefined}
                onClick={() => {
                  const both = k === "a" ? G.sig.b : G.sig.a;
                  up((x) => {
                    x.go.sig[k] = true;
                    if (both) {
                      x.go.phase = "live";
                      x.go.liveAt = `${fmtD(TODAY)}, ${NOW.time}`;
                      log(x, "Went live: signed by the in-charge and the medical superintendent");
                    } else log(x, `${who} signed to go live`);
                  });
                  if (both) {
                    setGoOpen(false);
                    say("MedSync is live. The parallel run has started.");
                  } else say("Signed. Waiting for the other signature.");
                }}
              >
                {G.sig[k]
                  ? `${who} signed`
                  : k === "a"
                    ? "Sign as the in-charge"
                    : "Demo: sign as the medical superintendent"}
              </Button>
            ))}
          </span>
        </Inset>
      </FormDialog>
    </>
  );
}

/* ─── Places ────────────────────────────────────────────────────────────────────────────────────────── */

interface StockHere {
  lines: number;
  low: number;
  out: number;
  value: number;
  short: { name: string; word: string; tone: "critical" | "caution" }[];
}
function stockHere(s: PharmState, id: string): StockHere {
  if (!isPlace(id)) return { lines: 0, low: 0, out: 0, value: 0, short: [] };
  const held = MEDS.filter((m) => have(s, m.id, id) > 0 || INFO[m.id]?.levels[id]);
  const short: StockHere["short"] = [];
  if (id === "store")
    for (const m of held) {
      const st = mosState(s, m.id);
      if (st === "out") short.push({ name: m.name, word: "Out", tone: "critical" });
      if (st === "short") short.push({ name: m.name, word: "Short", tone: "caution" });
    }
  else
    for (const l of placeLines(s).filter((x) => x.place === id)) {
      const name = MEDS.find((m) => m.id === l.med)!.name;
      if (l.band === "none") short.push({ name, word: "Out", tone: "critical" });
      if (l.band === "week") short.push({ name, word: "7 days or less", tone: "caution" });
    }
  short.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === "critical" ? -1 : 1));
  return {
    lines: held.length,
    low: short.filter((x) => x.tone === "caution").length,
    out: short.filter((x) => x.tone === "critical").length,
    value: valueAt(s, id),
    short,
  };
}
const onDutyAt = (X: SetupState, place: string, sh: ShiftId = "day") =>
  (X.roster[slotKey(0, TODAY_D, place, sh)] ?? [])
    .map((id) => X.people.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => !!p);
const deviceLine = (p: PlaceRec) =>
  p.closed || p.seen >= 600
    ? "Not in use"
    : p.seen < 15
      ? `Online · seen ${p.seen <= 1 ? "just now" : `${p.seen} min ago`}`
      : `Offline · last seen ${p.seen >= 60 ? `${Math.floor(p.seen / 60)} h ${p.seen % 60} min` : `${p.seen} min`} ago · entries sync when back`;

type PlaceTile = "" | "fridge" | "missed" | "out";

function PlacesTab({
  toTab,
  openRules,
}: {
  toTab: (t: SetupTab) => void;
  openRules: (g: string) => void;
}) {
  const { s, X, up, lock, say, go, me } = useSetup();
  const [kind, setKind] = useState("All");
  const [q, setQ] = useState("");
  const [tile, setTile] = useState<PlaceTile>("");
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState<PlaceRec | null>(null);
  const [err, setErr] = useState("");
  const [add, setAdd] = useState<PlaceRec | null>(null);
  const [fridge, setFridge] = useState<FridgeRec | null>(null);
  const [reading, setReading] = useState<{
    id: string;
    value: string;
    inRange: string | null;
  } | null>(null);
  const [sup, setSup] = useState<{ i: number; v: Supplier } | null>(null);

  const openPlaces = X.places.filter((p) => !p.closed);
  const closedN = X.places.length - openPlaces.length;
  const today = (pid: string) => X.handovers.filter((h) => h.place === pid && h.day === "11 Dec");
  const missed = openPlaces.filter((p) => today(p.id).some((h) => h.state === "missed"));
  const excursionOf = (f: FridgeRec) => s.fridges.find((x) => x.id === f.id)?.excursion;
  const fridgeOk = (f: FridgeRec) => {
    const exc = excursionOf(f);
    if (exc && !exc.acted) return false;
    const last = f.typed[f.typed.length - 1];
    return last ? last.inRange : true;
  };
  const noFridge = openPlaces.filter(
    (p) => p.cold.length && !X.fridges.some((f) => f.place === p.id),
  );
  const stock = Object.fromEntries(X.places.map((p) => [p.id, stockHere(s, p.id)]));
  const placesOut = openPlaces.filter((p) => stock[p.id]!.out > 0);
  const kinds = [
    "All",
    ...PLACE_KINDS.filter((k) => openPlaces.some((p) => p.kind === k)),
    ...(closedN ? ["Closed"] : []),
  ];
  const rows = X.places
    .filter((p) =>
      kind === "All" ? !p.closed : kind === "Closed" ? p.closed : !p.closed && p.kind === kind,
    )
    .filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()))
    .filter((p) =>
      tile === "fridge"
        ? X.fridges.some((f) => f.place === p.id) || noFridge.includes(p)
        : tile === "missed"
          ? missed.includes(p)
          : tile === "out"
            ? placesOut.includes(p)
            : true,
    );
  const fromOpts = (self: string) => [
    ...openPlaces
      .filter((p) => p.id !== self && (p.kind === "Store" || p.kind === "Dispensing point"))
      .map((p) => ({ value: p.id, label: p.name })),
    { value: "NMS, JMS", label: "NMS, JMS (suppliers)" },
    { value: "UNEPI", label: "UNEPI (vaccines)" },
  ];
  const fromName = (f: string) => (X.places.some((p) => p.id === f) ? pname(X, f) : f);
  const toggle = (p: PlaceRec) => {
    if (open === p.id) {
      setOpen(null);
      return;
    }
    setOpen(p.id);
    setDraft(structuredClone(p));
    setErr("");
  };
  const stores = openPlaces.filter((p) => p.kind === "Store");

  return (
    <>
      <Panel
        title="Places that hold stock"
        count={openPlaces.length}
        actions={
          <Button
            size="s"
            icon={<PlusIcon className="size-3.5" aria-hidden />}
            disabledReason={lock}
            onClick={() =>
              setAdd({
                id: `np${X.places.length + 1}`,
                name: "",
                kind: "Ward",
                hours: HOURS[0]!,
                from: "store",
                device: "Ward tablet",
                seen: 99999,
                slots: [],
                free: false,
                pay: false,
                closed: false,
                cold: [],
              })
            }
          >
            Add a place
          </Button>
        }
      >
        <div className="flex flex-col gap-3 py-3">
          <div className="px-3">
            <RuleChips ids={["ho", "cold", "price", "ord"]} openRules={openRules} />
          </div>
          <Tiles
            label="Places at a glance"
            on={tile}
            onPick={(id) => setTile(id as PlaceTile)}
            tiles={[
              {
                id: "",
                label: "Places",
                value: String(openPlaces.length),
                note: `${openPlaces.filter((p) => p.kind === "Ward").length} wards · ${openPlaces.filter((p) => p.kind !== "Ward").length} other`,
              },
              {
                id: "fridge",
                label: "Fridges in range",
                value: `${X.fridges.filter(fridgeOk).length} of ${X.fridges.length}`,
                note: noFridge.length
                  ? `${plural(noFridge.length, "place")} with cold-chain items and no fridge`
                  : "All cold-chain items covered",
                flag: X.fridges.every(fridgeOk) ? null : { tone: "critical", word: "Excursion" },
              },
              {
                id: "missed",
                label: "Handovers missed today",
                value: String(missed.length),
                note: missed.length ? missed.map((p) => p.name).join(", ") : "None",
              },
              {
                id: "out",
                label: "Places with lines out",
                value: String(placesOut.length),
                note: `${placesOut.reduce((a, p) => a + stock[p.id]!.out, 0)} lines out in all`,
                flag: placesOut.length ? { tone: "critical", word: "Stock-out" } : null,
              },
            ]}
          />
          <div
            aria-label="Where stock comes from"
            className="flex flex-wrap items-center gap-1.5 px-3"
          >
            <span className="text-cap text-tk-ink-3 pr-1">Stock flow</span>
            <Label>NMS · JMS</Label>
            <span aria-hidden className="text-tk-ink-3">
              →
            </span>
            {stores.map((p) => (
              <Label key={p.id} hue="plum">
                {p.name}
              </Label>
            ))}
            <span aria-hidden className="text-tk-ink-3">
              →
            </span>
            {openPlaces
              .filter((p) => p.kind !== "Store" && p.from !== "UNEPI")
              .map((p) => (
                <span
                  key={p.id}
                  className="border-tk-line text-cap text-tk-ink rounded-mark border px-1.5 py-0.5"
                >
                  {p.name}
                </span>
              ))}
            <span aria-hidden className="bg-tk-line mx-1 h-4 w-px" />
            <Label>UNEPI</Label>
            <span aria-hidden className="text-tk-ink-3">
              →
            </span>
            {openPlaces
              .filter((p) => p.from === "UNEPI")
              .map((p) => (
                <span
                  key={p.id}
                  className="border-tk-line text-cap text-tk-ink rounded-mark border px-1.5 py-0.5"
                >
                  {p.name}
                </span>
              ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 px-3">
            <Chips
              label="Kind"
              value={kind}
              onChange={(k) => {
                setKind(k);
                setOpen(null);
              }}
              items={kinds.map((k) => ({
                value: k,
                label: k,
                n:
                  k === "All"
                    ? openPlaces.length
                    : k === "Closed"
                      ? closedN
                      : openPlaces.filter((p) => p.kind === k).length,
              }))}
            />
            <span className="ml-auto w-full max-w-60">
              <Find label="Search places" value={q} onChange={setQ} />
            </span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <caption className="sr-only">Places</caption>
            <thead className="border-tk-line border-y">
              <tr>
                {["Place", "Supplied from", "Stock", "Fridge", "Handover today", "On duty now"].map(
                  (h) => (
                    <th key={h} scope="col" className={cx(TH, "text-left")}>
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const st = stock[p.id]!;
                const isOpen = open === p.id;
                const fr = X.fridges.filter((f) => f.place === p.id);
                const ho = today(p.id);
                const duty = onDutyAt(X, p.id);
                return (
                  <Fragment key={p.id}>
                    <tr className={cx("border-tk-line border-b", isOpen && "bg-tk-sunk")}>
                      <td className="px-4 py-2 align-top">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-label={`${isOpen ? "Close" : "Open"} ${p.name}`}
                          onClick={() => toggle(p)}
                          className={cx(
                            "rounded-mark flex min-w-0 items-start gap-1.5 text-left",
                            FOCUS,
                          )}
                        >
                          <span aria-hidden className="text-tk-ink-3 text-cap w-3 pt-0.5">
                            {isOpen ? "▾" : "▸"}
                          </span>
                          <span className="flex flex-col">
                            <span className="text-ui text-tk-ink font-medium">
                              {p.name} {p.closed ? <Tag state="todo">Closed</Tag> : null}
                            </span>
                            <span className="text-cap text-tk-ink-3">
                              {p.kind} · {p.hours}
                            </span>
                          </span>
                        </button>
                      </td>
                      <td className="text-ui text-tk-ink-2 px-4 py-2 align-top whitespace-nowrap">
                        {fromName(p.from)}
                      </td>
                      <td className="px-4 py-2 align-top">
                        <span className="flex flex-col items-start gap-1">
                          <span className={cx("text-ui text-tk-ink", NUM)}>
                            {st.lines ? plural(st.lines, "line") : "No lines"}
                          </span>
                          <span className="flex flex-wrap gap-1">
                            {st.out ? <Flag tone="critical">{st.out} out</Flag> : null}
                            {st.low ? <Flag tone="caution">{st.low} low</Flag> : null}
                          </span>
                        </span>
                      </td>
                      <td className="text-ui px-4 py-2 align-top">
                        {fr.length ? (
                          fr.map((f) => (
                            <span key={f.id} className="flex flex-col">
                              <span className="text-tk-ink">{f.name}</span>
                              <span className="text-cap text-tk-ink-3">
                                {f.sensor ? `Sensor · ${f.last}` : `Typed · ${f.last}`}
                              </span>
                            </span>
                          ))
                        ) : (
                          <span className="text-cap text-tk-ink-3">
                            {p.cold.length ? "Needs a fridge" : "None needed"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2 align-top">
                        <span className="flex flex-wrap gap-1">
                          {p.slots.length ? (
                            p.slots.map((t) => {
                              const h = ho.find((x) => x.slot === t);
                              return h ? (
                                <Tag key={t} state={h.state === "done" ? "done" : "todo"}>
                                  {t} {h.state === "done" ? "done" : "missed"}
                                </Tag>
                              ) : (
                                <span key={t} className={cx("text-cap text-tk-ink-3", NUM)}>
                                  {t} {t > NOW.time ? "due" : "not recorded"}
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-cap text-tk-ink-3">No handover</span>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-2 align-top">
                        {duty.length ? (
                          <span
                            className="flex items-center -space-x-1"
                            title={duty.map((x) => x.name).join(", ")}
                          >
                            {duty.map((x) => (
                              <Avatar key={x.id} name={x.name} size="m" />
                            ))}
                            <span className="sr-only">{duty.map((x) => x.name).join(", ")}</span>
                          </span>
                        ) : (
                          <span className="text-cap text-tk-ink-3">Nobody now</span>
                        )}
                      </td>
                    </tr>
                    {isOpen && draft ? (
                      <tr className="border-tk-line bg-tk-sunk border-b">
                        <td colSpan={6} className="px-3 pt-1 pb-3">
                          <PlaceEditor
                            draft={draft}
                            setDraft={setDraft}
                            st={st}
                            fromOpts={fromOpts(p.id)}
                            onRecord={(id) => setReading({ id, value: "", inRange: null })}
                            toTab={toTab}
                          />
                          <div className="border-tk-line mt-3 flex flex-wrap items-center gap-2 border-t pt-3">
                            <Button
                              size="s"
                              disabledReason={lock}
                              onClick={() => {
                                if (!p.closed && st.lines) {
                                  setErr(
                                    `Move or count out its stock first: ${plural(st.lines, "line")} here.`,
                                  );
                                  return;
                                }
                                up((x) => {
                                  const y = x.places.find((z) => z.id === p.id)!;
                                  y.closed = !p.closed;
                                  y.closedNote = p.closed
                                    ? undefined
                                    : `Closed ${fmtD(TODAY)} by ${me}`;
                                });
                                say(
                                  p.closed
                                    ? `${p.name} reopened.`
                                    : `${p.name} closed. Its history is kept.`,
                                );
                                setOpen(null);
                              }}
                            >
                              {p.closed ? "Reopen this place" : "Close this place"}
                            </Button>
                            {err ? (
                              <span role="alert" className="text-cap text-tk-ink font-medium">
                                {err}
                              </span>
                            ) : p.closedNote ? (
                              <span className="text-cap text-tk-ink-3">{p.closedNote}</span>
                            ) : null}
                            <span className="ml-auto flex gap-2">
                              <Button size="s" tone="ghost" onClick={() => setOpen(null)}>
                                Cancel
                              </Button>
                              <Button
                                size="s"
                                tone="primary"
                                disabledReason={
                                  lock ??
                                  (draft.name.trim().length < 3 ? "Name the place" : undefined)
                                }
                                onClick={() => {
                                  up((x) => {
                                    const i = x.places.findIndex((z) => z.id === p.id);
                                    x.places[i] = { ...draft, name: draft.name.trim() };
                                  });
                                  say(`${draft.name.trim()} saved.`);
                                  setOpen(null);
                                }}
                              >
                                Save changes
                              </Button>
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
              {!rows.length ? (
                <tr>
                  <td colSpan={6} className="text-ui text-tk-ink-3 px-3 py-6 text-center">
                    No places match.{" "}
                    <Button
                      size="s"
                      tone="link"
                      onClick={() => {
                        setKind("All");
                        setQ("");
                        setTile("");
                      }}
                    >
                      Show all
                    </Button>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid items-start gap-4 @5xl:grid-cols-2">
        <Panel
          title="Cold chain"
          count={X.fridges.length}
          aside="Sensors every 15 minutes; no sensor, typed at 08:00 and 17:00"
          actions={
            <Button
              size="s"
              disabledReason={lock}
              onClick={() =>
                setFridge({
                  id: `f${X.fridges.length + 10}`,
                  name: "",
                  place: "",
                  sensor: "",
                  last: "–",
                  typed: [],
                })
              }
            >
              Add a fridge
            </Button>
          }
        >
          <Lines label="Fridges">
            {X.fridges.map((f) => {
              const exc = excursionOf(f);
              const last = f.typed[f.typed.length - 1];
              const ok = fridgeOk(f);
              return (
                <Line
                  key={f.id}
                  title={f.name}
                  note={`${f.place ? pname(X, f.place) : "Not placed"} · ${
                    f.sensor
                      ? `Sensor ${f.sensor}, last reported ${f.last}`
                      : `No sensor · ${last ? `typed ${last.at} by ${last.by}` : "no reading yet"}`
                  }${exc ? ` · excursion ${exc.at}${exc.acted ? `, acted on: ${exc.acted}` : ", not yet acted on"}` : ""}`}
                  tags={
                    <>
                      <Flag tone={ok ? "ok" : "critical"}>
                        {ok ? "In range" : exc && !exc.acted ? "Excursion open" : "Out of range"}
                      </Flag>
                      {!f.sensor ? (
                        <>
                          {["08:00", "17:00"].map((t) => {
                            const got = f.typed.some((r) => r.at === t);
                            return (
                              <Tag key={t} state={got ? "done" : "todo"}>
                                {t} {got ? "recorded" : t > NOW.time ? "due" : "missed"}
                              </Tag>
                            );
                          })}
                        </>
                      ) : null}
                    </>
                  }
                  action={
                    <>
                      {exc && !exc.acted ? (
                        <Button size="s" onClick={() => go("immunisation", "cold")}>
                          Act on it
                        </Button>
                      ) : null}
                      {!f.sensor ? (
                        <Button
                          size="s"
                          onClick={() => setReading({ id: f.id, value: "", inRange: null })}
                        >
                          Record a reading
                        </Button>
                      ) : null}
                      <Button
                        size="s"
                        tone="ghost"
                        disabledReason={lock}
                        aria-label={`Edit ${f.name}`}
                        onClick={() => setFridge(structuredClone(f))}
                      >
                        Edit
                      </Button>
                    </>
                  }
                />
              );
            })}
          </Lines>
          {noFridge.length ? (
            <Quiet>
              Cold-chain items are kept at {noFridge.map((p) => p.name).join(", ")}, and no fridge
              is placed there. Add one, or move the items.
            </Quiet>
          ) : null}
        </Panel>

        <Panel
          title="Suppliers"
          count={X.suppliers.length}
          actions={
            <Button
              size="s"
              disabledReason={lock}
              onClick={() =>
                setSup({
                  i: -1,
                  v: {
                    name: "",
                    what: "",
                    cycle: 0,
                    next: "",
                    lead: 7,
                    budget: 0,
                    used: 0,
                    period: "",
                    contact: "",
                  },
                })
              }
            >
              Add a supplier
            </Button>
          }
        >
          <Lines label="Suppliers">
            {X.suppliers.map((x, i) => {
              const dueIn = x.next ? between(TODAY, x.next) - x.lead : null;
              const pct = x.budget ? Math.round((x.used / x.budget) * 100) : 0;
              return (
                <Line
                  key={x.name}
                  title={x.name}
                  note={
                    <span className="flex flex-col gap-1">
                      <span>{x.what}</span>
                      <span className={NUM}>
                        {x.cycle ? `Every ${plural(x.cycle, "month")}` : "As needed"}
                        {x.next ? ` · next cycle ${fmtD(x.next)}` : ""} · lead time{" "}
                        {plural(x.lead, "day")}
                      </span>
                      {x.budget ? (
                        <span className="flex flex-wrap items-center gap-2">
                          <Bar part={x.used / x.budget} label={`${pct}% of the budget used`} />
                          <span className={NUM}>
                            {ugx(x.used)} of {ugx(x.budget)} {x.period} · {pct}%
                          </span>
                        </span>
                      ) : null}
                      <span>Contact: {x.contact}</span>
                    </span>
                  }
                  tags={
                    dueIn != null ? (
                      <Tag state={dueIn <= 7 ? "doing" : "todo"}>
                        {dueIn <= 0 ? "Order due now" : `Order due in ${plural(dueIn, "day")}`}
                      </Tag>
                    ) : undefined
                  }
                  action={
                    <Button
                      size="s"
                      tone="ghost"
                      disabledReason={lock}
                      aria-label={`Edit ${x.name}`}
                      onClick={() => setSup({ i, v: { ...x } })}
                    >
                      Edit
                    </Button>
                  }
                />
              );
            })}
          </Lines>
        </Panel>
      </div>

      <FormDialog
        open={!!add}
        onClose={() => setAdd(null)}
        title="Add a place"
        description="A new place starts with no stock and its device not yet seen."
        submit="Add the place"
        missing={add && add.name.trim().length < 3 ? "Name the place" : undefined}
        onSubmit={() => {
          const a = add!;
          const slots =
            a.kind === "Quarantine" ? [] : a.hours === "24 hours" ? ["08:00", "17:00"] : ["08:00"];
          up((x) => {
            x.places.push({ ...a, name: a.name.trim(), slots });
          });
          say(`${a.name.trim()} added. Set its fridge and people next.`);
          setAdd(null);
        }}
      >
        {add ? (
          <>
            <TextField
              label="Name"
              value={add.name}
              onChange={(v) => setAdd({ ...add, name: v })}
              placeholder="e.g. Ward 5 Surgical"
            />
            <div className="grid gap-3 @md:grid-cols-2">
              <PickField
                label="Kind"
                value={add.kind}
                onChange={(v) => setAdd({ ...add, kind: v as PlaceKind })}
                options={PLACE_KINDS.map((k) => ({ value: k, label: k }))}
              />
              <PickField
                label="Open"
                value={add.hours}
                onChange={(v) => setAdd({ ...add, hours: v })}
                options={HOURS.map((h) => ({ value: h, label: h }))}
              />
              <PickField
                label="Supplied from"
                value={add.from}
                onChange={(v) => setAdd({ ...add, from: v })}
                options={fromOpts("")}
              />
              <PickField
                label="Worked from"
                value={add.device}
                onChange={(v) => setAdd({ ...add, device: v })}
                options={DEVICES.map((h) => ({ value: h, label: h }))}
              />
            </div>
            <p className="text-cap text-tk-ink-3 m-0">
              Handover times are set from the opening hours: 24 hours gives 08:00 and 17:00,
              otherwise 08:00. Change them after adding. Add a fridge in Cold chain if cold-chain
              items will be kept here.
            </p>
          </>
        ) : null}
      </FormDialog>

      <FormDialog
        open={!!fridge}
        onClose={() => setFridge(null)}
        title={
          fridge && X.fridges.some((f) => f.id === fridge.id)
            ? `Edit · ${fridge.name}`
            : "Add a fridge"
        }
        description="Give it the name people see on the fridge label, then choose where it is kept."
        submit="Save the fridge"
        missing={fridge && fridge.name.trim().length < 3 ? "Name the fridge" : undefined}
        onSubmit={() => {
          const f = fridge!;
          up((x) => {
            const i = x.fridges.findIndex((y) => y.id === f.id);
            if (i >= 0) x.fridges[i] = { ...f, name: f.name.trim() };
            else x.fridges.push({ ...f, name: f.name.trim() });
          });
          say(`${f.name.trim()} saved.`);
          setFridge(null);
        }}
      >
        {fridge ? (
          <>
            <TextField
              label="Name"
              value={fridge.name}
              onChange={(v) => setFridge({ ...fridge, name: v })}
              placeholder="e.g. Ward 6 fridge"
            />
            <PickField
              label="Kept at"
              value={fridge.place}
              placeholder="Not placed"
              onChange={(v) => setFridge({ ...fridge, place: v })}
              options={openPlaces.map((p) => ({ value: p.id, label: p.name }))}
            />
            <TextField
              label="Sensor"
              optional
              hint="Leave blank if readings will be typed at 08:00 and 17:00."
              value={fridge.sensor}
              onChange={(v) => setFridge({ ...fridge, sensor: v.toUpperCase() })}
              placeholder="e.g. SN-44C2"
            />
          </>
        ) : null}
      </FormDialog>

      <FormDialog
        open={!!reading}
        onClose={() => setReading(null)}
        title={`Record a reading · ${X.fridges.find((f) => f.id === reading?.id)?.name ?? ""}`}
        description="Read the thermometer, then say whether it is inside the range on the fridge label."
        submit="Save the reading"
        missing={
          !reading?.value.trim()
            ? "Type the reading"
            : !reading.inRange
              ? "Say if it is in range"
              : undefined
        }
        onSubmit={() => {
          const r = reading!;
          const slot = NOW.time < "12:00" ? "08:00" : "17:00";
          up((x) => {
            const f = x.fridges.find((y) => y.id === r.id)!;
            f.typed = f.typed.filter((t) => t.at !== slot);
            f.typed.push({
              at: slot,
              by: me,
              reading: r.value.trim(),
              inRange: r.inRange === "in",
            });
            f.last = NOW.time;
          });
          say(
            r.inRange === "in"
              ? "Reading saved."
              : "Reading saved. An excursion is open: say what was done on the fridge page.",
          );
          setReading(null);
        }}
      >
        {reading ? (
          <>
            <Input
              aria-label="Reading in °C"
              inputMode="decimal"
              unit="°C"
              value={reading.value}
              onChange={(e) => setReading({ ...reading, value: e.target.value })}
            />
            <RadioGroup
              label="Against the signed range on the label"
              value={reading.inRange}
              onChange={(v) => setReading({ ...reading, inRange: v })}
              options={[
                { value: "in", label: "In range" },
                {
                  value: "out",
                  label: "Out of range",
                  note: "Opens an excursion that needs a note on what was done",
                },
              ]}
            />
          </>
        ) : null}
      </FormDialog>

      <FormDialog
        open={!!sup}
        onClose={() => setSup(null)}
        title={sup && sup.i >= 0 ? `Edit · ${sup.v.name}` : "Add a supplier"}
        description="What they supply, and the terms the order builder uses."
        submit="Save the supplier"
        missing={sup && sup.v.name.trim().length < 2 ? "Name the supplier" : undefined}
        onSubmit={() => {
          const v = sup!;
          up((x) => {
            const rec = { ...v.v, name: v.v.name.trim() };
            if (v.i >= 0) x.suppliers[v.i] = rec;
            else x.suppliers.push(rec);
          });
          say(`${sup!.v.name.trim()} saved.`);
          setSup(null);
        }}
      >
        {sup ? (
          <>
            <TextField
              label="Name"
              value={sup.v.name}
              onChange={(v) => setSup({ ...sup, v: { ...sup.v, name: v } })}
            />
            <TextField
              label="What they supply"
              value={sup.v.what}
              onChange={(v) => setSup({ ...sup, v: { ...sup.v, what: v } })}
            />
            <div className="grid gap-3 @md:grid-cols-2">
              <NumField
                label="Cycle (months, 0 for as needed)"
                value={sup.v.cycle}
                onChange={(n) => setSup({ ...sup, v: { ...sup.v, cycle: n } })}
              />
              <label className="text-cap text-tk-ink-2 flex flex-col gap-1 font-medium">
                Next cycle
                <Input
                  type="date"
                  value={sup.v.next}
                  onChange={(e) => setSup({ ...sup, v: { ...sup.v, next: e.target.value } })}
                />
              </label>
              <NumField
                label="Lead time (days)"
                value={sup.v.lead}
                onChange={(n) => setSup({ ...sup, v: { ...sup.v, lead: n } })}
              />
              <NumField
                label="Budget (UGX)"
                value={sup.v.budget}
                onChange={(n) => setSup({ ...sup, v: { ...sup.v, budget: n } })}
              />
            </div>
            <TextField
              label="Budget period"
              optional
              value={sup.v.period}
              onChange={(v) => setSup({ ...sup, v: { ...sup.v, period: v } })}
              placeholder="e.g. this cycle"
            />
            <TextField
              label="Contact"
              value={sup.v.contact}
              onChange={(v) => setSup({ ...sup, v: { ...sup.v, contact: v } })}
            />
          </>
        ) : null}
      </FormDialog>
    </>
  );
}

function NumField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <label className="text-cap text-tk-ink-2 flex flex-col gap-1 font-medium">
      {label}
      <Input
        inputMode="numeric"
        value={String(value)}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value.replace(/\D/g, "")) || 0))}
      />
    </label>
  );
}

const H = ({ children }: { children: ReactNode }) => (
  <h3 className="text-cap text-tk-ink-3 m-0 font-semibold tracking-wide uppercase">{children}</h3>
);

function PlaceEditor({
  draft,
  setDraft,
  st,
  fromOpts,
  onRecord,
  toTab,
}: {
  draft: PlaceRec;
  setDraft: (p: PlaceRec) => void;
  st: StockHere;
  fromOpts: { value: string; label: string }[];
  onRecord: (fridge: string) => void;
  toTab: (t: SetupTab) => void;
}) {
  const { X } = useSetup();
  const set = (patch: Partial<PlaceRec>) => setDraft({ ...draft, ...patch });
  const hist = X.handovers.filter((h) => h.place === draft.id);
  const fr = X.fridges.filter((f) => f.place === draft.id);
  const people = SHIFTS.flatMap((sh) =>
    onDutyAt(X, draft.id, sh.id).map((p) => ({ p, sh: sh.label })),
  );
  return (
    <div className="grid gap-4 pt-2 @4xl:grid-cols-3">
      <div className="flex min-w-0 flex-col gap-2.5">
        <H>About</H>
        <TextField label="Name" value={draft.name} onChange={(v) => set({ name: v })} />
        <div className="grid gap-2.5 @md:grid-cols-2 @4xl:grid-cols-1 @6xl:grid-cols-2">
          <PickField
            label="Kind"
            value={draft.kind}
            onChange={(v) => set({ kind: v as PlaceKind })}
            options={PLACE_KINDS.map((k) => ({ value: k, label: k }))}
          />
          <PickField
            label="Open"
            value={draft.hours}
            onChange={(v) => set({ hours: v })}
            options={HOURS.map((h) => ({ value: h, label: h }))}
          />
          <PickField
            label="Supplied from"
            value={draft.from}
            onChange={(v) => set({ from: v })}
            options={fromOpts}
          />
          <PickField
            label="Worked from"
            value={draft.device}
            onChange={(v) => set({ device: v })}
            options={DEVICES.map((h) => ({ value: h, label: h }))}
          />
        </div>
        <span className="text-cap text-tk-ink-2">{deviceLine(draft)}</span>
        {draft.kind === "Dispensing point" || draft.kind === "Clinic" ? (
          <span className="flex flex-col gap-1.5">
            <span className="text-cap text-tk-ink-3">Billing at this point · from today</span>
            <Checkbox
              label="Free point: every line here is billed as free"
              checked={draft.free}
              onChange={(e) => set({ free: e.target.checked })}
            />
            <Checkbox
              label="Pay before collecting"
              note="An emergency or an admitted patient is never held."
              checked={draft.pay}
              onChange={(e) => set({ pay: e.target.checked })}
            />
          </span>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col gap-2.5">
        <H>Stock here</H>
        <span className={cx("text-ui text-tk-ink", NUM)}>
          {st.lines
            ? `${plural(st.lines, "line")} · ${ugx(st.value)} at the last cost`
            : "No stock lines here."}
        </span>
        {st.short.length ? (
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {st.short.slice(0, 4).map((x) => (
              <li
                key={x.name}
                className="text-ui text-tk-ink flex flex-wrap items-center justify-between gap-2"
              >
                {x.name}
                <Flag tone={x.tone}>{x.word}</Flag>
              </li>
            ))}
          </ul>
        ) : st.lines ? (
          <span className="text-cap text-tk-ink-3">Nothing short here.</span>
        ) : null}
        <span>
          <Button size="s" tone="ghost" onClick={() => toTab("items")}>
            Open in Medicines and supplies
          </Button>
        </span>
        <H>Handover times</H>
        <span role="group" aria-label="Handover times" className="flex flex-wrap gap-1">
          {SLOT_TIMES.map((t) => {
            const on = draft.slots.includes(t);
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  set({
                    slots: on ? draft.slots.filter((x) => x !== t) : [...draft.slots, t].sort(),
                  })
                }
                className={cx(
                  "text-ui rounded-ctl border-tk-line inline-flex min-h-7 items-center border px-2.5",
                  on ? "bg-tk-surface text-tk-ink font-medium" : "text-tk-ink-3 border-dashed",
                  NUM,
                  FOCUS,
                )}
              >
                {on ? "✓ " : ""}
                {t}
              </button>
            );
          })}
        </span>
        {hist.length ? (
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {hist.map((h) => (
              <li key={`${h.day}${h.slot}`} className="text-cap text-tk-ink-2 flex flex-col">
                <span>
                  <b className="text-tk-ink font-medium">
                    {h.day}, {h.slot}
                  </b>{" "}
                  · {h.who}
                </span>
                <span className="text-tk-ink-3">
                  {h.state === "missed"
                    ? "Missed · the in-charge was told"
                    : `Signed ${h.at}${h.diffs ? ` · ${plural(h.diffs, "difference")}, case opened` : " · no differences"}`}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-cap text-tk-ink-3">No handovers yet.</span>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-2.5">
        <H>Cold chain</H>
        {fr.map((f) => (
          <span key={f.id} className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex flex-col">
              <span className="text-ui text-tk-ink font-medium">{f.name}</span>
              <span className="text-cap text-tk-ink-3">
                {f.sensor ? `Sensor ${f.sensor} · last ${f.last}` : `Typed · last ${f.last}`}
              </span>
            </span>
            {!f.sensor ? (
              <Button size="s" onClick={() => onRecord(f.id)}>
                Record a reading
              </Button>
            ) : null}
          </span>
        ))}
        {draft.cold.length ? (
          <span className="text-cap text-tk-ink-2">
            Cold-chain items kept here: {draft.cold.join(", ")}.
            {fr.length ? "" : " No fridge is placed here."}
          </span>
        ) : !fr.length ? (
          <span className="text-cap text-tk-ink-3">
            No fridge here, and no cold-chain items are kept here.
          </span>
        ) : null}
        <H>On duty today</H>
        {people.length ? (
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {people.map(({ p, sh }) => (
              <li key={`${p.id}${sh}`} className="text-ui text-tk-ink flex items-center gap-2">
                <Person name={p.name} more={sh} />
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-cap text-tk-ink-3">Nobody rostered.</span>
        )}
        <span>
          <Button size="s" tone="ghost" onClick={() => toTab("people")}>
            Open the roster
          </Button>
        </span>
      </div>
    </div>
  );
}

/* ─── Rules ─────────────────────────────────────────────────────────────────────────────────────────── */

const LISTS = "lists";
type RuleTile = "" | "pending" | "unsigned" | "review";

/** When each rule comes into play and what the desk does by default when it is not met. Never its limits. */
const RULE_META: Record<string, [RuleHow, string]> = {
  "Witness on a ward": ["Blocks", "Recording a controlled dose on a ward"],
  "Witness in the pharmacy": ["Blocks", "Handing over or issuing a controlled medicine"],
  "Minimum gap between doses": ["Warns", "Recording a dose sooner than the gap"],
  "Balance check": ["Warns", "A balance check that is due"],
  Residue: ["Blocks", "Closing a part-used ampoule"],
  "Offline entries": ["Records", "Entries made with no network"],
  "Handover times": ["Records", "Each handover time"],
  "Missed handover": ["Warns", "A handover not done on time"],
  "Counted blind": ["Blocks", "The incoming person's count"],
  "Who hands over": ["Blocks", "Signing a handover"],
  "Opened from": ["Records", "A count or handover that does not match"],
  "Deadline, high": ["Warns", "A high case nearing its deadline"],
  "Deadline, medium": ["Warns", "A medium case nearing its deadline"],
  "Past deadline": ["Warns", "Any case past its deadline"],
  "Closed by": ["Blocks", "Closing a case"],
  "Children's doses by weight": ["Warns", "Checking a child's prescription"],
  "Kidney function": ["Warns", "Checking a named medicine"],
  Allergy: ["Blocks", "Checking a prescription with an allergy recorded"],
  Pregnancy: ["Warns", "Checking a named medicine"],
  "Expiry warning": ["Warns", "Receiving and counting a batch"],
  "Fridge range": ["Warns", "Each fridge reading"],
  "Near the limit": ["Warns", "Each fridge reading"],
  Excursion: ["Blocks", "Using stock from a fridge with an open excursion"],
  "Open vials": ["Warns", "A vial past its open time"],
  "Count reasons": ["Blocks", "Saving a count with a difference"],
  "Order covers": ["Records", "Building an NMS order"],
  "Stock-outs": ["Warns", "A line reaching zero"],
  "Over budget": ["Warns", "Sending an order over budget"],
  "Order due": ["Warns", "A supplier cycle coming due"],
  "Sterile packs": ["Warns", "Issuing a sterile pack"],
  "Test kits": ["Records", "Receiving a test kit"],
  "Kit expiry warning": ["Warns", "Receiving a test kit"],
  "No expiry": ["Records", "Receiving those items"],
  "Issued, not sold": ["Records", "Issuing a supply"],
  "Price rule": ["Records", "A line without a typed price"],
  "Free point": ["Records", "Dispensing at a free point"],
  "Pay before collecting": ["Blocks", "Handing over at a pay-first point"],
  "People per shift": ["Warns", "Publishing the roster"],
  "Shifts a week": ["Blocks", "Rostering a person"],
  Rest: ["Blocks", "Rostering after a night shift"],
  Late: ["Warns", "Signing in after the shift starts"],
  "Not signed in": ["Warns", "A shift with nobody signed in"],
  "Leave notice": ["Warns", "Asking for leave"],
  "Licence warning": ["Warns", "A licence near expiry"],
  Swaps: ["Blocks", "Working a swap before it is approved"],
  Unanswered: ["Warns", "A request left unanswered"],
  "Roster maker": ["Blocks", "Publishing the roster"],
  Consent: ["Blocks", "Sending a patient SMS"],
  "Quiet hours": ["Blocks", "Sending an SMS at night"],
  "Per patient": ["Blocks", "Sending to one patient again"],
  "Monthly cap": ["Warns", "Nearing the monthly cap"],
};
const HOW_WORD: Record<RuleHow, string> = {
  Blocks: "Stops it",
  Warns: "Warns",
  Records: "Records only",
};
const HOW_NOTE: Record<RuleHow, string> = {
  Blocks: "The action cannot go on until the rule is met.",
  Warns: "A warning shows; the person can go on and says why.",
  Records: "Nothing stops; it is written to the record.",
};
const HOWS: RuleHow[] = ["Blocks", "Warns", "Records"];
const BASES = [
  "Near miss or incident",
  "New national guidance",
  "Audit finding",
  "Staff feedback",
  "Too many warnings",
];
const STARTS = ["When both sign", "Next Monday", "Start of next month"] as const;
function HowTag({ how }: { how: RuleHow }) {
  const Icon =
    how === "Blocks" ? BanIcon : how === "Warns" ? MessageSquareWarningIcon : FileTextIcon;
  return <Tag icon={<Icon aria-hidden className="size-3" />}>{HOW_WORD[how]}</Tag>;
}
const howOf = (r: RuleRec): RuleHow => r.how ?? RULE_META[r.name]?.[0] ?? "Warns";
const momentOf = (r: RuleRec) => RULE_META[r.name]?.[1] ?? r.applies;
const secWord = (g: RuleGroup) =>
  g.second.replace("Medical superintendent", "medical superintendent");
const monthYear = (iso: string) => {
  const [y, m] = iso.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-GB", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

/* ─── One rule, opened: what the desk shows, who signed, how often it fired, the rest of its group ── */

const GO_ON_WHY = ["Checked with the prescriber", "Confirmed on the chart", "Other, typed"];
/** Demo counts for the last 30 days, steady per rule name. Invented, and said so on the page. */
const demoCounts = (name: string) => {
  let h = 7;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 9973;
  const shown = 3 + (h % 38);
  return { shown, onWith: Math.round(shown * (0.2 + (h % 5) / 10)) };
};

function RulePreview({ r, how }: { r: RuleRec; how: RuleHow }) {
  const [why, setWhy] = useState<string | null>(null);
  const [went, setWent] = useState(false);
  const moment = momentOf(r);
  if (how === "Records")
    return (
      <div className="border-tk-line bg-tk-surface rounded-panel flex items-start gap-3 border px-4 py-3">
        <FileTextIcon aria-hidden className="text-tk-ink-3 mt-0.5 size-4 shrink-0" />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-ui text-tk-ink">Written to the record: {r.name}</span>
          <span className="text-cap text-tk-ink-3">
            {moment} · nothing stops, nobody is interrupted
          </span>
        </span>
      </div>
    );
  return (
    <div className="border-tk-line bg-tk-surface rounded-panel flex flex-col gap-3 border px-4 py-3">
      <span className="flex items-start gap-3">
        {how === "Blocks" ? (
          <BanIcon aria-hidden className="text-tk-ink mt-0.5 size-4 shrink-0" />
        ) : (
          <MessageSquareWarningIcon aria-hidden className="text-tk-ink mt-0.5 size-4 shrink-0" />
        )}
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-ui text-tk-ink font-semibold">
            {how === "Blocks" ? `${r.name}: this cannot go on yet` : `Check: ${r.name}`}
          </span>
          <span className="text-cap text-tk-ink-3">{moment}. The signed wording shows here.</span>
        </span>
      </span>
      {how === "Warns" ? (
        went ? (
          <span className="text-cap text-tk-ink-2">
            Gone on · reason “{why}” is written to the record with the person and time.
          </span>
        ) : (
          <>
            <ChipGroup
              label="Reason to go on"
              value={why ? [why] : []}
              onChange={(v) => setWhy(v.at(-1) ?? null)}
              options={GO_ON_WHY.map((w) => ({ value: w, label: w }))}
            />
            <span className="flex gap-2">
              <Button size="s" tone="ghost">
                Stop and change it
              </Button>
              <Button
                size="s"
                disabledReason={why ? undefined : "Choose a reason first"}
                onClick={() => setWent(true)}
              >
                Go on with this reason
              </Button>
            </span>
          </>
        )
      ) : (
        <span className="flex gap-2">
          <Button size="s" disabledReason="Stopped until the rule is met">
            Continue
          </Button>
        </span>
      )}
    </div>
  );
}

function RuleDialog({
  g,
  r,
  pending,
  history,
  onNav,
  onPropose,
  onClose,
}: {
  g: RuleGroup;
  r: RuleRec;
  pending?: Proposal;
  history: RuleEvent[];
  onNav: (rid: string) => void;
  onPropose?: () => void;
  onClose: () => void;
}) {
  const how = howOf(r);
  const i = g.rules.findIndex((x) => x.id === r.id);
  const prev = g.rules[i - 1];
  const next = g.rules[i + 1];
  const signed = g.sig.a && g.sig.b;
  const both = g.owner === g.second || g.id === LISTS;
  const c = demoCounts(r.name);
  const [preview, setPreview] = useState(0);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`${g.title} · ${r.name}`}
      description={`Covers ${r.applies.toLowerCase()} · ${momentOf(r).toLowerCase()}`}
      extra={
        onPropose ? (
          <Button
            disabledReason={pending ? "A change is already waiting" : undefined}
            onClick={onPropose}
          >
            Propose a change
          </Button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <HowTag how={how} />
          <Tag state={signed ? "done" : "todo"}>{signed ? "Signed" : "Not signed"}</Tag>
          {g.clinical ? <Label hue="violet">Clinical</Label> : <Label>Operations</Label>}
          {g.review ? (
            <span className="text-cap text-tk-ink-3">Review {monthYear(g.review)}</span>
          ) : null}
          <span className="ml-auto flex items-center gap-1">
            <span className={cx("text-cap text-tk-ink-3 mr-1", NUM)}>
              Rule {i + 1} of {g.rules.length}
            </span>
            <IconButton
              label={prev ? `Previous rule: ${prev.name}` : "First rule"}
              size="s"
              disabledReason={prev ? undefined : "This is the first rule"}
              onClick={() => prev && onNav(prev.id)}
            >
              <ChevronLeftIcon aria-hidden className="size-4" />
            </IconButton>
            <IconButton
              label={next ? `Next rule: ${next.name}` : "Last rule"}
              size="s"
              disabledReason={next ? undefined : "This is the last rule"}
              onClick={() => next && onNav(next.id)}
            >
              <ChevronRightIcon aria-hidden className="size-4" />
            </IconButton>
          </span>
        </div>

        <div className="grid items-start gap-5 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="flex min-w-0 flex-col gap-5">
            <section className="flex flex-col gap-2" aria-label="What the desk shows">
              <span className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-ui text-tk-ink font-semibold">What the desk shows</span>
                <span className="text-cap text-tk-ink-3">{HOW_NOTE[how]}</span>
              </span>
              <div className="bg-tk-sunk rounded-panel p-3">
                <RulePreview key={`${r.id}${preview}`} r={r} how={how} />
              </div>
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-cap text-tk-ink-3">
                  A sample: try it. The real screen uses the signed wording.
                </span>
                {how === "Warns" ? (
                  <Button size="s" tone="ghost" onClick={() => setPreview((n) => n + 1)}>
                    Reset the sample
                  </Button>
                ) : null}
              </span>
            </section>

            <dl className="m-0 grid grid-cols-[8rem_minmax(0,1fr)] gap-x-3 gap-y-2.5">
              <dt className="text-cap text-tk-ink-3">Covers</dt>
              <dd className="text-ui text-tk-ink m-0">{r.applies}</dd>
              <dt className="text-cap text-tk-ink-3">When it applies</dt>
              <dd className="text-ui text-tk-ink m-0">{momentOf(r)}</dd>
              <dt className="text-cap text-tk-ink-3">Shows on</dt>
              <dd className="m-0 flex flex-wrap gap-1.5">
                {g.pages.map((pg) => (
                  <Label key={pg}>{pg}</Label>
                ))}
              </dd>
              <dt className="text-cap text-tk-ink-3">Owner</dt>
              <dd className="text-ui text-tk-ink m-0">
                {both ? `${g.owner}, who signs both` : `${g.owner}, with the ${secWord(g)}`}
              </dd>
              <dt className="text-cap text-tk-ink-3">What it says</dt>
              <dd className="text-cap text-tk-ink-3 m-0">
                Kept with the signed rule on the real screen. Not shown in this preview.
              </dd>
            </dl>

            <section className="flex flex-col gap-2" aria-label="Last 30 days">
              <span className="text-ui text-tk-ink font-semibold">Last 30 days</span>
              {signed ? (
                <>
                  <dl className="border-tk-line rounded-panel divide-tk-line m-0 grid grid-cols-3 divide-x border">
                    {(how === "Records"
                      ? [
                          ["Recorded", c.shown],
                          ["Stopped", 0],
                          ["Gone on", 0],
                        ]
                      : how === "Blocks"
                        ? [
                            ["Showed", c.shown],
                            ["Stopped", c.shown],
                            ["Gone on", 0],
                          ]
                        : [
                            ["Showed", c.shown],
                            ["Gone on with a reason", c.onWith],
                            ["Changed after it", c.shown - c.onWith],
                          ]
                    ).map(([k, v]) => (
                      <div key={k} className="flex min-w-0 flex-col gap-0.5 px-3 py-2.5">
                        <dt className="text-cap text-tk-ink-3">{k}</dt>
                        <dd className={cx("text-head text-tk-ink m-0 font-semibold", NUM)}>{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <span className="text-cap text-tk-ink-3">
                    Demo figures. On the real desk each one opens the cases behind it.
                  </span>
                </>
              ) : (
                <span className="text-ui text-tk-ink-3">
                  Not in force until the group is signed, so nothing to count yet.
                </span>
              )}
            </section>
          </div>

          <aside
            className="flex min-w-0 flex-col gap-4"
            aria-label="Sign-off, changes and the group"
          >
            <section className="flex flex-col gap-2">
              <span className="text-cap text-tk-ink-3 font-medium">Sign-off</span>
              <Stepper
                label={`Sign-off for ${g.title}`}
                steps={[
                  { id: "a", label: "In-charge", state: g.sig.a ? "done" : "current" },
                  {
                    id: "b",
                    label: both ? "Second signature" : g.second,
                    state: g.sig.b ? "done" : g.sig.a ? "current" : "todo",
                  },
                  { id: "f", label: "In force", state: signed ? "done" : "todo" },
                ]}
              />
              <span className="text-cap text-tk-ink-2">{r.changed}</span>
            </section>

            {pending ? (
              <Inset>
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">A change is waiting</span>
                  {pending.urgent ? <Tag state="doing">Safety: look first</Tag> : null}
                </span>
                <span className="text-cap text-tk-ink-2">
                  {pending.kind === "how" && pending.to
                    ? `${HOW_WORD[how]} → ${HOW_WORD[pending.to]}`
                    : pending.kind === "who" && pending.scope
                      ? `Covers → ${pending.scope}`
                      : pending.kind === "retire"
                        ? "Retire this rule"
                        : "New wording"}{" "}
                  · proposed by {pending.by}
                </span>
                <span className="text-cap text-tk-ink-3">
                  {pending.a ? "In-charge signed" : "In-charge to sign"} ·{" "}
                  {pending.b ? `${secWord(g)} signed` : `${secWord(g)} to sign`}
                </span>
              </Inset>
            ) : null}

            <section className="flex flex-col gap-1">
              <span className="text-cap text-tk-ink-3 font-medium">
                Rules in {g.title} · {g.rules.length}
              </span>
              <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
                {g.rules.map((x) => (
                  <li key={x.id}>
                    <button
                      type="button"
                      aria-current={x.id === r.id ? "true" : undefined}
                      onClick={() => onNav(x.id)}
                      className={cx(
                        "text-ui hover:bg-tk-hover flex w-full items-center gap-2 px-1.5 py-1.5 text-left",
                        x.id === r.id
                          ? "text-tk-ink bg-tk-accent-tint font-medium"
                          : "text-tk-ink-2",
                        FOCUS,
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate">{x.name}</span>
                      <span className="text-cap text-tk-ink-3 shrink-0">{HOW_WORD[howOf(x)]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            <section className="flex flex-col gap-1">
              <span className="text-cap text-tk-ink-3 font-medium">History of this rule</span>
              {history.length ? (
                <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
                  {history.map((h, k) => (
                    <li key={k} className="flex flex-col gap-0.5 py-1.5">
                      <span className="flex items-center gap-2">
                        <Tag
                          state={h.kind === "Rejected" || h.kind === "Withdrawn" ? "todo" : "done"}
                        >
                          {h.kind}
                        </Tag>
                        <span className={cx("text-cap text-tk-ink-3", NUM)}>{h.when}</span>
                      </span>
                      <span className="text-cap text-tk-ink-2">{h.by}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-cap text-tk-ink-3">
                  {signed ? "No change since it was signed." : "Not signed yet, so no history."}
                </span>
              )}
            </section>
          </aside>
        </div>
      </div>
    </FormDialog>
  );
}

function RulesTab({
  sel,
  setSel,
  toTab,
}: {
  sel: string;
  setSel: (g: string) => void;
  toTab: (t: SetupTab) => void;
}) {
  const { s, X, up, mut, lock, me, say } = useSetup();
  const [q, setQ] = useState("");
  const [tile, setTile] = useState<RuleTile>("");
  const [histF, setHistF] = useState<"all" | "this" | "no">("all");
  const [view, setView] = useState<{ gid: string; rid: string } | null>(null);
  const [prop, setProp] = useState<{ gid: string; rule: string | null } | null>(null);
  const [pKind, setPKind] = useState<"words" | "how" | "who" | "retire">("words");
  const [pTo, setPTo] = useState<RuleHow | null>(null);
  const [pScope, setPScope] = useState("");
  const [pName, setPName] = useState("");
  const [pApplies, setPApplies] = useState("");
  const [pWhy, setPWhy] = useState("");
  const [pUrgent, setPUrgent] = useState(false);
  const [pWhat, setPWhat] = useState("");
  const [pBasis, setPBasis] = useState<string | null>(null);
  const [pRef, setPRef] = useState("");
  const [pStarts, setPStarts] = useState<(typeof STARTS)[number]>(STARTS[0]);
  const [rej, setRej] = useState<{ id: string; note: string } | null>(null);

  const listsSigned = s.rules.every((r) => r.state === "signed");
  const lists: RuleGroup = {
    id: LISTS,
    title: "Pharmacy lists",
    shows: ["items"],
    pages: ["Dispense", "Outpatients", "Controls"],
    owner: "Clinical Safety Officer",
    second: "Clinical Safety Officer",
    clinical: true,
    sig: { a: s.rules.every((r) => r.first), b: listsSigned },
    rules: s.rules.map((r) => ({
      id: r.id,
      name: r.title,
      applies: r.blocks,
      how: "Blocks" as RuleHow,
      changed:
        r.state === "signed"
          ? `Signed · ${r.first} and the ${r.second}`
          : r.first
            ? `First signature · ${r.first}`
            : "Not written",
    })),
  };
  const groups = [...X.groups, lists];
  const term = q.trim().toLowerCase();
  const match = (g: RuleGroup) =>
    term
      ? g.rules.filter((r) =>
          `${r.name} ${r.applies} ${momentOf(r)} ${g.title}`.toLowerCase().includes(term),
        )
      : g.rules;
  const unsigned = groups.filter((g) => ruleState(g) !== "signed");
  const reviewDue = groups.filter((g) => g.review && between(TODAY, g.review) <= 30);
  const total = groups.reduce((a, g) => a + g.rules.length, 0);
  const inForce = groups
    .filter((g) => ruleState(g) === "signed")
    .reduce((a, g) => a + g.rules.length, 0);
  const navGroups = groups
    .filter((g) =>
      tile === "pending"
        ? X.proposals.some((p) => p.gid === g.id)
        : tile === "unsigned"
          ? ruleState(g) !== "signed"
          : tile === "review"
            ? reviewDue.includes(g)
            : true,
    )
    .filter((g) => !term || match(g).length);
  const cur = navGroups.find((g) => g.id === sel) ?? navGroups[0] ?? null;
  const findRule = (gid: string, rid: string) =>
    groups.find((g) => g.id === gid)?.rules.find((r) => r.id === rid);
  const ruleName = (gid: string, rid: string) => findRule(gid, rid)?.name ?? rid;
  const gTitle = (gid: string) => groups.find((g) => g.id === gid)?.title ?? gid;
  const hist = X.history.filter((h) =>
    histF === "this"
      ? h.gid === cur?.id
      : histF === "no"
        ? h.kind === "Rejected" || h.kind === "Withdrawn"
        : true,
  );
  const pendingFor = (gid: string, rid: string) =>
    X.proposals.find((p) => p.gid === gid && p.rule === rid);
  const event = (x: SetupState, e: Omit<RuleEvent, "when">) =>
    x.history.unshift({ when: fmtD(TODAY).replace(/^\w+ /, ""), ...e });

  const signProp = (id: string, k: "a" | "b") => {
    const p = X.proposals.find((x) => x.id === id)!;
    const g = groups.find((x) => x.id === p.gid)!;
    const both = k === "a" ? p.b : p.a;
    up((x) => {
      const y = x.proposals.find((z) => z.id === id)!;
      y[k] = true;
      if (!both) return;
      x.proposals = x.proposals.filter((z) => z.id !== id);
      const grp = x.groups.find((z) => z.id === p.gid);
      const signedBy = `signed by the in-charge and the ${secWord(g)}`;
      if (p.isNew && grp)
        grp.rules.push({
          id: `${grp.id}n${grp.rules.length}`,
          name: p.rule,
          applies: p.scope || "Not said",
          how: p.to,
          changed: `Added ${fmtD(TODAY)} · ${signedBy}`,
        });
      else {
        const r = grp?.rules.find((z) => z.id === p.rule);
        if (r && p.kind === "retire" && grp) grp.rules = grp.rules.filter((z) => z.id !== r.id);
        else if (r) {
          if (p.kind === "how" && p.to) r.how = p.to;
          if (p.kind === "who" && p.scope) r.applies = p.scope;
          r.changed = `Changed ${fmtD(TODAY)} · ${signedBy}`;
        }
      }
      event(x, {
        gid: p.gid,
        rule: p.isNew ? p.rule : ruleName(p.gid, p.rule),
        by: `Proposed by ${p.by} · ${signedBy}`,
        kind: p.isNew ? "Added" : p.kind === "retire" ? "Retired" : "Changed",
      });
    });
    say(
      both
        ? "Signed twice. The desk uses the new rule from now."
        : "Signed once. It waits for the second signature.",
    );
  };
  const dropProp = (id: string, kind: "Rejected" | "Withdrawn", note?: string) => {
    const p = X.proposals.find((x) => x.id === id)!;
    up((x) => {
      x.proposals = x.proposals.filter((z) => z.id !== id);
      event(x, {
        gid: p.gid,
        rule: p.isNew ? p.rule : ruleName(p.gid, p.rule),
        by:
          kind === "Rejected"
            ? `Proposed by ${p.by} · rejected by ${me}: "${note}"`
            : `Withdrawn by ${me}`,
        kind,
      });
    });
    setRej(null);
    say(kind === "Rejected" ? "Rejected. The proposer is told why." : "Withdrawn.");
  };
  const signGroup = (g: RuleGroup, k: "a" | "b") => {
    const both = k === "a" ? g.sig.b : g.sig.a;
    up((x) => {
      const y = x.groups.find((z) => z.id === g.id)!;
      y.sig[k] = true;
      if (both) {
        y.review = addDays(TODAY, 365);
        y.rules.forEach(
          (r) => (r.changed = `Signed ${fmtD(TODAY)} · the in-charge and the ${secWord(y)}`),
        );
        event(x, {
          gid: y.id,
          rule: "Group",
          by: `Signed by the in-charge and the ${secWord(y)}`,
          kind: "Group signed",
        });
      }
    });
    say(
      both
        ? `${g.title} signed. The desk uses it from now.`
        : "Signed once. It waits for the second signature.",
    );
  };
  const openProp = (gid: string, rule: string | null) => {
    setPKind("words");
    setPTo(null);
    setPScope("");
    setPName("");
    setPApplies("");
    setPWhy("");
    setPUrgent(false);
    setPWhat("");
    setPBasis(null);
    setPRef("");
    setPStarts(STARTS[0]);
    setView(null);
    setProp({ gid, rule });
  };

  const viewed = view ? findRule(view.gid, view.rid) : undefined;
  const viewedG = view ? groups.find((g) => g.id === view.gid) : undefined;
  const propG = prop ? groups.find((g) => g.id === prop.gid) : undefined;
  const propR = prop?.rule ? findRule(prop.gid, prop.rule) : undefined;

  const navSection = (title: string, list: RuleGroup[]) =>
    list.length ? (
      <Fragment key={title}>
        <span className="text-cap text-tk-ink-3 bg-tk-sunk border-tk-line border-b px-3 py-1 font-medium">
          {title}
        </span>
        {list.map((g) => {
          const n = match(g).length;
          const waiting = X.proposals.filter((p) => p.gid === g.id).length;
          const due = g.review ? between(TODAY, g.review) : null;
          const on = cur?.id === g.id;
          return (
            <button
              key={g.id}
              type="button"
              aria-current={on ? "true" : undefined}
              onClick={() => setSel(g.id)}
              className={cx(
                "border-tk-line flex items-start gap-2 border-b px-3 py-2 text-left last:border-b-0",
                on ? "bg-tk-sunk" : "hover:bg-tk-hover",
                FOCUS,
              )}
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={cx("text-ui text-tk-ink", on && "font-medium")}>{g.title}</span>
                <span className={cx("text-cap text-tk-ink-3", NUM)}>
                  {plural(n, "rule")}
                  {g.review ? ` · review ${monthYear(g.review)}` : ""}
                </span>
              </span>
              <span className="flex flex-col items-end gap-1">
                {ruleState(g) !== "signed" ? (
                  <Tag state="todo">Not signed</Tag>
                ) : waiting ? (
                  <Tag state="doing">{waiting} waiting</Tag>
                ) : due != null && due <= 30 ? (
                  <Tag state="todo">{due < 0 ? "Review overdue" : "Review due"}</Tag>
                ) : null}
              </span>
            </button>
          );
        })}
      </Fragment>
    ) : null;

  const groupProps = cur ? X.proposals.filter((p) => p.gid === cur.id) : [];
  const curDue = cur?.review ? between(TODAY, cur.review) : null;

  return (
    <>
      <Panel
        title="Every rule MedSync enforces"
        count={total}
        actions={<Find label="Search rules, e.g. witness" value={q} onChange={setQ} />}
      >
        <div className="py-3">
          <Tiles
            label="Rules at a glance"
            on={tile}
            onPick={(id) => setTile((id === tile ? "" : id) as RuleTile)}
            tiles={[
              {
                id: "",
                label: "Rules in force",
                value: `${inForce} of ${total}`,
                note: `${groups.length} groups`,
              },
              {
                id: "pending",
                label: "Waiting for signatures",
                value: String(X.proposals.length),
                note: X.proposals.length
                  ? `${X.proposals.filter((p) => p.urgent).length} marked safety`
                  : "Nothing waiting",
              },
              {
                id: "unsigned",
                label: "Groups not signed",
                value: String(unsigned.length),
                note: unsigned.length ? "Prototype defaults apply" : "All signed",
              },
              {
                id: "review",
                label: "Review due in 30 days",
                value: String(reviewDue.length),
                note: reviewDue.length ? reviewDue.map((g) => g.title).join(", ") : "None",
              },
            ]}
          />
        </div>
      </Panel>

      <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
        <nav aria-label="Rule groups" className="border-tk-line flex flex-col border-y">
          {navSection(
            "Clinical · Clinical Safety Officer",
            navGroups.filter((g) => g.clinical),
          )}
          {navSection(
            "Operations · pharmacy in-charge",
            navGroups.filter((g) => !g.clinical),
          )}
          {!navGroups.length ? (
            <Quiet>{term ? <>No rule matches &ldquo;{q}&rdquo;.</> : "Nothing here."}</Quiet>
          ) : null}
        </nav>
        {cur ? (
          <Panel
            title={cur.title}
            count={match(cur).length}
            aside={`Owner: ${cur.owner} · second signer: ${cur.id === LISTS ? "Clinical Safety Officer" : `the ${secWord(cur)}`}`}
            actions={RULE_STATE_TAG[ruleState(cur)]}
          >
            <div className="border-tk-line flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2">
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="text-cap text-tk-ink-3">Shows on</span>
                {cur.pages.map((pg) => (
                  <Label key={pg}>{pg}</Label>
                ))}
                {cur.shows.map((t) => (
                  <Button key={t} size="s" tone="link" onClick={() => toTab(t)}>
                    Set-up › {TAB_WORD[t]}
                  </Button>
                ))}
              </span>
              {cur.review ? (
                <span className="ml-auto flex flex-wrap items-center gap-2">
                  <span className={cx("text-cap text-tk-ink-2", NUM)}>
                    Review {fmtD(cur.review)} {cur.review.slice(0, 4)}
                  </span>
                  {curDue != null && curDue <= 30 ? (
                    <Tag state="todo">{curDue < 0 ? "Overdue" : `In ${plural(curDue, "day")}`}</Tag>
                  ) : null}
                  {curDue != null && curDue <= 30 ? (
                    <Button
                      size="s"
                      disabledReason={lock}
                      onClick={() => {
                        up((x) => {
                          const y = x.groups.find((z) => z.id === cur.id)!;
                          y.review = addDays(TODAY, 365);
                          event(x, {
                            gid: y.id,
                            rule: "Group",
                            by: `Reviewed by ${me}; no change. Next review in a year`,
                            kind: "Reviewed",
                          });
                        });
                        say("Reviewed. Next review in a year.");
                      }}
                    >
                      Reviewed, no change
                    </Button>
                  ) : null}
                </span>
              ) : null}
            </div>

            {cur.id !== LISTS && ruleState(cur) !== "signed" ? (
              <div className="border-tk-line bg-tk-sunk flex flex-wrap items-center gap-2 border-b px-3 py-2">
                <span className="text-ui text-tk-ink-2 min-w-0 flex-1 basis-72">
                  Not signed. Prototype defaults apply until the in-charge and the {secWord(cur)}{" "}
                  sign.
                </span>
                {(["a", "b"] as const).map((k) => (
                  <Button
                    key={k}
                    size="s"
                    tone={k === "a" ? "primary" : "secondary"}
                    disabledReason={cur.sig[k] ? "Signed" : k === "a" ? lock : undefined}
                    onClick={() => signGroup(cur, k)}
                  >
                    {cur.sig[k]
                      ? k === "a"
                        ? "In-charge signed"
                        : `${cur.second} signed`
                      : k === "a"
                        ? "Sign as the in-charge"
                        : `Demo: sign as the ${secWord(cur)}`}
                  </Button>
                ))}
              </div>
            ) : null}

            {groupProps.length ? (
              <section aria-label="Changes waiting" className="border-tk-line border-b">
                <h3 className="text-cap text-tk-ink m-0 px-3 pt-2.5 font-semibold">
                  Changes waiting · {groupProps.length}
                </h3>
                <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                  {groupProps.map((p) => {
                    const r = p.isNew ? undefined : findRule(p.gid, p.rule);
                    return (
                      <li key={p.id} className="flex flex-col gap-2 px-3 py-2.5">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-ui text-tk-ink font-medium">
                            {p.isNew ? `New rule: ${p.rule}` : (r?.name ?? p.rule)}
                          </span>
                          {p.urgent ? <Tag state="todo">Safety: look first</Tag> : null}
                          <span className="text-cap text-tk-ink-3">
                            {p.by} · {p.at}
                          </span>
                        </span>
                        <span className="text-ui text-tk-ink-2">
                          {p.isNew ? (
                            <>
                              Covers {p.scope || "not said"} ·{" "}
                              {p.to ? HOW_WORD[p.to].toLowerCase() : "desk action not said"}
                            </>
                          ) : p.kind === "how" && p.to && r ? (
                            <>
                              On the desk: {HOW_WORD[howOf(r)]} <span aria-hidden>→</span>
                              <span className="sr-only">changes to</span>{" "}
                              <b className="text-tk-ink font-medium">{HOW_WORD[p.to]}</b>
                            </>
                          ) : p.kind === "who" && p.scope && r ? (
                            <>
                              Covers: {r.applies} <span aria-hidden>→</span>
                              <span className="sr-only">changes to</span>{" "}
                              <b className="text-tk-ink font-medium">{p.scope}</b>
                            </>
                          ) : p.kind === "retire" ? (
                            <b className="text-tk-ink font-medium">Retire this rule</b>
                          ) : (
                            (p.what ?? "The signed wording or list; kept with the proposal")
                          )}
                        </span>
                        <span className="text-cap text-tk-ink-2">Why: {p.why}</span>
                        {p.basis || p.ref || p.starts ? (
                          <span className="text-cap text-tk-ink-3">
                            {[p.basis, p.ref, p.starts ? `starts ${p.starts.toLowerCase()}` : ""]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        ) : null}
                        <Stepper
                          label="Signatures"
                          steps={[
                            { id: "p", label: "Proposed", state: "done" },
                            {
                              id: "a",
                              label: "In-charge",
                              state: p.a ? "done" : "current",
                            },
                            {
                              id: "b",
                              label: cur.id === LISTS ? "Clinical Safety Officer" : cur.second,
                              state: p.b ? "done" : p.a ? "current" : "todo",
                            },
                            { id: "f", label: "In force", state: "todo" },
                          ]}
                        />
                        {rej?.id === p.id ? (
                          <span className="flex flex-wrap items-center gap-2">
                            <Input
                              aria-label="Why reject"
                              placeholder="Why (shown to the proposer)"
                              value={rej.note}
                              onChange={(e) => setRej({ id: p.id, note: e.target.value })}
                            />
                            <Button
                              size="s"
                              disabledReason={rej.note.trim() ? lock : "Say why"}
                              onClick={() => dropProp(p.id, "Rejected", rej.note.trim())}
                            >
                              Reject
                            </Button>
                            <Button size="s" tone="ghost" onClick={() => setRej(null)}>
                              Cancel
                            </Button>
                          </span>
                        ) : (
                          <span className="flex flex-wrap items-center gap-1.5">
                            {!p.a ? (
                              <Button
                                size="s"
                                tone="primary"
                                disabledReason={lock}
                                onClick={() => signProp(p.id, "a")}
                              >
                                Sign as the in-charge
                              </Button>
                            ) : null}
                            {!p.b ? (
                              <Button size="s" onClick={() => signProp(p.id, "b")}>
                                Demo: second signature
                              </Button>
                            ) : null}
                            <Button
                              size="s"
                              tone="ghost"
                              disabledReason={lock}
                              onClick={() => setRej({ id: p.id, note: "" })}
                            >
                              Reject
                            </Button>
                            <Button
                              size="s"
                              tone="ghost"
                              onClick={() => dropProp(p.id, "Withdrawn")}
                            >
                              Withdraw
                            </Button>
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}

            {(() => {
              const rows = match(cur).map((r) => {
                const waiting = pendingFor(cur.id, r.id);
                const old = cur.id === LISTS ? s.rules.find((x) => x.id === r.id) : null;
                const tag = old ? (
                  <Tag
                    state={
                      old.state === "signed" ? "done" : old.state === "draft" ? "doing" : "todo"
                    }
                  >
                    {old.state === "signed"
                      ? "Signed"
                      : old.state === "draft"
                        ? "One signature"
                        : "Not written"}
                  </Tag>
                ) : waiting ? (
                  <Tag state="doing">Change waiting</Tag>
                ) : ruleState(cur) === "signed" ? (
                  <Tag state="done">Signed</Tag>
                ) : (
                  <Tag state="todo">Prototype default</Tag>
                );
                return {
                  key: r.id,
                  cells: [
                    <span key="n" className="flex flex-col gap-0.5">
                      <span className="text-tk-ink font-medium">{r.name}</span>
                      <span className="text-cap text-tk-ink-3">{r.applies}</span>
                    </span>,
                    <span key="m" className="text-cap text-tk-ink-2">
                      {momentOf(r)}
                    </span>,
                    <HowTag key="h" how={howOf(r)} />,
                    tag,
                    old && old.state !== "signed" ? (
                      <Button
                        key="a"
                        size="s"
                        disabledReason={lock}
                        onClick={() => {
                          mut((d) => {
                            const x = d.rules.find((y) => y.id === old.id)!;
                            if (x.state === "none") {
                              x.state = "draft";
                              x.first = me;
                            } else {
                              x.state = "signed";
                              x.second = "Clinical Safety Officer";
                            }
                          });
                          say(
                            old.state === "none"
                              ? "Signed once. It waits for the Clinical Safety Officer."
                              : "Signed twice. The list is in effect.",
                          );
                        }}
                      >
                        {old.state === "none" ? "Write and sign" : "Demo: CSO signs"}
                      </Button>
                    ) : (
                      <Button
                        key="a"
                        size="s"
                        tone="ghost"
                        aria-label={`Open the rule ${r.name}`}
                        onClick={() => setView({ gid: cur.id, rid: r.id })}
                      >
                        Open
                      </Button>
                    ),
                  ],
                };
              });
              return (
                <>
                  <div className="hidden @3xl:block">
                    <Tbl
                      label={`${cur.title} rules`}
                      head={["Rule", "When it applies", "On the desk", "Sign-off", ""]}
                      right={[4]}
                      empty={`No rules match “${q}” here.`}
                      rows={rows}
                    />
                  </div>
                  <ul
                    aria-label={`${cur.title} rules`}
                    className="divide-tk-line m-0 flex list-none flex-col divide-y p-0 @3xl:hidden"
                  >
                    {rows.map((r) => (
                      <li key={r.key} className="flex flex-col gap-1.5 px-3 py-2.5">
                        {r.cells[0]}
                        <span className="text-cap text-tk-ink-2">{r.cells[1]}</span>
                        <span className="flex flex-wrap items-center gap-1.5">
                          {r.cells[2]}
                          {r.cells[3]}
                          <span className="ml-auto">{r.cells[4]}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              );
            })()}
            <div className="border-tk-line flex flex-wrap items-center gap-2 border-t px-3 py-2">
              <p className="text-cap text-tk-ink-3 m-0 min-w-0 flex-1 basis-72">
                What each rule says{cur.clinical ? ", its lists, limits and ranges," : ""} is signed
                by its owner and is not shown in this preview.
              </p>
              {cur.id !== LISTS ? (
                <Button
                  size="s"
                  tone="ghost"
                  icon={<PlusIcon className="size-3.5" aria-hidden />}
                  onClick={() => openProp(cur.id, null)}
                >
                  Ask for a new rule
                </Button>
              ) : null}
            </div>
          </Panel>
        ) : null}
      </div>

      <Panel
        title="History"
        count={hist.length}
        actions={
          <Chips
            label="History filter"
            value={histF}
            onChange={setHistF}
            items={[
              { value: "all", label: "All groups" },
              { value: "this", label: cur ? cur.title : "This group" },
              { value: "no", label: "Rejected or withdrawn" },
            ]}
          />
        }
      >
        {hist.length ? (
          <Lines label="History">
            {hist.map((h, i) => (
              <Line
                key={`${h.when}${h.rule}${i}`}
                title={`${gTitle(h.gid)} · ${h.rule}`}
                note={h.by}
                meta={h.when}
                tags={
                  <Tag state={h.kind === "Rejected" || h.kind === "Withdrawn" ? "todo" : "done"}>
                    {h.kind}
                  </Tag>
                }
              />
            ))}
          </Lines>
        ) : (
          <Quiet>Nothing here yet.</Quiet>
        )}
      </Panel>

      {viewed && viewedG ? (
        <RuleDialog
          key={viewedG.id}
          g={viewedG}
          r={viewed}
          pending={pendingFor(viewedG.id, viewed.id)}
          history={X.history.filter((h) => h.gid === viewedG.id && h.rule === viewed.name)}
          onNav={(rid) => setView({ gid: viewedG.id, rid })}
          onPropose={viewedG.id !== LISTS ? () => openProp(viewedG.id, viewed.id) : undefined}
          onClose={() => setView(null)}
        />
      ) : null}

      <FormDialog
        open={!!prop}
        wide
        onClose={() => setProp(null)}
        title={
          prop?.rule
            ? `Propose a change · ${ruleName(prop.gid, prop.rule)}`
            : `Ask for a new rule · ${prop ? gTitle(prop.gid) : ""}`
        }
        description={`Goes to the in-charge and the ${propG ? secWord(propG) : "second signer"}. Nothing changes until both sign.`}
        submit={pUrgent ? "Send as a safety change" : "Send for signing"}
        missing={
          !prop?.rule
            ? pName.trim().length < 3
              ? "Name the rule"
              : !pTo
                ? "Say what the desk should do"
                : pWhy.trim().length < 5
                  ? "Say why, so the signers can decide"
                  : undefined
            : pKind === "how" && (!pTo || (propR && pTo === howOf(propR)))
              ? "Pick a different desk action"
              : pKind === "who" && pScope.trim().length < 3
                ? "Say who it should cover"
                : pKind === "words" && pWhat.trim().length < 5
                  ? "Say what should change in the wording"
                  : pWhy.trim().length < 5
                    ? "Say why, so the signers can decide"
                    : undefined
        }
        onSubmit={() => {
          const p = prop!;
          up((x) => {
            x.proposals.push({
              id: `p${Date.now()}`,
              gid: p.gid,
              rule: p.rule ?? pName.trim(),
              isNew: !p.rule || undefined,
              kind: p.rule ? pKind : undefined,
              to: !p.rule || pKind === "how" ? (pTo ?? undefined) : undefined,
              scope: !p.rule ? pApplies.trim() : pKind === "who" ? pScope.trim() : undefined,
              what: pKind === "words" || !p.rule ? pWhat.trim() || undefined : undefined,
              basis: pBasis ?? undefined,
              ref: pRef.trim() || undefined,
              starts: pStarts,
              urgent: pUrgent || undefined,
              why: pWhy.trim(),
              by: me,
              at: STAMP,
              a: false,
              b: false,
            });
          });
          say(
            pUrgent
              ? "Sent as a safety change. The signers see it first."
              : "Sent for signing. It shows under Changes waiting.",
          );
          setProp(null);
        }}
      >
        {prop ? (
          <div className="grid items-start gap-6 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="flex min-w-0 flex-col gap-4">
              {!prop.rule ? (
                <>
                  <TextField
                    label="Rule"
                    value={pName}
                    onChange={setPName}
                    placeholder="e.g. Second check for insulin"
                  />
                  <TextField
                    label="Covers"
                    optional
                    value={pApplies}
                    onChange={setPApplies}
                    placeholder="e.g. Insulin on every ward"
                  />
                  <RadioGroup
                    label="What the desk does when it is not met"
                    value={pTo}
                    onChange={setPTo}
                    options={HOWS.map((h) => ({ value: h, label: HOW_WORD[h], note: HOW_NOTE[h] }))}
                  />
                  <TextField
                    label="What it should say"
                    optional
                    rows={2}
                    value={pWhat}
                    onChange={setPWhat}
                    placeholder="In plain words; the owner writes the signed wording"
                  />
                </>
              ) : propR ? (
                <>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-cap text-tk-ink-2 font-medium">What changes</span>
                    <Segments
                      label="What changes"
                      value={pKind}
                      onChange={(k) => {
                        setPKind(k);
                        setPTo(null);
                      }}
                      options={[
                        { value: "words", label: "Wording or list" },
                        { value: "how", label: "What the desk does" },
                        { value: "who", label: "Who it covers" },
                        { value: "retire", label: "Retire it" },
                      ]}
                    />
                  </div>
                  {pKind === "how" ? (
                    <>
                      <RadioGroup
                        label="What the desk should do"
                        value={pTo}
                        onChange={setPTo}
                        options={HOWS.map((h) => ({
                          value: h,
                          label: HOW_WORD[h],
                          note: HOW_NOTE[h],
                          disabledReason: h === howOf(propR) ? "It does this now" : undefined,
                        }))}
                      />
                      {pTo && HOWS.indexOf(pTo) > HOWS.indexOf(howOf(propR)) ? (
                        <Inset>
                          <span className="font-medium">This loosens the rule</span>
                          <span className="text-cap text-tk-ink-2">
                            {propG?.clinical
                              ? "A clinical rule made less strict: mark it a safety change so the Clinical Safety Officer looks first."
                              : "Fewer things will be stopped. Say what made it too strict."}
                          </span>
                        </Inset>
                      ) : null}
                    </>
                  ) : pKind === "who" ? (
                    <>
                      <dl className="m-0 grid grid-cols-[7rem_minmax(0,1fr)] gap-x-3">
                        <dt className="text-cap text-tk-ink-3">Covers now</dt>
                        <dd className="text-ui text-tk-ink m-0">{propR.applies}</dd>
                      </dl>
                      <TextField
                        label="Should cover"
                        value={pScope}
                        onChange={setPScope}
                        placeholder="Who or what, after the change"
                      />
                    </>
                  ) : pKind === "retire" ? (
                    <Inset>
                      <span className="font-medium">The rule stops once both sign</span>
                      <span className="text-cap text-tk-ink-2">
                        It leaves {propG?.pages.join(" and ")}. Its history is kept, and it can be
                        asked for again as a new rule.
                      </span>
                    </Inset>
                  ) : (
                    <TextField
                      label="What should change"
                      rows={3}
                      value={pWhat}
                      onChange={setPWhat}
                      hint={`In plain words. The new signed wording is written with the ${propG?.owner.toLowerCase()}; this preview holds none.`}
                      placeholder="e.g. Add a line on what to do when the weight is not recorded"
                    />
                  )}
                </>
              ) : null}

              <div className="flex flex-col gap-1.5">
                <span className="text-cap text-tk-ink-2 font-medium">What it comes from</span>
                <ChipGroup
                  label="What it comes from"
                  value={pBasis ? [pBasis] : []}
                  onChange={(v) => setPBasis(v.at(-1) ?? null)}
                  options={BASES.map((b) => ({ value: b, label: b }))}
                />
              </div>
              <TextField
                label="Why"
                rows={3}
                value={pWhy}
                onChange={setPWhy}
                placeholder="What happened, and what the change should prevent"
              />
              <TextField
                label="Reference"
                optional
                value={pRef}
                onChange={setPRef}
                placeholder="Incident number, guideline or minutes"
              />
              <div className="flex flex-col gap-1.5">
                <span className="text-cap text-tk-ink-2 font-medium">Starts</span>
                <Segments
                  label="Starts"
                  value={pStarts}
                  onChange={setPStarts}
                  options={STARTS.map((v) => ({ value: v, label: v }))}
                />
              </div>
              <Checkbox
                label="Safety change"
                note="The signers see it first, marked “Safety: look first”"
                checked={pUrgent}
                onChange={(e) => setPUrgent(e.target.checked)}
              />
            </div>

            <aside className="flex min-w-0 flex-col gap-4" aria-label="What will be sent">
              {propR ? (
                <section className="flex flex-col gap-1.5">
                  <span className="text-cap text-tk-ink-3 font-medium">The rule now</span>
                  <dl className="m-0 grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5">
                    <dt className="text-cap text-tk-ink-3">On the desk</dt>
                    <dd className="m-0">
                      <HowTag how={howOf(propR)} />
                    </dd>
                    <dt className="text-cap text-tk-ink-3">Covers</dt>
                    <dd className="text-ui text-tk-ink m-0">{propR.applies}</dd>
                    <dt className="text-cap text-tk-ink-3">When</dt>
                    <dd className="text-ui text-tk-ink m-0">{momentOf(propR)}</dd>
                    <dt className="text-cap text-tk-ink-3">Signed</dt>
                    <dd className="text-cap text-tk-ink-2 m-0">{propR.changed}</dd>
                  </dl>
                </section>
              ) : null}

              <section className="flex flex-col gap-1.5">
                <span className="text-cap text-tk-ink-3 font-medium">Will be sent as</span>
                <Inset>
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">
                      {prop.rule ? (propR?.name ?? "") : pName.trim() || "New rule, not named yet"}
                    </span>
                    {pUrgent ? <Tag state="todo">Safety: look first</Tag> : null}
                  </span>
                  <span className="text-cap text-tk-ink-2">
                    {!prop.rule
                      ? `New rule · ${pTo ? HOW_WORD[pTo].toLowerCase() : "desk action not chosen"}${pApplies.trim() ? ` · covers ${pApplies.trim()}` : ""}`
                      : pKind === "how"
                        ? `${HOW_WORD[howOf(propR!)]} → ${pTo ? HOW_WORD[pTo] : "not chosen"}`
                        : pKind === "who"
                          ? `Covers: ${propR!.applies} → ${pScope.trim() || "not said"}`
                          : pKind === "retire"
                            ? "Retire this rule"
                            : pWhat.trim() || "New wording, not described yet"}
                  </span>
                  <span className="text-cap text-tk-ink-3">
                    {[pBasis, pRef.trim(), `starts ${pStarts.toLowerCase()}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  <span className="text-cap text-tk-ink-3">
                    {me} · {STAMP}
                  </span>
                </Inset>
              </section>

              <section className="flex flex-col gap-1.5">
                <span className="text-cap text-tk-ink-3 font-medium">Then</span>
                <Stepper
                  label="Signing path"
                  steps={[
                    { id: "p", label: "Proposed", state: "current" },
                    { id: "a", label: "In-charge", state: "todo" },
                    {
                      id: "b",
                      label: propG
                        ? propG.id === LISTS
                          ? "Clinical Safety Officer"
                          : propG.second
                        : "Second signer",
                      state: "todo",
                    },
                    { id: "f", label: "In force", state: "todo" },
                  ]}
                />
                <span className="text-cap text-tk-ink-3">
                  Either signer can reject it with a reason you are shown. You can withdraw it until
                  both have signed.
                </span>
              </section>
            </aside>
          </div>
        ) : null}
      </FormDialog>
    </>
  );
}

/* ─── People and roster ─────────────────────────────────────────────────────────────────────────────── */

const SHIFT_WORD: Record<ShiftId, string> = { day: "Day", night: "Night", call: "On call" };
const slotWords = (X: SetupState, sl: Slot) =>
  `${SHIFT_WORD[sl.sh]} · ${pname(X, sl.place)} · ${fmtD(dateOf(sl.wk, sl.d))}`;
const prevDay = (wk: number, d: number) => (d === 0 ? { wk: wk - 1, d: 6 } : { wk, d: d - 1 });
const nextDay = (wk: number, d: number) => (d === 6 ? { wk: wk + 1, d: 0 } : { wk, d: d + 1 });

/** Why a person cannot take a shift, under the signed roster rules, said in words; undefined when they can. */
function blockOf(
  X: Pick<SetupState, "roster" | "people" | "leaves">,
  pid: string,
  sl: Slot,
  ignore?: Slot,
): string | undefined {
  const p = X.people.find((x) => x.id === pid);
  if (!p) return "Not on the list";
  const date = dateOf(sl.wk, sl.d);
  const on = (wk: number, d: number, sh?: ShiftId) =>
    ROSTER_PLACES.some((pl) =>
      pl.shifts.some(
        (s) =>
          (!sh || s === sh) &&
          !(
            ignore &&
            ignore.wk === wk &&
            ignore.d === d &&
            ignore.place === pl.id &&
            ignore.sh === s
          ) &&
          (X.roster[slotKey(wk, d, pl.id, s)] ?? []).includes(pid),
      ),
    );
  if (!p.places.includes(sl.place)) return "Not listed at this place";
  if (p.lic && p.lic.exp < date) return "Licence expired";
  if (
    X.leaves.some((l) => l.pid === pid && l.status === "approved" && l.from <= date && l.to >= date)
  )
    return "On approved leave";
  if (on(sl.wk, sl.d)) return "Already on a shift that day";
  if (sl.sh === "day") {
    const pd = prevDay(sl.wk, sl.d);
    if (on(pd.wk, pd.d, "night")) return "Worked the night before";
  }
  if (sl.sh === "night") {
    const nd = nextDay(sl.wk, sl.d);
    if (on(nd.wk, nd.d, "day")) return "On the day shift the morning after";
  }
  if (sl.sh === "call" && !p.witness) return "Cannot witness, so cannot be on call";
  if (sl.sh !== "call") {
    let n = 0;
    for (let d = 0; d < 7; d++)
      for (const pl of ROSTER_PLACES)
        for (const s of pl.shifts)
          if (s !== "call" && (X.roster[slotKey(sl.wk, d, pl.id, s)] ?? []).includes(pid)) n++;
    if (n >= 6) return "Week is full under the signed roster rule";
  }
  return undefined;
}
const wantOf = (place: PlaceId, sh: ShiftId) =>
  sh === "call" || place === "epi" || (place === "disp" && sh === "night") ? 1 : 2;

function PeopleTab({
  toTab,
  openRules,
}: {
  toTab: (t: SetupTab) => void;
  openRules: (g: string) => void;
}) {
  const { s, X, up, lock, me, say, inCharge } = useSetup();
  const [dept, setDept] = useState<Dept>("pharmacy");
  const [sub, setSub] = useState<"roster" | "requests" | "people" | "reminders">("roster");
  const [wk, setWk] = useState(0);
  const [day, setDay] = useState(TODAY_D);
  const [placeF, setPlaceF] = useState<string>("all");
  const [assign, setAssign] = useState<Slot | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [card, setCard] = useState<{ sl: Slot; pid: string } | null>(null);
  const [rqF, setRqF] = useState<"open" | "closed" | "all">("open");
  const [swap, setSwap] = useState<{
    from: string;
    give: string;
    to: string;
    kind: "cover" | "swap";
    take: string;
    reason: string;
  } | null>(null);
  const [leave, setLeave] = useState<{
    pid: string;
    type: string;
    from: string;
    to: string;
    reason: string;
  } | null>(null);
  const [person, setPerson] = useState<{
    name: string;
    cadre: string | null;
    places: PlaceId[];
    no: string;
    exp: string;
  } | null>(null);
  const [renew, setRenew] = useState<{ pid: string; val: string } | null>(null);
  const [deleg, setDeleg] = useState<{
    to: string;
    places: PlaceId[];
    until: string;
    publish: boolean;
  } | null>(null);

  const meP = X.people.find((p) => p.name === me);
  const byId = (id: string) => X.people.find((p) => p.id === id);
  const nm = (id: string) => byId(id)?.name ?? id;
  const places = ROSTER_PLACES.filter(
    (p) => p.dept === dept && (placeF === "all" || p.id === placeF),
  );
  const published = !!X.published[wk];
  const canEdit = (place: PlaceId): string | undefined => {
    if (dept === "wards") return "Each ward's in-charge makes its roster";
    if (published) return "Published: unpublish the week to change it";
    if (wk < 0) return "A past week cannot change";
    if (inCharge) return undefined;
    if (
      meP &&
      X.delegs.some((dg) => dg.to === meP.id && dg.places.includes(place) && dg.until >= TODAY)
    )
      return undefined;
    return IN_CHARGE_ONLY;
  };
  const cell = (sl: Slot) => X.roster[slotKey(sl.wk, sl.d, sl.place, sl.sh)] ?? [];
  const deptPeople = X.people.filter((p) => p.dept === dept);
  const days = Array.from({ length: 7 }, (_, d) => d);
  const weekLabel = `${fmtD(dateOf(wk, 0))} – ${fmtD(dateOf(wk, 6))} 2026`;

  // Checks across the shown week.
  const gaps: Slot[] = [];
  const breaks: { pid: string; d: number }[] = [];
  const clashes: { pid: string; sl: Slot }[] = [];
  for (const pl of ROSTER_PLACES.filter((p) => p.dept === dept))
    for (const d of days)
      for (const sh of pl.shifts) {
        const sl = { wk, d, place: pl.id, sh };
        const c = cell(sl);
        if (!c.length && dateOf(wk, d) >= TODAY) gaps.push(sl);
        for (const pid of c) {
          if (sh === "day") {
            const pd = prevDay(wk, d);
            if (
              ROSTER_PLACES.some((q) =>
                (X.roster[slotKey(pd.wk, pd.d, q.id, "night")] ?? []).includes(pid),
              )
            )
              breaks.push({ pid, d });
          }
          const date = dateOf(wk, d);
          if (
            X.leaves.some(
              (l) => l.pid === pid && l.status === "approved" && l.from <= date && l.to >= date,
            )
          )
            clashes.push({ pid, sl });
        }
      }

  const setCell = (x: SetupState, sl: Slot, ids: string[]) => {
    x.roster[slotKey(sl.wk, sl.d, sl.place, sl.sh)] = ids;
  };
  const fill = (x: SetupState, wkN: number, copyFrom?: number) => {
    let n = 0;
    for (const pl of ROSTER_PLACES.filter((p) => p.dept === "pharmacy"))
      for (let d = 0; d < 7; d++)
        for (const sh of pl.shifts) {
          const sl = { wk: wkN, d, place: pl.id, sh };
          if (dateOf(wkN, d) < TODAY) continue;
          if (copyFrom !== undefined) {
            setCell(x, sl, []);
            for (const pid of x.roster[slotKey(copyFrom, d, pl.id, sh)] ?? [])
              if (!blockOf(x, pid, sl)) {
                setCell(x, sl, [...(x.roster[slotKey(wkN, d, pl.id, sh)] ?? []), pid]);
                n++;
              }
            continue;
          }
          const want = wantOf(pl.id, sh);
          const load = (pid: string) =>
            Object.entries(x.roster).filter(([k, v]) => k.startsWith(`${wkN}|`) && v.includes(pid))
              .length;
          while ((x.roster[slotKey(wkN, d, pl.id, sh)] ?? []).length < want) {
            const best = x.people
              .filter((p) => p.dept === "pharmacy" && !blockOf(x, p.id, sl))
              .sort((a, b) => load(a.id) - load(b.id))[0];
            if (!best) break;
            setCell(x, sl, [...(x.roster[slotKey(wkN, d, pl.id, sh)] ?? []), best.id]);
            n++;
          }
        }
    return n;
  };

  const loadRows = X.people
    .filter((p) => p.dept === dept)
    .map((p) => {
      const c = { day: 0, night: 0, call: 0, wkend: 0 };
      for (const d of days)
        for (const pl of ROSTER_PLACES)
          for (const sh of pl.shifts)
            if (cell({ wk, d, place: pl.id, sh }).includes(p.id)) {
              c[sh === "day" ? "day" : sh === "night" ? "night" : "call"]++;
              if (d >= 5) c.wkend++;
            }
      return { p, ...c, total: c.day + c.night + c.call };
    })
    .filter((r) => r.total || dept === "pharmacy");

  const openRq = X.swaps.filter((r) => r.status === "colleague" || r.status === "incharge");
  const pendLeave = X.leaves.filter((l) => l.status === "pending").length;
  const rqList = X.swaps.filter((r) =>
    rqF === "open" ? openRq.includes(r) : rqF === "closed" ? !openRq.includes(r) : true,
  );
  const decide = (r: Swap, status: Swap["status"], line: string) => {
    up((x) => {
      const y = x.swaps.find((z) => z.id === r.id)!;
      y.status = status;
      y.log.push(`${line} ${STAMP}`);
      if (status === "approved") {
        const g = slotKey(r.give.wk, r.give.d, r.give.place, r.give.sh);
        x.roster[g] = (x.roster[g] ?? []).map((id) => (id === r.from ? r.to : id));
        if (r.take) {
          const t = slotKey(r.take.wk, r.take.d, r.take.place, r.take.sh);
          x.roster[t] = (x.roster[t] ?? []).map((id) => (id === r.to ? r.from : id));
        }
      }
    });
  };
  const futureShifts = (pid: string) => {
    const out: Slot[] = [];
    for (const w of [0, 1])
      for (let d = 0; d < 7; d++)
        for (const pl of ROSTER_PLACES)
          for (const sh of pl.shifts)
            if (dateOf(w, d) > TODAY && (X.roster[slotKey(w, d, pl.id, sh)] ?? []).includes(pid))
              out.push({ wk: w, d, place: pl.id, sh });
    return out;
  };
  const encode = (sl: Slot) => slotKey(sl.wk, sl.d, sl.place, sl.sh);
  const decode = (k: string): Slot => {
    const [w, d, place, sh] = k.split("|");
    return { wk: Number(w), d: Number(d), place: place as PlaceId, sh: sh as ShiftId };
  };

  const dayNow = ROSTER_PLACES.filter((p) => p.dept === "pharmacy" || p.id === "wardA").flatMap(
    (pl) =>
      (["day", "call"] as ShiftId[]).flatMap((sh) =>
        cell({ wk: 0, d: TODAY_D, place: pl.id, sh }).map((pid) => ({ pid, place: pl.id, sh })),
      ),
  );
  const signedIn = (name: string) => s.roster.find((r) => r.name === name);

  const personChip = (pid: string, sl: Slot) => {
    const p = byId(pid);
    const broke =
      breaks.some((b) => b.pid === pid && b.d === sl.d && sl.sh === "day") ||
      clashes.some((c) => c.pid === pid && encode(c.sl) === encode(sl));
    return (
      <button
        key={pid}
        type="button"
        onClick={() => setCard({ sl, pid })}
        aria-label={`${p?.name ?? pid}, ${slotWords(X, sl)}${broke ? ", breaks a roster rule" : ""}`}
        className={cx(
          "bg-tk-surface border-tk-line rounded-ctl hover:bg-tk-hover flex w-full min-w-0 items-center gap-1.5 border px-1.5 py-1 text-left",
          broke && "border-tk-ink-2 border-dashed",
          FOCUS,
        )}
      >
        <Avatar name={p?.name ?? "?"} size="s" />
        <span className="flex min-w-0 flex-col">
          <span className="text-cap text-tk-ink truncate font-medium">
            {p?.name.replace(/^Dr /, "Dr ").split(" ").slice(0, 2).join(" ")}
          </span>
          <span className="text-micro text-tk-ink-3 truncate">
            {broke ? "Rule break" : p?.cadre}
          </span>
        </span>
      </button>
    );
  };
  const addBtn = (sl: Slot, full: boolean) => {
    const why = canEdit(sl.place);
    if (why || full || dateOf(sl.wk, sl.d) < TODAY) return null;
    return (
      <button
        type="button"
        aria-label={`Assign someone to ${slotWords(X, sl)}`}
        onClick={() => {
          setPick(null);
          setAssign(sl);
        }}
        className={cx(
          "text-tk-ink-3 hover:text-tk-ink hover:bg-tk-hover rounded-ctl border-tk-line flex min-h-7 w-full items-center justify-center border border-dashed",
          FOCUS,
        )}
      >
        <PlusIcon className="size-3.5" aria-hidden />
      </button>
    );
  };

  return (
    <>
      <Panel
        title="On duty now"
        count={dayNow.length}
        aside={`${NOW.day}, ${NOW.time} · day shift 08:00–17:00, and who is on call`}
      >
        <ul className="divide-tk-line m-0 grid list-none gap-0 p-0 @3xl:grid-cols-2 @6xl:grid-cols-3">
          {dayNow.map(({ pid, place, sh }) => {
            const p = byId(pid)!;
            const r = signedIn(p.name);
            return (
              <li key={`${pid}${place}${sh}`} className="flex items-center gap-2.5 px-3 py-2">
                <span className="flex w-0 min-w-0 flex-1">
                  <Person
                    name={p.name}
                    more={`${p.cadre} · ${pname(X, place)} · ${SHIFT_WORD[sh]}`}
                  />
                </span>
                {r ? (
                  <Tag state={r.signedIn ? "live" : "todo"}>
                    {r.signedIn ? "Signed in" : "Not signed in"}
                  </Tag>
                ) : sh === "call" ? (
                  <Label>By phone</Label>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Panel>

      <Chips
        label="People and roster views"
        value={sub}
        onChange={setSub}
        items={[
          { value: "roster", label: "Roster" },
          { value: "requests", label: "Requests", n: openRq.length + pendLeave || undefined },
          { value: "people", label: "People and prescribers" },
          { value: "reminders", label: "Reminders" },
        ]}
      />

      {sub === "roster" ? (
        <>
          <Panel
            title="Roster"
            aside={
              dept === "wards"
                ? "View only. Doctors' and nurses' rosters are made by each ward's in-charge."
                : "Witness pickers and handover only offer people on duty."
            }
            actions={
              <Segments
                label="Department"
                value={dept}
                onChange={(v) => {
                  setDept(v);
                  setPlaceF("all");
                }}
                options={[
                  { value: "pharmacy", label: "Pharmacy" },
                  { value: "wards", label: "Wards" },
                ]}
              />
            }
          >
            <div className="flex flex-col gap-2 py-2">
              <div className="flex flex-wrap items-center gap-2 px-3">
                <IconButton
                  label="Previous week"
                  size="s"
                  disabledReason={wk <= -1 ? "No earlier week in the preview" : undefined}
                  onClick={() => setWk(wk - 1)}
                >
                  <ChevronLeftIcon className="size-4" aria-hidden />
                </IconButton>
                <span className={cx("text-ui text-tk-ink font-medium", NUM)}>{weekLabel}</span>
                <IconButton
                  label="Next week"
                  size="s"
                  disabledReason={wk >= 1 ? "No later week in the preview" : undefined}
                  onClick={() => setWk(wk + 1)}
                >
                  <ChevronRightIcon className="size-4" aria-hidden />
                </IconButton>
                <Button
                  size="s"
                  tone="ghost"
                  onClick={() => {
                    setWk(0);
                    setDay(TODAY_D);
                  }}
                >
                  Today
                </Button>
                <Select
                  aria-label="Show place"
                  value={placeF}
                  onChange={(e) => setPlaceF(e.target.value)}
                  className="w-44"
                >
                  <option value="all">All places</option>
                  {ROSTER_PLACES.filter((p) => p.dept === dept).map((p) => (
                    <option key={p.id} value={p.id}>
                      {pname(X, p.id)}
                    </option>
                  ))}
                </Select>
                {dept === "pharmacy" ? (
                  <span className="ml-auto flex flex-wrap items-center gap-1.5">
                    <Tag state={published ? "done" : "todo"}>
                      {published ? "Published" : "Draft"}
                    </Tag>
                    <Button
                      size="s"
                      disabledReason={published || wk < 0 ? "Only a draft week takes copies" : lock}
                      onClick={() => {
                        let n = 0;
                        up((x) => {
                          n = fill(x, wk, wk - 1);
                        });
                        say(
                          `Copied last week: ${plural(n, "shift")} placed where the rules allow.`,
                        );
                      }}
                    >
                      Copy last week
                    </Button>
                    <Button
                      size="s"
                      disabledReason={
                        published || wk < 0 ? "Only a draft week can be filled" : lock
                      }
                      onClick={() => {
                        up((x) => {
                          fill(x, wk);
                        });
                        say("Gaps filled with the best fit, following the rules.");
                      }}
                    >
                      Fill gaps
                    </Button>
                    <Button
                      size="s"
                      tone={published ? "secondary" : "primary"}
                      disabledReason={wk < 0 ? "A past week stays published" : lock}
                      onClick={() => {
                        up((x) => {
                          x.published[wk] = !published;
                        });
                        say(
                          published
                            ? "Week unlocked for changes. The unlock is logged."
                            : "Week published. Everyone rostered gets an SMS the evening before.",
                        );
                      }}
                    >
                      {published ? "Unpublish" : "Publish the week"}
                    </Button>
                  </span>
                ) : null}
              </div>
              {dept === "pharmacy" ? (
                <div className="border-tk-line flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t px-3 pt-2">
                  <span className="text-cap text-tk-ink-3">Made by</span>
                  <span className="text-ui text-tk-ink flex items-center gap-1.5">
                    <Person name="Edward Byaruhanga" more="Pharmacy in-charge" />
                  </span>
                  {X.delegs.map((dg) => (
                    <span
                      key={dg.id}
                      className="text-ui text-tk-ink flex flex-wrap items-center gap-1.5"
                    >
                      <span className="text-cap text-tk-ink-3">handed to</span>
                      <Person name={nm(dg.to)} />
                      <span className="text-cap text-tk-ink-3">
                        · {dg.places.map((p) => pname(X, p)).join(", ")} until {fmtD(dg.until)},{" "}
                        {dg.publish ? "with publishing" : "without publishing"}
                      </span>
                      <Button
                        size="s"
                        tone="link"
                        disabledReason={lock}
                        onClick={() => {
                          up((x) => {
                            x.delegs = x.delegs.filter((z) => z.id !== dg.id);
                            x.delegLog.unshift(
                              `11 Dec 2026 · ${me} took the duty back from ${nm(dg.to)}`,
                            );
                          });
                          say("Duty taken back.");
                        }}
                      >
                        Take back
                      </Button>
                    </span>
                  ))}
                  <span className="ml-auto">
                    <Button
                      size="s"
                      tone="ghost"
                      disabledReason={lock}
                      onClick={() =>
                        setDeleg({ to: "", places: ["disp"], until: "2026-12-31", publish: false })
                      }
                    >
                      Hand over this duty
                    </Button>
                  </span>
                </div>
              ) : null}
              <div className="border-tk-line flex flex-wrap items-center gap-2 border-t px-3 pt-2">
                <RuleChips ids={["roster", "swap", "cd"]} openRules={openRules} />
              </div>
              <p role="status" className="text-cap text-tk-ink-2 m-0 px-3">
                {gaps.length || breaks.length || clashes.length
                  ? [
                      gaps.length ? `${plural(gaps.length, "shift")} with nobody` : "",
                      breaks.length
                        ? `${plural(breaks.length, "rest-rule break")}: ${breaks.map((b) => `${nm(b.pid)} on ${DOW[(b.d + 1) % 7]}`).join(", ")}`
                        : "",
                      clashes.length ? `${plural(clashes.length, "shift")} on approved leave` : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : "Every shift this week is covered and the rest rules hold."}
              </p>
            </div>

            {/* Week grid: wide containers. */}
            <div className="hidden overflow-x-auto @3xl:block">
              <table className="w-full min-w-[56rem] table-fixed border-collapse">
                <caption className="sr-only">Roster, {weekLabel}</caption>
                <thead className="border-tk-line border-y">
                  <tr>
                    <th scope="col" className={cx(TH, "w-32 text-left")}>
                      <span className="sr-only">Shift</span>
                    </th>
                    {days.map((d) => {
                      const date = dateOf(wk, d);
                      const g = gaps.filter((x) => x.d === d).length;
                      return (
                        <th
                          key={d}
                          scope="col"
                          className={cx(TH, "text-left", date === TODAY && "bg-tk-sunk")}
                        >
                          <span className="flex flex-col">
                            <span
                              className={cx(
                                "text-ui",
                                date === TODAY ? "text-tk-ink font-semibold" : "text-tk-ink-2",
                              )}
                            >
                              {DOW[(d + 1) % 7]} {dOf(date).getUTCDate()}
                            </span>
                            <span className="text-micro text-tk-ink-3">
                              {g ? `${g} empty` : date === TODAY ? "Today" : " "}
                            </span>
                          </span>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-tk-line border-b">
                    <th
                      scope="row"
                      className="text-cap text-tk-ink-3 px-3 py-1.5 text-left font-medium"
                    >
                      Leave and off
                    </th>
                    {days.map((d) => {
                      const date = dateOf(wk, d);
                      const on = X.leaves.filter(
                        (l) =>
                          l.status !== "declined" &&
                          l.from <= date &&
                          l.to >= date &&
                          byId(l.pid)?.dept === dept,
                      );
                      return (
                        <td
                          key={d}
                          className={cx("px-1.5 py-1 align-top", date === TODAY && "bg-tk-sunk")}
                        >
                          <span className="flex flex-wrap gap-1">
                            {on.map((l) => (
                              <Tag key={l.id} state={l.status === "approved" ? "done" : "todo"}>
                                {nm(l.pid).split(" ")[0]} ·{" "}
                                {l.status === "approved" ? "off" : "asked"}
                              </Tag>
                            ))}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                  {places.map((pl) => (
                    <Fragment key={pl.id}>
                      <tr className="border-tk-line border-b">
                        <th
                          scope="colgroup"
                          colSpan={8}
                          className="text-ui text-tk-ink bg-tk-sunk px-3 py-1 text-left font-semibold"
                        >
                          {pname(X, pl.id)}
                        </th>
                      </tr>
                      {pl.shifts.map((sh) => {
                        const info = SHIFTS.find((x) => x.id === sh)!;
                        return (
                          <tr key={sh} className="border-tk-line border-b">
                            <th scope="row" className="px-3 py-1.5 text-left align-top">
                              <span className="flex flex-col">
                                <span className="text-ui text-tk-ink font-medium">
                                  {info.label}
                                </span>
                                <span className={cx("text-micro text-tk-ink-3", NUM)}>
                                  {info.time}
                                </span>
                              </span>
                            </th>
                            {days.map((d) => {
                              const sl = { wk, d, place: pl.id, sh };
                              const c = cell(sl);
                              const date = dateOf(wk, d);
                              return (
                                <td
                                  key={d}
                                  className={cx(
                                    "px-1.5 py-1 align-top",
                                    date === TODAY && "bg-tk-sunk",
                                  )}
                                >
                                  <span className="flex flex-col gap-1">
                                    {c.map((pid) => personChip(pid, sl))}
                                    {!c.length && date >= TODAY ? (
                                      <span className="text-micro text-tk-ink-2 font-medium">
                                        Nobody yet
                                      </span>
                                    ) : null}
                                    {addBtn(sl, c.length >= wantOf(pl.id, sh))}
                                  </span>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Day list: narrow containers. */}
            <div className="flex flex-col gap-2 pb-2 @3xl:hidden">
              <div role="group" aria-label="Day" className="grid grid-cols-7 gap-1 px-3">
                {days.map((d) => {
                  const date = dateOf(wk, d);
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={day === d}
                      onClick={() => setDay(d)}
                      className={cx(
                        "rounded-ctl flex flex-col items-center py-1",
                        day === d
                          ? "bg-tk-sunk text-tk-ink font-medium"
                          : "text-tk-ink-2 hover:bg-tk-hover",
                        FOCUS,
                      )}
                    >
                      <span className="text-micro">{DOW[(d + 1) % 7]}</span>
                      <span className={cx("text-ui", NUM)}>{dOf(date).getUTCDate()}</span>
                    </button>
                  );
                })}
              </div>
              {places.map((pl) => (
                <section
                  key={pl.id}
                  aria-label={pname(X, pl.id)}
                  className="border-tk-line border-t"
                >
                  <h3 className="text-ui text-tk-ink bg-tk-sunk m-0 px-3 py-1 font-semibold">
                    {pname(X, pl.id)}
                  </h3>
                  {pl.shifts.map((sh) => {
                    const sl = { wk, d: day, place: pl.id, sh };
                    const c = cell(sl);
                    return (
                      <div
                        key={sh}
                        className="border-tk-line flex flex-col gap-1 border-b px-3 py-1.5 last:border-b-0"
                      >
                        <span className="text-cap text-tk-ink-2 font-medium">
                          {SHIFT_WORD[sh]}{" "}
                          <span className={cx("text-tk-ink-3 font-normal", NUM)}>
                            {SHIFTS.find((x) => x.id === sh)!.time}
                          </span>
                        </span>
                        <span className="grid gap-1 @md:grid-cols-2">
                          {c.map((pid) => personChip(pid, sl))}
                          {!c.length ? (
                            <span className="text-cap text-tk-ink-2">Nobody yet</span>
                          ) : null}
                          {addBtn(sl, c.length >= wantOf(pl.id, sh))}
                        </span>
                      </div>
                    );
                  })}
                </section>
              ))}
            </div>
          </Panel>
          <Panel
            title="Who carries the load"
            aside={`${weekLabel}, ${dept === "pharmacy" ? "pharmacy" : "wards"}`}
          >
            <Tbl
              label="Shifts per person this week"
              head={["Person", "Day", "Night", "On call", "Weekend", "Total"]}
              right={[1, 2, 3, 4, 5]}
              rows={loadRows
                .sort((a, b) => b.total - a.total)
                .map((r) => ({
                  key: r.p.id,
                  cells: [
                    <Person key="n" name={r.p.name} more={r.p.cadre} />,
                    r.day,
                    r.night,
                    r.call,
                    r.wkend,
                    <span key="t" className="flex items-center justify-end gap-2">
                      <Bar part={r.total / 7} label={`${r.total} shifts`} />
                      <b className="text-tk-ink font-medium">{r.total}</b>
                    </span>,
                  ],
                }))}
            />
          </Panel>
          {X.delegLog.length ? (
            <Panel title="Roster duty log" count={X.delegLog.length}>
              <Lines label="Roster duty log">
                {X.delegLog.map((l) => (
                  <Line key={l} title={l} />
                ))}
              </Lines>
            </Panel>
          ) : null}
        </>
      ) : null}

      {sub === "requests" ? (
        <div className="grid items-start gap-4 @5xl:grid-cols-2">
          <Panel
            title="Swap requests"
            count={openRq.length || undefined}
            aside="Colleague accepts, then the in-charge approves"
            actions={
              <>
                <Chips
                  label="Show requests"
                  value={rqF}
                  onChange={setRqF}
                  items={[
                    { value: "open", label: "Open", n: openRq.length },
                    { value: "closed", label: "Closed", n: X.swaps.length - openRq.length },
                    { value: "all", label: "All", n: X.swaps.length },
                  ]}
                />
                <Button
                  size="s"
                  onClick={() =>
                    setSwap({
                      from: meP?.dept === "pharmacy" ? meP.id : "",
                      give: "",
                      to: "",
                      kind: "cover",
                      take: "",
                      reason: "",
                    })
                  }
                >
                  Ask for a swap
                </Button>
              </>
            }
          >
            {rqList.length ? (
              <Lines label="Swap requests">
                {rqList.map((r) => {
                  const clash =
                    r.status === "incharge" ? blockOf(X, r.to, r.give, r.take) : undefined;
                  const st = r.status;
                  return (
                    <Line
                      key={r.id}
                      lead={<Avatar name={nm(r.from)} size="m" />}
                      title={`${nm(r.from)} asks ${nm(r.to)} to ${r.kind === "swap" ? "swap" : "cover"}`}
                      note={
                        <span className="flex flex-col gap-0.5">
                          <span>
                            {slotWords(X, r.give)}
                            {r.take ? ` ⇄ ${slotWords(X, r.take)}` : ""}
                          </span>
                          {r.reason ? <span>&ldquo;{r.reason}&rdquo;</span> : null}
                          {r.note ? <span>Answer: &ldquo;{r.note}&rdquo;</span> : null}
                          {clash ? (
                            <span className="text-tk-ink font-medium">
                              Before approving: {nm(r.to)} · {clash.toLowerCase()}
                            </span>
                          ) : null}
                          <span>{r.log.join(" · ")}</span>
                        </span>
                      }
                      tags={
                        <>
                          <Tag state="done">Asked</Tag>
                          <Tag
                            state={
                              st === "colleague" ? "todo" : st === "declined" ? "todo" : "done"
                            }
                          >
                            {st === "declined"
                              ? "Colleague declined"
                              : st === "colleague"
                                ? "Colleague to answer"
                                : "Colleague accepted"}
                          </Tag>
                          <Tag
                            state={
                              st === "approved" ? "done" : st === "incharge" ? "doing" : "todo"
                            }
                          >
                            {st === "approved"
                              ? "Approved"
                              : st === "turned_down"
                                ? "Turned down"
                                : st === "withdrawn"
                                  ? "Withdrawn"
                                  : "In-charge to approve"}
                          </Tag>
                        </>
                      }
                      action={
                        st === "colleague" ? (
                          <>
                            <Button
                              size="s"
                              tone="primary"
                              onClick={() => {
                                decide(r, "incharge", `${nm(r.to)} accepted`);
                                say("Accepted. It goes to the in-charge.");
                              }}
                            >
                              Accept as {nm(r.to).split(" ")[0]}
                            </Button>
                            <Button
                              size="s"
                              tone="ghost"
                              onClick={() => {
                                decide(r, "declined", `${nm(r.to)} declined`);
                                say("Declined.");
                              }}
                            >
                              Decline
                            </Button>
                          </>
                        ) : st === "incharge" ? (
                          <>
                            <Button
                              size="s"
                              tone="primary"
                              disabledReason={lock ?? (clash ? `${nm(r.to)}: ${clash}` : undefined)}
                              onClick={() => {
                                decide(r, "approved", `${me} approved`);
                                say("Approved. The roster changed and both get an SMS.");
                              }}
                            >
                              Approve
                            </Button>
                            <Button
                              size="s"
                              tone="ghost"
                              disabledReason={lock}
                              onClick={() => {
                                decide(r, "turned_down", `${me} turned it down`);
                                say("Turned down.");
                              }}
                            >
                              Turn down
                            </Button>
                          </>
                        ) : undefined
                      }
                    />
                  );
                })}
              </Lines>
            ) : (
              <Quiet>{rqF === "open" ? "No open requests." : "Nothing here."}</Quiet>
            )}
          </Panel>
          <Panel
            title="Leave and days off"
            count={X.leaves.filter((l) => l.status === "pending").length || undefined}
            aside="The in-charge approves; those shifts are freed"
            actions={
              <Button
                size="s"
                onClick={() =>
                  setLeave({
                    pid: meP?.dept === "pharmacy" ? meP.id : "",
                    type: "Annual leave",
                    from: addDays(TODAY, 7),
                    to: addDays(TODAY, 7),
                    reason: "",
                  })
                }
              >
                Ask for leave or a day off
              </Button>
            }
          >
            <Lines label="Leave">
              {X.leaves.map((l) => {
                const onShifts: Slot[] = [];
                for (const w of [-1, 0, 1])
                  for (let d = 0; d < 7; d++) {
                    const date = dateOf(w, d);
                    if (date < l.from || date > l.to) continue;
                    for (const pl of ROSTER_PLACES)
                      for (const sh of pl.shifts)
                        if ((X.roster[slotKey(w, d, pl.id, sh)] ?? []).includes(l.pid))
                          onShifts.push({ wk: w, d, place: pl.id, sh });
                  }
                return (
                  <Line
                    key={l.id}
                    lead={<Avatar name={nm(l.pid)} size="m" />}
                    title={`${nm(l.pid)} · ${l.type}`}
                    note={
                      <span className="flex flex-col gap-0.5">
                        <span>
                          {l.from === l.to ? fmtD(l.from) : `${fmtD(l.from)} to ${fmtD(l.to)}`}
                        </span>
                        {l.reason ? <span>&ldquo;{l.reason}&rdquo;</span> : null}
                        {l.status === "pending" && onShifts.length ? (
                          <span className="text-tk-ink font-medium">
                            Rostered on {plural(onShifts.length, "shift")} then; approving frees
                            them.
                          </span>
                        ) : null}
                        <span>{l.log.join(" · ")}</span>
                      </span>
                    }
                    tags={
                      <Tag
                        state={
                          l.status === "approved"
                            ? "done"
                            : l.status === "pending"
                              ? "doing"
                              : "todo"
                        }
                      >
                        {l.status === "approved"
                          ? "Approved"
                          : l.status === "pending"
                            ? "Waiting"
                            : "Declined"}
                      </Tag>
                    }
                    action={
                      l.status === "pending" ? (
                        <>
                          <Button
                            size="s"
                            tone="primary"
                            disabledReason={lock}
                            onClick={() => {
                              up((x) => {
                                const y = x.leaves.find((z) => z.id === l.id)!;
                                y.status = "approved";
                                y.log.push(`${me} approved ${STAMP}`);
                                for (const sl of onShifts) {
                                  const k = encode(sl);
                                  x.roster[k] = (x.roster[k] ?? []).filter((id) => id !== l.pid);
                                }
                              });
                              say(
                                onShifts.length
                                  ? `Approved. ${plural(onShifts.length, "shift")} freed: fill them on the roster.`
                                  : "Approved.",
                              );
                            }}
                          >
                            Approve
                          </Button>
                          <Button
                            size="s"
                            tone="ghost"
                            disabledReason={lock}
                            onClick={() => {
                              up((x) => {
                                const y = x.leaves.find((z) => z.id === l.id)!;
                                y.status = "declined";
                                y.log.push(`${me} declined ${STAMP}`);
                              });
                              say("Declined.");
                            }}
                          >
                            Decline
                          </Button>
                        </>
                      ) : undefined
                    }
                  />
                );
              })}
            </Lines>
          </Panel>
        </div>
      ) : null}

      {sub === "people" ? (
        <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Panel
            title="People"
            count={deptPeople.length}
            aside={
              dept === "pharmacy"
                ? "Pharmacy staff who can be rostered, and where."
                : "Ward staff, from each ward's roster."
            }
            actions={
              <Button
                size="s"
                disabledReason={dept === "wards" ? "Ward staff are added by each ward" : lock}
                onClick={() => setPerson({ name: "", cadre: null, places: [], no: "", exp: "" })}
              >
                Add a person
              </Button>
            }
          >
            <Lines label="People">
              {deptPeople.map((p) => {
                const exp = p.lic?.exp;
                const left = exp ? between(TODAY, exp) : null;
                return (
                  <Line
                    key={p.id}
                    lead={<Avatar name={p.name} size="m" />}
                    title={p.name}
                    note={
                      <span className="flex flex-col gap-0.5">
                        <span>
                          {p.cadre} · {p.places.map((x) => pname(X, x)).join(", ")}
                        </span>
                        {p.lic ? (
                          <span className={NUM}>
                            {p.lic.no} · {p.lic.body} · {left! < 0 ? "expired" : "expires"}{" "}
                            {fmtD(p.lic.exp)} {p.lic.exp.slice(0, 4)}
                          </span>
                        ) : null}
                        {renew?.pid === p.id ? (
                          <span className="flex flex-wrap items-end gap-2 pt-1">
                            <label className="text-cap text-tk-ink-2 flex flex-col gap-1 font-medium">
                              New expiry
                              <Input
                                type="date"
                                value={renew.val}
                                onChange={(e) => setRenew({ pid: p.id, val: e.target.value })}
                              />
                            </label>
                            <Button
                              size="s"
                              tone="primary"
                              disabledReason={
                                renew.val > TODAY ? undefined : "Choose a date after today"
                              }
                              onClick={() => {
                                up((x) => {
                                  x.people.find((z) => z.id === p.id)!.lic!.exp = renew.val;
                                });
                                say(`Renewal recorded for ${p.name}.`);
                                setRenew(null);
                              }}
                            >
                              Save
                            </Button>
                            <Button size="s" tone="ghost" onClick={() => setRenew(null)}>
                              Cancel
                            </Button>
                          </span>
                        ) : null}
                      </span>
                    }
                    tags={
                      <>
                        {left != null ? (
                          <Tag state={left < 0 ? "todo" : left <= 30 ? "doing" : "done"}>
                            {left < 0
                              ? "Licence expired"
                              : left <= 30
                                ? `Licence: ${plural(left, "day")} left`
                                : "Licence current"}
                          </Tag>
                        ) : null}
                        <Label>{p.witness ? "May witness" : "Cannot witness"}</Label>
                      </>
                    }
                    action={
                      p.lic && left! <= 30 && renew?.pid !== p.id ? (
                        <Button
                          size="s"
                          disabledReason={lock}
                          onClick={() => setRenew({ pid: p.id, val: addDays(p.lic!.exp, 365) })}
                        >
                          Record renewal
                        </Button>
                      ) : undefined
                    }
                  />
                );
              })}
            </Lines>
          </Panel>
          <Panel
            title="Prescribers"
            count={X.prescribers.length}
            aside="Changes are confirmed by the medical superintendent"
          >
            <Lines label="Prescribers">
              {X.prescribers.map((p, i) => (
                <li key={p.name} className="flex flex-col gap-2 px-3 py-2.5">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="flex w-0 min-w-0 flex-1">
                      <Person name={p.name} more={p.cadre} />
                    </span>
                    {p.pending ? (
                      <>
                        <Tag state="doing">Waiting for the medical superintendent</Tag>
                        <Button
                          size="s"
                          onClick={() => {
                            up((x) => void (x.prescribers[i]!.pending = false));
                            say("Confirmed by the medical superintendent.");
                          }}
                        >
                          Demo: confirm
                        </Button>
                      </>
                    ) : null}
                  </span>
                  <Checkbox
                    label="May prescribe controlled drugs"
                    checked={p.cd}
                    disabledReason={lock}
                    onChange={(e) => {
                      const on = e.target.checked;
                      up((x) => {
                        const y = x.prescribers[i]!;
                        y.cd = on;
                        y.pending = true;
                      });
                    }}
                  />
                  {p.cd ? (
                    <TextField
                      label="Limited to"
                      hint="Blank means every controlled drug."
                      value={p.limit}
                      onChange={(v) =>
                        up((x) => {
                          const y = x.prescribers[i]!;
                          y.limit = v;
                          y.pending = true;
                        })
                      }
                      placeholder="All controlled drugs"
                    />
                  ) : null}
                </li>
              ))}
            </Lines>
            <div className="border-tk-line flex flex-col gap-1 border-t px-3 py-2">
              <span className="text-cap text-tk-ink-2 font-medium">Who may witness</span>
              <span className="text-cap text-tk-ink-3">
                From the signed rules Controlled drugs › Witness on a ward and Witness in the
                pharmacy. The witness approves on their own device. The list itself is not shown in
                this preview.
              </span>
            </div>
          </Panel>
        </div>
      ) : null}

      {sub === "reminders" ? (
        <Panel
          title="Reminders"
          aside="Sent by SMS through Messages."
          actions={
            <Button size="s" tone="ghost" onClick={() => toTab("messages")}>
              Edit wording and Luganda
            </Button>
          }
        >
          <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
            {(
              [
                ["eve", "Shift tomorrow", "To everyone rostered, the evening before"],
                ["change", "Shift changed", "When a published shift changes"],
                ["unpub", "Next week not published", "To the in-charge, on Thursday"],
                ["lic", "Licence expiring", "To the person and the in-charge, before it expires"],
              ] as const
            ).map(([k, t, sub]) => (
              <li key={k} className="flex items-center gap-3 px-3 py-2">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-ui text-tk-ink font-medium">{t}</span>
                  <span className="text-cap text-tk-ink-3">{sub}</span>
                </span>
                <Switch
                  label={t}
                  hideLabel
                  checked={X.reminders[k]}
                  disabledReason={lock}
                  onChange={(on) => up((x) => void (x.reminders[k] = on))}
                />
              </li>
            ))}
            <li className="flex flex-wrap items-center gap-3 px-3 py-2">
              <label className="text-ui text-tk-ink flex items-center gap-2">
                Evening reminder at
                <Select
                  value={X.remTime}
                  disabledReason={lock}
                  onChange={(e) => {
                    const v = e.target.value;
                    up((x) => void (x.remTime = v));
                  }}
                  className="w-24"
                >
                  {["17:00", "18:00", "19:00", "20:00"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </Select>
              </label>
            </li>
            <li className="flex flex-col gap-1 px-3 py-2">
              <span className="text-cap text-tk-ink-3">Example SMS, sent at {X.remTime}</span>
              <span className="text-ui text-tk-ink bg-tk-sunk rounded-ctl px-2.5 py-1.5">
                MedSync: Hello Joan, you are on Day shift tomorrow, Sat 12 Dec, at Dispensary,
                08:00–17:00.
              </span>
            </li>
          </ul>
        </Panel>
      ) : null}

      {/* Assign */}
      <FormDialog
        open={!!assign}
        onClose={() => setAssign(null)}
        title={assign ? `Assign · ${slotWords(X, assign)}` : ""}
        description="Only people listed at this place show. Anyone the rules hold back says why."
        submit="Assign"
        missing={pick ? undefined : "Choose a person"}
        onSubmit={() => {
          const sl = assign!;
          up((x) => {
            setCell(x, sl, [...(x.roster[encode(sl)] ?? []), pick!]);
          });
          say(`${nm(pick!)} assigned.`);
          setAssign(null);
        }}
      >
        {assign ? (
          <>
            <RadioGroup
              label="Person"
              value={pick}
              onChange={setPick}
              options={X.people
                .filter((p) => p.places.includes(assign.place))
                .map((p) => {
                  const why = blockOf(X, p.id, assign);
                  let n = 0;
                  for (let d = 0; d < 7; d++)
                    for (const pl of ROSTER_PLACES)
                      for (const sh of pl.shifts)
                        if (cell({ wk: assign.wk, d, place: pl.id, sh }).includes(p.id)) n++;
                  return {
                    value: p.id,
                    label: p.name,
                    note: `${p.cadre} · ${plural(n, "shift")} this week`,
                    disabledReason: why,
                  };
                })}
            />
            {X.people.every((p) => !p.places.includes(assign.place) || blockOf(X, p.id, assign)) ? (
              <Quiet>
                Nobody listed here is free for this shift. Ask a colleague to swap, or add a person
                to this place under People.
              </Quiet>
            ) : null}
          </>
        ) : null}
      </FormDialog>

      {/* A person on a shift */}
      <FormDialog
        open={!!card}
        onClose={() => setCard(null)}
        title={card ? nm(card.pid) : ""}
        description={card ? `${byId(card.pid)?.cadre} · ${slotWords(X, card.sl)}` : undefined}
        extra={
          card ? (
            <Button
              disabledReason={
                canEdit(card.sl.place) ??
                (dateOf(card.sl.wk, card.sl.d) < TODAY ? "A past shift cannot change" : undefined)
              }
              onClick={() => {
                const c = card;
                up((x) => {
                  setCell(
                    x,
                    c.sl,
                    (x.roster[encode(c.sl)] ?? []).filter((id) => id !== c.pid),
                  );
                });
                say(`${nm(c.pid)} taken off the shift.`);
                setCard(null);
              }}
            >
              Take off this shift
            </Button>
          ) : null
        }
      >
        {card ? (
          <>
            <Inset>
              <span className="flex items-center gap-2">
                <Avatar name={nm(card.pid)} size="l" />
                <span className="flex flex-col">
                  <span className="font-medium">{nm(card.pid)}</span>
                  <span className="text-cap text-tk-ink-2">
                    {byId(card.pid)
                      ?.places.map((x) => pname(X, x))
                      .join(", ")}
                  </span>
                </span>
              </span>
            </Inset>
            {breaks.some((b) => b.pid === card.pid && b.d === card.sl.d && card.sl.sh === "day") ? (
              <p className="text-ui text-tk-ink m-0 font-medium">
                Breaks the rest rule: on the night shift before this day shift.
              </p>
            ) : null}
            {clashes.some((c) => c.pid === card.pid && encode(c.sl) === encode(card.sl)) ? (
              <p className="text-ui text-tk-ink m-0 font-medium">On approved leave that day.</p>
            ) : null}
            {signedIn(nm(card.pid)) ? (
              <p className="text-cap text-tk-ink-2 m-0">
                Today:{" "}
                {signedIn(nm(card.pid))!.signedIn
                  ? "signed in on the pharmacy device"
                  : "not signed in yet"}
                .
              </p>
            ) : null}
            {dept === "wards" ? (
              <p className="text-cap text-tk-ink-3 m-0">
                This ward&rsquo;s roster is made by its in-charge; contact them to change it.
              </p>
            ) : null}
          </>
        ) : null}
      </FormDialog>

      {/* Ask for a swap */}
      <FormDialog
        open={!!swap}
        onClose={() => setSwap(null)}
        title="Ask for a swap or cover"
        description="Your colleague accepts first, then the in-charge approves. Nothing changes until then."
        submit="Send the request"
        missing={
          !swap?.from
            ? "Choose who is asking"
            : !swap.give
              ? "Choose the shift"
              : !swap.to
                ? "Choose a colleague"
                : swap.kind === "swap" && !swap.take
                  ? "Choose their shift to take"
                  : undefined
        }
        onSubmit={() => {
          const v = swap!;
          up((x) => {
            x.swaps.unshift({
              id: `r${Date.now()}`,
              from: v.from,
              to: v.to,
              kind: v.kind,
              give: decode(v.give),
              take: v.kind === "swap" ? decode(v.take) : undefined,
              reason: v.reason.trim(),
              status: "colleague",
              log: [`Asked ${STAMP}`],
            });
          });
          say(`Sent to ${nm(v.to)}.`);
          setSwap(null);
        }}
      >
        {swap ? (
          <>
            <PickField
              label="Who is asking"
              value={swap.from}
              placeholder="Choose"
              onChange={(v) => setSwap({ ...swap, from: v, give: "", to: "", take: "" })}
              options={X.people
                .filter((p) => p.dept === "pharmacy")
                .map((p) => ({ value: p.id, label: p.name }))}
            />
            <PickField
              label="The shift"
              value={swap.give}
              placeholder={
                swap.from && !futureShifts(swap.from).length ? "No coming shifts" : "Choose"
              }
              onChange={(v) => setSwap({ ...swap, give: v, to: "", take: "" })}
              options={
                swap.from
                  ? futureShifts(swap.from).map((sl) => ({
                      value: encode(sl),
                      label: slotWords(X, sl),
                    }))
                  : []
              }
            />
            <Segments
              label="Kind"
              value={swap.kind}
              onChange={(k) => setSwap({ ...swap, kind: k, take: "" })}
              options={[
                { value: "cover", label: "Cover my shift" },
                { value: "swap", label: "Swap shifts" },
              ]}
            />
            <PickField
              label="Colleague"
              value={swap.to}
              placeholder="Choose"
              onChange={(v) => setSwap({ ...swap, to: v, take: "" })}
              options={
                swap.give
                  ? X.people
                      .filter(
                        (p) => p.id !== swap.from && p.places.includes(decode(swap.give).place),
                      )
                      .map((p) => {
                        const why = blockOf(X, p.id, decode(swap.give));
                        return {
                          value: p.id,
                          label: why ? `${p.name} (${why.toLowerCase()})` : p.name,
                        };
                      })
                  : []
              }
            />
            {swap.kind === "swap" ? (
              <PickField
                label="Their shift you take"
                value={swap.take}
                placeholder="Choose"
                onChange={(v) => setSwap({ ...swap, take: v })}
                options={
                  swap.to
                    ? futureShifts(swap.to).map((sl) => ({
                        value: encode(sl),
                        label: slotWords(X, sl),
                      }))
                    : []
                }
              />
            ) : null}
            <TextField
              label="Why"
              optional
              value={swap.reason}
              onChange={(v) => setSwap({ ...swap, reason: v })}
            />
          </>
        ) : null}
      </FormDialog>

      {/* Ask for leave */}
      <FormDialog
        open={!!leave}
        onClose={() => setLeave(null)}
        title="Ask for leave or a day off"
        description="The in-charge approves. Ask at least the signed notice ahead, except for sick leave."
        submit="Send the request"
        missing={
          !leave?.pid
            ? "Choose who"
            : !leave.from || !leave.to || leave.to < leave.from
              ? "Choose the dates"
              : undefined
        }
        onSubmit={() => {
          const v = leave!;
          up((x) => {
            x.leaves.unshift({
              id: `l${Date.now()}`,
              pid: v.pid,
              type: v.type,
              from: v.from,
              to: v.to,
              status: "pending",
              reason: v.reason.trim(),
              log: [`Asked ${STAMP}`],
            } satisfies Leave);
          });
          say("Sent to the in-charge.");
          setLeave(null);
        }}
      >
        {leave ? (
          <>
            <PickField
              label="Who"
              value={leave.pid}
              placeholder="Choose"
              onChange={(v) => setLeave({ ...leave, pid: v })}
              options={X.people
                .filter((p) => p.dept === "pharmacy")
                .map((p) => ({ value: p.id, label: p.name }))}
            />
            <RadioGroup
              label="Kind"
              value={leave.type}
              onChange={(v) => setLeave({ ...leave, type: v })}
              options={[
                "Annual leave",
                "Sick leave",
                "Study leave",
                "Day off",
                "Compassionate leave",
              ].map((t) => ({ value: t, label: t }))}
            />
            <div className="grid gap-3 @md:grid-cols-2">
              <label className="text-cap text-tk-ink-2 flex flex-col gap-1 font-medium">
                From
                <Input
                  type="date"
                  value={leave.from}
                  onChange={(e) => setLeave({ ...leave, from: e.target.value })}
                />
              </label>
              <label className="text-cap text-tk-ink-2 flex flex-col gap-1 font-medium">
                To
                <Input
                  type="date"
                  value={leave.to}
                  onChange={(e) => setLeave({ ...leave, to: e.target.value })}
                />
              </label>
            </div>
            <TextField
              label="Why"
              optional
              value={leave.reason}
              onChange={(v) => setLeave({ ...leave, reason: v })}
            />
          </>
        ) : null}
      </FormDialog>

      {/* Add a person */}
      <FormDialog
        open={!!person}
        onClose={() => setPerson(null)}
        title="Add a person"
        description="They can be rostered at the places ticked, from the day they are added."
        submit="Add the person"
        missing={
          !person || person.name.trim().length < 4
            ? "Type their name"
            : !person.cadre
              ? "Choose their cadre"
              : !person.places.length
                ? "Tick at least one place"
                : person.cadre !== "Store keeper" && (!person.no.trim() || !person.exp)
                  ? "Add their licence number and expiry"
                  : undefined
        }
        onSubmit={() => {
          const v = person!;
          up((x) => {
            x.people.push({
              id: `np${Date.now()}`,
              name: v.name.trim(),
              cadre: v.cadre!,
              dept: "pharmacy",
              places: v.places,
              witness: v.cadre !== "Store keeper",
              lic:
                v.cadre === "Store keeper"
                  ? undefined
                  : {
                      body:
                        v.cadre === "Pharmacist"
                          ? "Pharmaceutical Society of Uganda"
                          : "Allied Health Professionals Council",
                      no: v.no.trim().toUpperCase(),
                      exp: v.exp,
                    },
            });
          });
          say(`${v.name.trim()} added.`);
          setPerson(null);
        }}
      >
        {person ? (
          <>
            <TextField
              label="Name"
              value={person.name}
              onChange={(v) => setPerson({ ...person, name: v })}
            />
            <RadioGroup
              label="Cadre"
              value={person.cadre}
              onChange={(v) => setPerson({ ...person, cadre: v })}
              options={["Pharmacist", "Pharmacy technician", "Dispenser", "Store keeper"].map(
                (c) => ({ value: c, label: c }),
              )}
            />
            <span role="group" aria-label="Places" className="flex flex-wrap gap-3">
              {ROSTER_PLACES.filter((p) => p.dept === "pharmacy").map((p) => (
                <Checkbox
                  key={p.id}
                  label={pname(X, p.id)}
                  checked={person.places.includes(p.id)}
                  onChange={(e) =>
                    setPerson({
                      ...person,
                      places: e.target.checked
                        ? [...person.places, p.id]
                        : person.places.filter((x) => x !== p.id),
                    })
                  }
                />
              ))}
            </span>
            {person.cadre && person.cadre !== "Store keeper" ? (
              <div className="grid gap-3 @md:grid-cols-2">
                <TextField
                  label="Licence number"
                  value={person.no}
                  onChange={(v) => setPerson({ ...person, no: v })}
                  placeholder="e.g. PSU/P/1204"
                />
                <label className="text-cap text-tk-ink-2 flex flex-col gap-1 font-medium">
                  Licence expires
                  <Input
                    type="date"
                    value={person.exp}
                    onChange={(e) => setPerson({ ...person, exp: e.target.value })}
                  />
                </label>
              </div>
            ) : null}
          </>
        ) : null}
      </FormDialog>

      {/* Hand over the roster duty */}
      <FormDialog
        open={!!deleg}
        onClose={() => setDeleg(null)}
        title="Hand over making the roster"
        description="For all places or only some, with an end date. You can take it back at any time; every handover is logged."
        submit="Hand it over"
        missing={
          !deleg?.to
            ? "Choose who"
            : !deleg.places.length
              ? "Tick at least one place"
              : deleg.until <= TODAY
                ? "Choose an end date after today"
                : undefined
        }
        onSubmit={() => {
          const v = deleg!;
          up((x) => {
            x.delegs.push({ id: `d${Date.now()}`, ...v });
            x.delegLog.unshift(
              `11 Dec 2026 · ${me} handed ${v.places.map((p) => pname(x, p)).join(", ")} to ${nm(v.to)} until ${fmtD(v.until)}, ${v.publish ? "with" : "without"} publishing`,
            );
          });
          say(`Handed to ${nm(v.to)}.`);
          setDeleg(null);
        }}
      >
        {deleg ? (
          <>
            <PickField
              label="To"
              value={deleg.to}
              placeholder="Choose"
              onChange={(v) => setDeleg({ ...deleg, to: v })}
              options={X.people
                .filter((p) => p.dept === "pharmacy" && p.witness && p.name !== "Edward Byaruhanga")
                .map((p) => ({ value: p.id, label: p.name }))}
            />
            <span role="group" aria-label="Places" className="flex flex-wrap gap-3">
              {ROSTER_PLACES.filter((p) => p.dept === "pharmacy").map((p) => (
                <Checkbox
                  key={p.id}
                  label={pname(X, p.id)}
                  checked={deleg.places.includes(p.id)}
                  onChange={(e) =>
                    setDeleg({
                      ...deleg,
                      places: e.target.checked
                        ? [...deleg.places, p.id]
                        : deleg.places.filter((x) => x !== p.id),
                    })
                  }
                />
              ))}
            </span>
            <label className="text-cap text-tk-ink-2 flex flex-col gap-1 font-medium">
              Until
              <Input
                type="date"
                value={deleg.until}
                onChange={(e) => setDeleg({ ...deleg, until: e.target.value })}
              />
            </label>
            <Checkbox
              label="May also publish and unlock weeks"
              checked={deleg.publish}
              onChange={(e) => setDeleg({ ...deleg, publish: e.target.checked })}
            />
          </>
        ) : null}
      </FormDialog>
    </>
  );
}

/* ─── Messages ──────────────────────────────────────────────────────────────────────────────────────── */

const HOLES = {
  patients: ["facility", "first name", "date", "child name"],
  staff: ["first name", "date", "shift", "place", "time"],
};
const SAMPLE: Record<string, string> = {
  "first name": "Sarah",
  date: "Mon 14 Dec",
  "child name": "Baby Amani",
  shift: "Day",
  place: "Dispensary",
  time: "08:00–17:00",
};
const OUT_TAG: Record<OutState, ReactNode> = {
  delivered: <Tag state="done">Delivered</Tag>,
  sent: <Tag state="doing">Sent</Tag>,
  queued: <Tag state="todo">Queued</Tag>,
  failed: <Tag state="todo">Failed</Tag>,
};
const parts = (text: string) => (text.length <= 160 ? 1 : Math.ceil(text.length / 153));

type MsgTile = "" | OutState;

function MessagesTab({ openRules }: { openRules: (g: string) => void }) {
  const { s, X, up, mut, lock, me, say } = useSetup();
  const M = X.msg;
  const [aud, setAud] = useState<"all" | "patients" | "staff">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [lang, setLang] = useState<"en" | "lg">("en");
  const [logF, setLogF] = useState<MsgTile>("");
  const [testTo, setTestTo] = useState("");
  const [optPhone, setOptPhone] = useState("");
  const [optWhy, setOptWhy] = useState("Asked at the desk");
  const [optIn, setOptIn] = useState<string | null>(null);
  const [present, setPresent] = useState(false);
  const [pv, setPv] = useState(M.provider);
  const facility = M.provider.facility || "your hospital";
  const fill = (t: string) =>
    t.replace(/\{([^}]+)\}/g, (m, k: string) => (k === "facility" ? facility : (SAMPLE[k] ?? m)));

  const patientRows = s.smsRules.map((r) => {
    const ex = M.patient[r.id] ?? {
      timing: "When",
      value: "",
      hint: "",
      lg: "",
      lgChecked: false,
      sent: 0,
    };
    return {
      id: r.id,
      aud: "patients" as const,
      name: r.title,
      when: r.when,
      on: r.on,
      en: r.words,
      ex,
    };
  });
  const month =
    patientRows.reduce((a, r) => a + r.ex.sent, 0) + M.staff.reduce((a, t) => a + t.sent, 0);
  const cost = Number(M.provider.cost) || 0;
  const spent = month * cost;
  const pctB = M.budget ? Math.round((spent / M.budget) * 100) : 0;
  const count = (st: OutState) => M.outbox.filter((m) => m.state === st).length;
  const delivered = count("delivered");
  const shown = M.outbox.filter((m) => !logF || m.state === logF);
  const pvMissing = !pv.name.trim()
    ? "Name the provider"
    : !/^[A-Za-z0-9 ]{1,11}$/.test(pv.sender.trim())
      ? "Sender ID: up to 11 letters or digits"
      : !pv.key.trim()
        ? "Add the API key"
        : !(Number(pv.cost) > 0)
          ? "Add the cost per SMS"
          : undefined;
  const phoneOk = (p: string) =>
    /^\+?256\s?7\d{2}\s?\d{3}\s?\d{3}$/.test(p.trim()) || /^07\d{8}$/.test(p.replace(/\s/g, ""));
  const send = (type: string, to: string) =>
    up((x) => {
      x.msg.outbox.unshift({
        id: `o${Date.now()}`,
        at: NOW.time,
        type,
        to,
        lang: lang === "lg" ? "Luganda" : "English",
        state: "delivered",
        note: "Test",
      });
    });

  const template = ({
    id,
    audience,
    name,
    when,
    on,
    en,
    lg,
    lgChecked,
    sent,
    timing,
    value,
    hint,
    fixed,
    onToggle,
    onEn,
    onLg,
    onLgChecked,
    onValue,
    onReset,
  }: {
    id: string;
    audience: "patients" | "staff";
    name: string;
    when: string;
    on: boolean;
    en: string;
    lg: string;
    lgChecked: boolean;
    sent: number;
    timing: string;
    value: string;
    hint: string;
    fixed?: { start: string; end: string };
    onToggle: (on: boolean) => void;
    onEn: (v: string) => void;
    onLg: (v: string) => void;
    onLgChecked: (v: boolean) => void;
    onValue: (v: string) => void;
    onReset?: () => void;
  }) => {
    const isOpen = open === id;
    const text = lang === "en" ? en : lg;
    const whole = fixed ? `${fixed.start}${text}${fixed.end}` : text;
    return (
      <li key={id} className="flex flex-col">
        <div className="hover:bg-tk-hover flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2">
          <Switch
            label={`Send ${name}`}
            hideLabel
            checked={on}
            disabledReason={lock}
            onChange={onToggle}
          />
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => setOpen(isOpen ? null : id)}
            className={cx("rounded-mark flex min-w-0 flex-1 basis-48 flex-col text-left", FOCUS)}
          >
            <span className="text-ui text-tk-ink font-medium">{name}</span>
            <span className="text-cap text-tk-ink-3">
              {when}
              {value ? ` · ${value}` : ""}
            </span>
          </button>
          <span className="flex flex-wrap items-center gap-1.5">
            <Label>English</Label>
            {lg ? <Label>{lgChecked ? "Luganda checked" : "Luganda draft"}</Label> : null}
            <span className={cx("text-cap text-tk-ink-3 w-20 text-right", NUM)}>
              {n0(sent)} sent
            </span>
            <Button
              size="s"
              tone="ghost"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : id)}
            >
              {isOpen ? "Close" : "Edit"}
            </Button>
          </span>
        </div>
        {isOpen ? (
          <div className="bg-tk-sunk border-tk-line grid gap-4 border-t px-3 py-3 @4xl:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-2.5">
              <TextField label={timing} value={value} onChange={onValue} placeholder={hint} />
              <Segments
                label="Language"
                value={lang}
                onChange={setLang}
                options={[
                  { value: "en", label: "English" },
                  { value: "lg", label: "Luganda" },
                ]}
              />
              <Textarea
                aria-label={`${name}, ${lang === "en" ? "English" : "Luganda"} wording`}
                rows={4}
                value={text}
                readOnly={!!lock}
                placeholder={
                  lang === "lg" ? "Type the Luganda wording; a native speaker checks it" : ""
                }
                onChange={(e) => (lang === "en" ? onEn(e.target.value) : onLg(e.target.value))}
              />
              <span className="flex flex-wrap items-center gap-1">
                <span className="text-cap text-tk-ink-3 pr-1">Insert</span>
                {HOLES[audience].map((h) => (
                  <Button
                    key={h}
                    size="s"
                    tone="ghost"
                    disabledReason={lock}
                    onClick={() => {
                      const next = `${text.replace(/\s*$/, text ? " " : "")}{${h}}`;
                      if (lang === "en") onEn(next);
                      else onLg(next);
                    }}
                  >
                    {`{${h}}`}
                  </Button>
                ))}
              </span>
              <span className={cx("text-cap text-tk-ink-3", NUM)}>
                {whole.length} characters · {plural(parts(fill(whole)), "SMS", "SMS")} each · UGX{" "}
                {n0(parts(fill(whole)) * cost)}
              </span>
              {fixed ? (
                <span className="text-cap text-tk-ink-3">
                  The opening and &ldquo;Reply STOP to stop.&rdquo; are fixed.
                </span>
              ) : null}
              {lang === "lg" ? (
                <Checkbox
                  label="Checked by a native Luganda speaker"
                  note="Until then this message goes in English only."
                  checked={lgChecked}
                  disabledReason={lg.trim() ? lock : "Type the Luganda wording first"}
                  onChange={(e) => onLgChecked(e.target.checked)}
                />
              ) : null}
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <span className="text-cap text-tk-ink-3">Preview, with sample details</span>
              <div className="bg-tk-surface border-tk-line rounded-ctl text-ui text-tk-ink max-w-sm border px-3 py-2">
                {fill(whole) || <span className="text-tk-ink-3">Nothing written yet.</span>}
              </div>
              <span className="text-cap text-tk-ink-3">
                From {M.provider.sender || "MEDSYNC"} ·{" "}
                {audience === "patients"
                  ? "held in quiet hours, per the signed rule"
                  : `at ${value || "the set time"}`}
              </span>
              {lang === "lg" && lg && !lgChecked ? (
                <span className="text-cap text-tk-ink font-medium">
                  Not checked yet: patients get the English wording.
                </span>
              ) : null}
              <span className="flex flex-wrap gap-2">
                <Button
                  size="s"
                  disabledReason={
                    !M.provider.connected
                      ? "Connect the provider first"
                      : phoneOk(testTo)
                        ? undefined
                        : "Type a test number above"
                  }
                  onClick={() => {
                    send(`Test · ${name}`, testTo.trim());
                    say(`Sent to ${testTo.trim()}.`);
                  }}
                >
                  Send this to the test number
                </Button>
                {onReset ? (
                  <Button size="s" tone="ghost" disabledReason={lock} onClick={onReset}>
                    Reset wording
                  </Button>
                ) : null}
              </span>
            </div>
          </div>
        ) : null}
      </li>
    );
  };

  return (
    <>
      <Panel
        title="SMS this month"
        aside="Reminders to patients who agreed at registration, and shift messages to staff."
        actions={
          <Tag state={M.provider.connected ? "live" : "todo"}>
            {M.provider.connected ? "Connected" : "Not connected"}
          </Tag>
        }
      >
        <div className="flex flex-col gap-3 py-3">
          <div className="px-3">
            <RuleChips ids={["msg"]} openRules={openRules} />
          </div>
          <Tiles
            label="This month"
            on={logF}
            onPick={(id) => setLogF(id as MsgTile)}
            tiles={[
              { id: "", label: "Sent", value: n0(month), note: "this month" },
              {
                id: "delivered",
                label: "Delivered today",
                value: String(delivered),
                note: `of ${plural(M.outbox.length, "message")} in the outbox`,
              },
              {
                id: "failed",
                label: "Failed today",
                value: String(count("failed")),
                note: "retried once automatically",
              },
              {
                id: "queued",
                label: "Queued",
                value: String(count("queued")),
                note: "waiting for the provider or quiet hours",
              },
              {
                id: "",
                label: "Opted out",
                value: String(M.optOuts.length),
                note: `of ${n0(M.consent[0])} who agreed`,
              },
            ]}
          />
          <div className="flex flex-wrap items-center gap-3 px-3">
            <Bar part={pctB / 100} label={`${pctB}% of the monthly budget`} />
            <span className={cx("text-ui text-tk-ink-2", NUM)}>
              {ugx(spent)} of {ugx(M.budget)} · {pctB}%{pctB >= 100 ? " · sending stopped" : ""}
            </span>
            <label className="text-cap text-tk-ink-2 ml-auto flex items-center gap-2 font-medium">
              Monthly budget
              <Input
                inputMode="numeric"
                prefix="UGX"
                className="w-36"
                value={n0(M.budget)}
                disabledReason={lock}
                onChange={(e) => {
                  const n = Number(e.target.value.replace(/\D/g, "")) || 0;
                  up((x) => void (x.msg.budget = n));
                }}
              />
            </label>
          </div>
        </div>
      </Panel>

      <Panel
        title="SMS provider"
        aside={
          M.provider.connected
            ? `Sending as ${M.provider.sender} · UGX ${M.provider.cost} per SMS`
            : "Fill these in from the provider's dashboard, then connect."
        }
        pad
      >
        <div className="grid gap-3 @3xl:grid-cols-3">
          {(
            [
              ["name", "Provider", "The company that sends your SMS", "text"],
              ["sender", "Sender ID (up to 11 letters)", "e.g. MEDSYNC", "text"],
              ["key", "API key", "From the provider's dashboard", "password"],
              ["cost", "Cost per SMS (UGX)", "e.g. 35", "text"],
              ["facility", "Facility name in SMS", "e.g. Lubiri RRH", "text"],
            ] as const
          ).map(([k, label, ph, type]) => (
            <label key={k} className="text-cap text-tk-ink-2 flex flex-col gap-1 font-medium">
              {label}
              <Input
                type={type}
                value={pv[k]}
                placeholder={ph}
                inputMode={k === "cost" ? "numeric" : undefined}
                disabledReason={
                  lock ??
                  (M.provider.connected && k !== "facility" ? "Disconnect to change" : undefined)
                }
                onChange={(e) => setPv({ ...pv, [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="tel"
            aria-label="Phone for a test SMS"
            placeholder="+256 7xx xxx xxx"
            className="w-48"
            value={testTo}
            onChange={(e) => setTestTo(e.target.value)}
          />
          <Button
            size="s"
            disabledReason={
              !M.provider.connected
                ? "Connect first"
                : phoneOk(testTo)
                  ? undefined
                  : "Type a Ugandan mobile number"
            }
            onClick={() => {
              send("Test SMS", testTo.trim());
              say(`Test SMS sent to ${testTo.trim()}.`);
            }}
          >
            Send a test SMS
          </Button>
          <span className="ml-auto flex gap-2">
            {pv.facility !== M.provider.facility && M.provider.connected ? (
              <Button
                size="s"
                disabledReason={lock}
                onClick={() => {
                  up((x) => void (x.msg.provider.facility = pv.facility));
                  say("Facility name saved.");
                }}
              >
                Save the facility name
              </Button>
            ) : null}
            <Button
              size="s"
              tone={M.provider.connected ? "secondary" : "primary"}
              disabledReason={lock ?? (M.provider.connected ? undefined : pvMissing)}
              onClick={() => {
                const on = !M.provider.connected;
                up((x) => {
                  x.msg.provider = { ...pv, sender: pv.sender.trim().toUpperCase(), connected: on };
                });
                setPv({ ...pv, sender: pv.sender.trim().toUpperCase(), connected: on });
                say(
                  on
                    ? "Connected. Messages go out from now."
                    : "Disconnected. Nothing is sent until it is connected again.",
                );
              }}
            >
              {M.provider.connected ? "Disconnect" : "Connect"}
            </Button>
          </span>
        </div>
      </Panel>

      <Panel
        title="What gets sent"
        count={patientRows.length + M.staff.length}
        actions={
          <Segments
            label="Audience"
            value={aud}
            onChange={setAud}
            options={[
              { value: "all", label: "All" },
              { value: "patients", label: "Patients" },
              { value: "staff", label: "Staff" },
            ]}
          />
        }
      >
        {aud !== "staff" ? (
          <section aria-label="To patients">
            <h3 className="text-cap text-tk-ink bg-tk-sunk m-0 px-3 py-1.5 font-semibold">
              To patients · shared with Reminders
            </h3>
            <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
              {patientRows.map((r) =>
                template({
                  id: r.id,
                  audience: "patients",
                  name: r.name,
                  when: r.when,
                  on: r.on,
                  en: r.en,
                  lg: r.ex.lg,
                  lgChecked: r.ex.lgChecked,
                  sent: r.ex.sent,
                  timing: r.ex.timing,
                  value: r.ex.value,
                  hint: r.ex.hint,
                  fixed: {
                    start: `MedSync ${facility}: {first name}, `,
                    end: " Reply STOP to stop.",
                  },
                  onToggle: (on) => {
                    mut((d) => void (d.smsRules.find((x) => x.id === r.id)!.on = on));
                    say(on ? `${r.name} on.` : `${r.name} off. Nothing more is sent for it.`);
                  },
                  onEn: (v) => mut((d) => void (d.smsRules.find((x) => x.id === r.id)!.words = v)),
                  onLg: (v) =>
                    up((x) => void (x.msg.patient[r.id] = { ...r.ex, lg: v, lgChecked: false })),
                  onLgChecked: (v) =>
                    up((x) => void (x.msg.patient[r.id] = { ...r.ex, lgChecked: v })),
                  onValue: (v) => up((x) => void (x.msg.patient[r.id] = { ...r.ex, value: v })),
                }),
              )}
            </ul>
          </section>
        ) : null}
        {aud !== "patients" ? (
          <section aria-label="To staff">
            <h3 className="text-cap text-tk-ink bg-tk-sunk m-0 px-3 py-1.5 font-semibold">
              To staff
            </h3>
            <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
              {M.staff.map((t, i) =>
                template({
                  id: t.id,
                  audience: "staff",
                  name: t.name,
                  when: t.timing,
                  on: t.on,
                  en: t.en,
                  lg: t.lg,
                  lgChecked: t.lgChecked,
                  sent: t.sent,
                  timing: t.timing,
                  value: t.value,
                  hint: t.hint,
                  onToggle: (on) => up((x) => void (x.msg.staff[i]!.on = on)),
                  onEn: (v) => up((x) => void (x.msg.staff[i]!.en = v)),
                  onLg: (v) =>
                    up((x) => void Object.assign(x.msg.staff[i]!, { lg: v, lgChecked: false })),
                  onLgChecked: (v) => up((x) => void (x.msg.staff[i]!.lgChecked = v)),
                  onValue: (v) => up((x) => void (x.msg.staff[i]!.value = v)),
                  onReset: () => {
                    up((x) => void (x.msg.staff[i]!.en = x.msg.staff[i]!.enDefault));
                    say("Wording reset.");
                  },
                }),
              )}
            </ul>
          </section>
        ) : null}
      </Panel>

      <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel
          title="Recent messages"
          count={shown.length}
          actions={
            <Chips
              label="Status"
              value={logF}
              onChange={setLogF}
              items={[
                { value: "", label: "All", n: M.outbox.length },
                { value: "failed", label: "Failed", n: count("failed") },
                { value: "queued", label: "Queued", n: count("queued") },
                { value: "delivered", label: "Delivered", n: delivered },
              ]}
            />
          }
        >
          {shown.length ? (
            <Lines label="Recent messages">
              {shown.map((m) => (
                <Line
                  key={m.id}
                  title={
                    <span>
                      {m.type} · <span className={NUM}>{m.to}</span>
                    </span>
                  }
                  note={`${m.lang}${m.note ? ` · ${m.note}` : ""}`}
                  meta={m.at}
                  tags={OUT_TAG[m.state]}
                  action={
                    m.state === "failed" ? (
                      <Button
                        size="s"
                        disabledReason={
                          M.provider.connected ? undefined : "Connect the provider first"
                        }
                        onClick={() => {
                          up((x) => {
                            const y = x.msg.outbox.find((z) => z.id === m.id)!;
                            y.state = "sent";
                            y.note = `Retried by ${me} at ${NOW.time}`;
                          });
                          say("Retried.");
                        }}
                      >
                        Retry
                      </Button>
                    ) : undefined
                  }
                />
              ))}
            </Lines>
          ) : (
            <Quiet>Nothing here.</Quiet>
          )}
        </Panel>

        <Panel title="Consent and opt-outs" count={M.optOuts.length} pad>
          <span className="flex flex-wrap items-center gap-2">
            <Bar
              part={M.consent[0] / M.consent[1]}
              label={`${Math.round((M.consent[0] / M.consent[1]) * 100)}% agreed`}
            />
            <span className={cx("text-ui text-tk-ink-2", NUM)}>
              {n0(M.consent[0])} of {n0(M.consent[1])} patients agreed ·{" "}
              {Math.round((M.consent[0] / M.consent[1]) * 100)}%
            </span>
          </span>
          <p className="text-cap text-tk-ink-3 m-0 max-w-[65ch]">
            Patients are asked at registration. Replying STOP opts them out at once. Opting back in
            is done at the desk, with the patient present.
          </p>
          <span className="flex flex-wrap items-center gap-2">
            <Input
              type="tel"
              aria-label="Phone to opt out"
              placeholder="+256 7xx xxx xxx"
              className="w-44"
              value={optPhone}
              onChange={(e) => setOptPhone(e.target.value)}
            />
            <Select
              aria-label="Why"
              value={optWhy}
              onChange={(e) => setOptWhy(e.target.value)}
              className="w-44"
            >
              {[
                "Asked at the desk",
                "Wrong number",
                "Patient has died",
                "Shared phone, privacy",
              ].map((w) => (
                <option key={w}>{w}</option>
              ))}
            </Select>
            <Button
              size="s"
              disabledReason={
                phoneOk(optPhone)
                  ? M.optOuts.some((o) => o.phone === optPhone.trim())
                    ? "Already opted out"
                    : undefined
                  : "Type a Ugandan mobile number"
              }
              onClick={() => {
                up(
                  (x) =>
                    void x.msg.optOuts.unshift({
                      phone: optPhone.trim(),
                      note: `${optWhy} · 11 Dec · by ${me}`,
                    }),
                );
                say("Opted out. Nothing more is sent to that number.");
                setOptPhone("");
              }}
            >
              Opt out
            </Button>
          </span>
          <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
            {M.optOuts.map((o) => (
              <li key={o.phone} className="flex flex-wrap items-center gap-2 py-2">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className={cx("text-ui text-tk-ink", NUM)}>{o.phone}</span>
                  <span className="text-cap text-tk-ink-3">{o.note}</span>
                </span>
                <Button
                  size="s"
                  tone="ghost"
                  onClick={() => {
                    setPresent(false);
                    setOptIn(o.phone);
                  }}
                >
                  Opt back in
                </Button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <FormDialog
        open={!!optIn}
        onClose={() => setOptIn(null)}
        title={`Opt back in · ${optIn ?? ""}`}
        description="Only at the desk, with the patient present and asking for it."
        submit="Opt back in"
        missing={present ? undefined : "Confirm the patient is here and asked"}
        onSubmit={() => {
          up((x) => void (x.msg.optOuts = x.msg.optOuts.filter((o) => o.phone !== optIn)));
          say("Opted back in. Reminders resume from the next one due.");
          setOptIn(null);
        }}
      >
        <Checkbox
          label="The patient is here and asked to get reminders again"
          checked={present}
          onChange={(e) => setPresent(e.target.checked)}
        />
      </FormDialog>
    </>
  );
}
