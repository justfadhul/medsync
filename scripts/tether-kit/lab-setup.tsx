/**
 * Set-up (live: /lab/setup and its pages). What waits for a signature first: the author never signs their own
 * draft, a signature needs a fresh second factor, and clinical rules wait for the CSO after the lead. Then the
 * lab's settings by group. Values are "from the signed catalogue" and the demo shows no number for any of them.
 */
import type { LabState, Page, SignItem } from "./lab-data";
import { useState } from "react";
import { CheckIcon, ChevronRightIcon, PenLineIcon, Undo2Icon } from "lucide-react";

import { Button, cx, ICON, Input, NUM, SearchField, Tag } from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, TextField, Views } from "./desk-frame";
import { CARD, DialogCols, FilterChip, PeekFacts, Related, Side } from "./desk-parts";
import { LEAD_ONLY, log, NOW, useLab } from "./lab-data";
import { settleRange } from "./lab-menu-data";
import { seedKeys, seedRange } from "./lab-menu-ranges";
import { byLine, Recorded } from "./lab-parts";

interface Rule {
  id: string;
  group: string;
  title: string;
  note: string;
  /** Where the item opens, when it has its own page. */
  to?: [Page, string];
}
const GROUP_NOTE: Record<string, string> = {
  Tests: "Whole tests, as doctors order them",
  "Result safety": "Clinical rules: the lead signs, then the CSO",
  Patients: "What reaches the patient, and when",
  "Quality plans": "QC, kits, lots and equipment",
  "Partners and machines": "Who receives referrals, and what is connected",
  "This laboratory": "Settings for this hospital only",
};
const RULES: Rule[] = [
  {
    id: "menu",
    group: "Tests",
    title: "Test menu",
    note: "Whole tests by section, in-house or referred, hours and stated turnaround.",
    to: ["menu", "menu"],
  },
  {
    id: "profiles",
    group: "Tests",
    title: "Hospital profiles",
    note: "Several tests, one order.",
    to: ["menu", "profiles"],
  },
  {
    id: "cat",
    group: "Tests",
    title: "Test catalogue",
    note: "Names, results, units, decimals and codes. The same at every hospital.",
  },
  {
    id: "analyser_profiles",
    group: "Tests",
    title: "Analyser profiles",
    note: "Which results each analyser sends, by code.",
  },
  {
    id: "ranges",
    group: "Result safety",
    title: "Reference ranges and cut-offs",
    note: "By age and sex, per result, in the test menu.",
    to: ["menu", "menu"],
  },
  {
    id: "limits",
    group: "Result safety",
    title: "Critical limits",
    note: "Results beyond them are phoned with read-back. Set per result in the test menu.",
    to: ["menu", "menu"],
  },
  {
    id: "contacts",
    group: "Result safety",
    title: "Response times and contacts",
    note: "The orderer, then department contacts, then hospital contacts.",
  },
  {
    id: "delta",
    group: "Result safety",
    title: "Delta checks",
    note: "A large change from the last result holds release until decided.",
  },
  {
    id: "release",
    group: "Patients",
    title: "What patients see, and when",
    note: "Which tests reach the patient app, and after how long.",
  },
  {
    id: "plain",
    group: "Patients",
    title: "Plain words",
    note: "A short explanation per test, in words a patient reads.",
  },
  {
    id: "sms",
    group: "Patients",
    title: "Results-ready text message",
    note: "Says a result is ready; never the value.",
  },
  {
    id: "qc",
    group: "Quality plans",
    title: "QC plans and policy",
    note: "Plans per test and analyser, and when this lab's own target takes over.",
    to: ["quality", "iqc"],
  },
  {
    id: "kits",
    group: "Quality plans",
    title: "Kit, stain and bedside device rules",
    note: "Kit QC by lot, and bedside device checks.",
  },
  {
    id: "lots",
    group: "Quality plans",
    title: "Lot acceptance and stock levels",
    note: "The expiry warning window for controls and kits. Minimum stock per item.",
  },
  {
    id: "eq",
    group: "Quality plans",
    title: "Equipment schedules and EQA",
    note: "Maintenance, calibration and the outside schemes.",
  },
  {
    id: "partners",
    group: "Partners and machines",
    title: "Partner laboratories",
    note: "Who receives referrals, and their stated times.",
    to: ["sendouts", "partners"],
  },
  {
    id: "analysers",
    group: "Partners and machines",
    title: "Analyser bridge and code maps",
    note: "Pairing is done with the maker; the menu follows an analyser that is down.",
  },
  {
    id: "connections",
    group: "Partners and machines",
    title: "Connections",
    note: "Read-only states of each link.",
    to: ["sendouts", "connections"],
  },
  {
    id: "settings",
    group: "This laboratory",
    title: "Lab settings",
    note: "Undo window for a receipt (5 minutes), eGFR, payment.",
  },
  {
    id: "hmis",
    group: "This laboratory",
    title: "Registers and HMIS mapping",
    note: "Which desk counts fill which form cells. Proposed, not signed.",
  },
  {
    id: "research",
    group: "This laboratory",
    title: "Research drafts",
    note: "Imported research measures, to verify before use.",
  },
];

/** Words that tie a draft or an audit line to a setting, when its title alone does not. */
const KEYS: Record<string, string[]> = {
  limits: ["Critical limits"],
  delta: ["Delta rule"],
  qc: ["QC plan"],
  partners: ["Partner tests", "Partner laborator"],
  ranges: ["Reference range"],
};
const keysOf = (r: Rule) => [r.title, ...(KEYS[r.id] ?? [])].map((k) => k.toLowerCase());
const about = (r: Rule, text: string) => keysOf(r).some((k) => text.toLowerCase().includes(k));

function ruleStatus(s: LabState, r: Rule): { word: string; draft?: boolean } {
  const onMenu = Object.keys(s.menu.entries).length;
  if (r.id === "menu") return { word: onMenu ? `${onMenu} tests` : "No tests yet" };
  if (r.id === "profiles") return { word: `${s.menu.profiles.length} profiles` };
  if (r.id === "lots")
    return s.qm.expiryDays === null
      ? { word: "Expiry window not set", draft: true }
      : { word: `Warns ${s.qm.expiryDays} days before` };
  if (r.id === "partners") return { word: `${s.partners.length} partners` };
  if (r.id === "connections")
    return { word: `${s.connections.filter((c) => c.state === "connected").length} live` };
  if (r.id === "research") return { word: "Not simulated" };
  if (r.id === "ranges" || r.id === "limits") {
    const n = menuRangeCount(s, r.id === "limits");
    const open = s.signs.some((g) => !g.done && g.range);
    return { word: open ? "Draft waiting" : `${n} results`, draft: open };
  }
  if (s.signs.some((g) => !g.done && about(r, g.title)))
    return { word: "Draft waiting", draft: true };
  if (r.id === "qc" && s.plans.some((p) => !p.signed))
    return { word: "Draft to sign", draft: true };
  return { word: "Signed (sample)" };
}

/** Results with a reference range (or a critical limit) in effect: the menu's signed sets over the sample. */
function menuRangeCount(s: LabState, crit: boolean): number {
  const keys = new Set([...seedKeys(), ...Object.keys(s.menu.ranges)]);
  return [...keys].filter((k) => {
    const x = s.menu.ranges[k]?.signed ?? seedRange(k);
    return crit ? !!(x?.crit?.lo || x?.crit?.hi) : !!x?.bands.length;
  }).length;
}

export function SetupPage() {
  const { s, view, setView } = useLab();
  const v = view("setup", "sign") as "sign" | "settings";
  return (
    <>
      <Views
        label="Set-up views"
        value={v}
        onChange={(x) => setView("setup", x)}
        tabs={[
          {
            value: "sign",
            label: "Waiting for a signature",
            count: s.signs.filter((g) => !g.done && !g.returned).length,
          },
          { value: "settings", label: "Settings" },
        ]}
      />
      {v === "sign" ? <SignQueue /> : <SettingsView />}
    </>
  );
}

/* ─── Settings ────────────────────────────────────────────────────────────────────────────────────── */

const GROUPS = [...new Set(RULES.map((r) => r.group))];

function SettingsView() {
  const { s, setAsk } = useLab();
  const [grp, setGrp] = useState<string>("all");
  const [q, setQ] = useState("");
  const [attention, setAttention] = useState(false);
  const k = q.trim().toLowerCase();
  const keep = (r: Rule) =>
    (grp === "all" || r.group === grp) &&
    (!attention || !!ruleStatus(s, r).draft) &&
    (!k || `${r.title} ${r.note} ${r.group}`.toLowerCase().includes(k));
  const flagged = (g?: string) =>
    RULES.filter((r) => (!g || r.group === g) && ruleStatus(s, r).draft).length;
  const shown = GROUPS.filter((g) => RULES.some((r) => r.group === g && keep(r)));
  return (
    <div className="grid items-start gap-4 @3xl:grid-cols-[15rem_minmax(0,1fr)]">
      <nav aria-label="Setting groups" className="flex flex-col gap-0.5 @max-3xl:hidden">
        {[["all", "Every setting"] as const, ...GROUPS.map((g) => [g, g] as const)].map(
          ([id, label]) => {
            const on = grp === id;
            const n = id === "all" ? RULES.length : RULES.filter((r) => r.group === id).length;
            const f = flagged(id === "all" ? undefined : id);
            return (
              <button
                key={id}
                type="button"
                aria-current={on || undefined}
                onClick={() => setGrp(id)}
                className={cx(
                  "rounded-ctl text-ui ease-tk flex items-center gap-2 px-3 py-1.5 text-left transition-colors duration-100 motion-reduce:transition-none",
                  on ? "bg-tk-sunk text-tk-ink font-medium" : "text-tk-ink-2 hover:bg-tk-hover",
                  "focus-visible:ring-tk-accent outline-none focus-visible:ring-2",
                )}
              >
                <span className="min-w-0 flex-1">{label}</span>
                {f ? (
                  <span className={cx("text-cap text-tk-accent", NUM)} title="Drafts or not set">
                    {f} open
                  </span>
                ) : null}
                <span className={cx("text-cap text-tk-ink-4", NUM)}>{n}</span>
              </button>
            );
          },
        )}
      </nav>
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <SearchField
            label="Search settings"
            placeholder="Search settings"
            value={q}
            onChange={setQ}
            className="max-w-sm min-w-48 flex-1"
          />
          <FilterChip
            label="Drafts and not set"
            n={flagged(grp === "all" ? undefined : grp)}
            on={attention}
            onClick={() => setAttention(!attention)}
          />
        </div>
        <div className="flex flex-wrap gap-1.5 @3xl:hidden" role="group" aria-label="Group">
          <FilterChip label="All" on={grp === "all"} onClick={() => setGrp("all")} />
          {GROUPS.map((g) => (
            <FilterChip key={g} label={g} on={grp === g} onClick={() => setGrp(g)} />
          ))}
        </div>
        {shown.length ? (
          shown.map((g) => (
            <section key={g} aria-label={g} className={cx(CARD, "flex flex-col")}>
              <header className="border-tk-line flex flex-wrap items-baseline gap-x-2 border-b px-4 py-2.5">
                <h2 className="text-ui text-tk-ink m-0 font-semibold">{g}</h2>
                <span className="text-cap text-tk-ink-3">{GROUP_NOTE[g]}</span>
              </header>
              <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                {RULES.filter((r) => r.group === g && keep(r)).map((r) => {
                  const st = ruleStatus(s, r);
                  return (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => setAsk({ kind: "setting", id: r.id })}
                        className={cx(
                          "ease-tk grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-2.5 text-left transition-colors duration-100 motion-reduce:transition-none @3xl:grid-cols-[minmax(0,1fr)_12rem_1rem]",
                          "hover:bg-tk-hover focus-visible:ring-tk-accent outline-none focus-visible:ring-2 focus-visible:ring-inset",
                        )}
                      >
                        <span className="flex min-w-0 flex-col">
                          <span className="text-ui text-tk-ink font-medium">{r.title}</span>
                          <span className="text-cap text-tk-ink-3">{r.note}</span>
                        </span>
                        <span className="flex justify-end @3xl:justify-start">
                          <Tag state={st.draft ? "doing" : undefined}>{st.word}</Tag>
                        </span>
                        <ChevronRightIcon
                          {...ICON}
                          aria-hidden
                          className="text-tk-ink-4 size-4 @max-3xl:hidden"
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        ) : (
          <span className={cx(CARD, "text-ui text-tk-ink-3 px-4 py-6 text-center")}>
            No setting matches.
          </span>
        )}
      </div>
    </div>
  );
}

function SettingDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, setAsk, go, setView } = useLab();
  const r = RULES.find((x) => x.id === id)!;
  const st = ruleStatus(s, r);
  const drafts = s.signs.filter((g) => !g.done && about(r, g.title));
  const history = s.audit.filter((a) => a.cat === "Set-up" && about(r, a.details)).slice(0, 6);
  const dayWord = (d: number) => (d === 0 ? "Today" : d === 1 ? "Yesterday" : `${d} days ago`);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={r.title}
      description={r.note}
      extra={
        r.to ? (
          <Button
            onClick={() => {
              onClose();
              go(...r.to!);
            }}
          >
            Open the page
          </Button>
        ) : (
          <Button tone="primary" onClick={() => setAsk({ kind: "propose", rule: r.id })}>
            Propose a change
          </Button>
        )
      }
    >
      <DialogCols
        asideLabel="History"
        aside={
          <Side label="Recent changes">
            <Related
              empty="No change recorded in this demo."
              rows={history.map((a) => ({
                key: a.id,
                title: a.action,
                note: `${a.who} · ${dayWord(a.day)} ${a.at}`,
              }))}
            />
          </Side>
        }
      >
        <PeekFacts
          items={[
            ["Group", r.group],
            [
              "Now",
              <Tag key="t" state={st.draft ? "doing" : undefined}>
                {st.word}
              </Tag>,
            ],
            [
              "Signed by",
              ["ranges", "limits", "delta", "release", "contacts"].includes(r.id)
                ? "The lead, then the CSO"
                : "The lead, then a second lead",
            ],
            [
              "Values",
              r.id === "ranges" || r.id === "limits"
                ? "Per result, in the test menu"
                : "From the signed catalogue",
            ],
          ]}
        />
        <Side label={`Drafts waiting · ${drafts.length}`}>
          <Related
            empty="No draft waits for this setting."
            rows={drafts.map((g) => ({
              key: g.id,
              title: g.title,
              note: g.returned
                ? `Returned to ${g.author}`
                : `Waits for the ${g.signed ? g.second : "lead"}`,
              action: (
                <Button
                  size="s"
                  tone="ghost"
                  onClick={() => {
                    onClose();
                    setView("setup", "sign");
                  }}
                >
                  Open
                </Button>
              ),
            }))}
          />
        </Side>
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Waiting for a signature ─────────────────────────────────────────────────────────────────────── */

type Lane = "mine" | "others" | "returned" | "done";
const LANES: { id: Lane; label: string }[] = [
  { id: "mine", label: "Needs your signature" },
  { id: "others", label: "Waiting for others" },
  { id: "returned", label: "Returned" },
  { id: "done", label: "In effect" },
];
const LANE_TAG: Record<Lane, { word: string; state?: "doing" | "done" }> = {
  mine: { word: "Needs you", state: "doing" },
  others: { word: "Waits for others" },
  returned: { word: "Returned to the author" },
  done: { word: "In effect", state: "done" },
};

function laneOf(g: SignItem, me: string, lead: boolean): Lane {
  if (g.done) return "done";
  if (g.returned) return "returned";
  if (!g.signed && lead && g.author !== me) return "mine";
  return "others";
}

function SignQueue() {
  const { s, me, lead } = useLab();
  const [lane, setLane] = useState<Lane | "all">("all");
  const [group, setGroup] = useState<string>("all");
  const lanes = s.signs.map((g) => [g, laneOf(g, me, lead)] as const);
  const groups = [...new Set(s.signs.map((g) => g.group))];
  const order: Lane[] = ["mine", "returned", "others", "done"];
  const shown = lanes
    .filter(([g, l]) => (lane === "all" || l === lane) && (group === "all" || g.group === group))
    .sort((a, b) => order.indexOf(a[1]) - order.indexOf(b[1]));
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 @3xl:grid-cols-4">
        {LANES.map((l) => {
          const n = lanes.filter(([, x]) => x === l.id).length;
          const on = lane === l.id;
          return (
            <button
              key={l.id}
              type="button"
              aria-pressed={on}
              onClick={() => setLane(on ? "all" : l.id)}
              className={cx(
                "rounded-panel ease-tk flex flex-col items-start gap-0.5 border px-3 py-2.5 text-left transition-colors duration-100 motion-reduce:transition-none",
                on ? "border-tk-ink bg-tk-sunk" : "border-tk-line bg-tk-surface hover:bg-tk-hover",
                "focus-visible:ring-tk-accent outline-none focus-visible:ring-2",
              )}
            >
              <span className="text-cap text-tk-ink-2">{l.label}</span>
              <span className={cx("text-head text-tk-ink font-semibold", NUM)}>{n}</span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Area">
        <FilterChip label="Every area" on={group === "all"} onClick={() => setGroup("all")} />
        {groups.map((x) => (
          <FilterChip
            key={x}
            label={x}
            n={s.signs.filter((g) => g.group === x && !g.done).length}
            on={group === x}
            onClick={() => setGroup(group === x ? "all" : x)}
          />
        ))}
      </div>
      {shown.length ? (
        <ul className="m-0 grid list-none items-start gap-3 p-0 @3xl:grid-cols-2">
          {shown.map(([g, l]) => (
            <li key={g.id} className="flex">
              <SignCard g={g} lane={l} />
            </li>
          ))}
        </ul>
      ) : (
        <span className={cx(CARD, "text-ui text-tk-ink-3 px-4 py-6 text-center")}>
          Nothing here.
        </span>
      )}
    </div>
  );
}

/** Written, the lead, then the second signer: each step names who and when, or "Not yet". */
function SignPath({ g }: { g: SignItem }) {
  const steps = [
    { label: "Written", who: g.author, on: true },
    { label: "Lead", who: g.signed ?? "Not yet", on: !!g.signed },
    { label: g.second, who: g.done ?? "Not yet", on: !!g.done },
  ];
  const next = steps.findIndex((x) => !x.on);
  return (
    <ol aria-label="Signatures" className="m-0 grid list-none grid-cols-3 gap-2 p-0">
      {steps.map((x, i) => (
        <li key={x.label} className="flex min-w-0 flex-col gap-1">
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden
              className={cx(
                "grid size-4 shrink-0 place-items-center rounded-full border",
                x.on
                  ? "border-tk-ink bg-tk-ink text-tk-surface"
                  : i === next && !g.returned
                    ? "border-tk-accent"
                    : "border-tk-line-strong",
              )}
            >
              {x.on ? <CheckIcon {...ICON} className="size-3" /> : null}
            </span>
            <span
              aria-hidden
              className={cx("h-px flex-1", i < 2 ? "bg-tk-line-strong" : "bg-transparent")}
            />
          </span>
          <span className="text-cap text-tk-ink-2 font-medium">{x.label}</span>
          <span className={cx("text-cap", x.on ? "text-tk-ink" : "text-tk-ink-3")}>{x.who}</span>
        </li>
      ))}
    </ol>
  );
}

function SignCard({ g, lane }: { g: SignItem; lane: Lane }) {
  const { me, lead, setAsk, mut, say } = useLab();
  const tag =
    lane === "others"
      ? { word: `Waits for the ${g.signed ? g.second : "lead"}`, state: undefined }
      : LANE_TAG[lane];
  const mine = g.author === me;
  const signWhy = mine
    ? "You wrote this draft. Someone else signs it."
    : !lead
      ? LEAD_ONLY
      : undefined;
  return (
    <article
      aria-label={g.title}
      className={cx(CARD, "flex w-full flex-col gap-3 p-4", lane === "done" && "bg-tk-sunk")}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <span className="flex min-w-0 flex-col">
          <span className="text-cap text-tk-ink-3">{g.group}</span>
          <h3 className="text-ui text-tk-ink m-0 font-semibold">{g.title}</h3>
        </span>
        <Tag state={tag.state}>{tag.word}</Tag>
      </header>
      <p className="text-ui text-tk-ink-2 m-0">{g.effect}</p>
      <SignPath g={g} />
      {g.returned ? (
        <p className="bg-tk-sunk rounded-ctl text-cap text-tk-ink-2 m-0 px-3 py-2">
          <span className="text-tk-ink font-medium">Returned by {g.returned.by}:</span>{" "}
          {g.returned.why}
        </p>
      ) : null}
      {lane === "done" ? null : (
        <div className="border-tk-line flex flex-wrap items-center gap-2 border-t pt-3">
          {g.returned ? (
            mine ? (
              <Button
                size="s"
                tone="primary"
                onClick={() => {
                  mut((d) => {
                    const x = d.signs.find((y) => y.id === g.id)!;
                    delete x.returned;
                    log(d, me, "Set-up", "Sent back for signing", g.title);
                  });
                  say("Sent back for signing.");
                }}
              >
                Send for signing again
              </Button>
            ) : (
              <span className="text-cap text-tk-ink-3">Waits for {g.author}.</span>
            )
          ) : !g.signed ? (
            <>
              <Button
                size="s"
                tone="primary"
                disabledReason={signWhy}
                onClick={() => setAsk({ kind: "sign", id: g.id })}
                icon={<PenLineIcon aria-hidden className="size-4" />}
              >
                Sign as lead
              </Button>
              {signWhy ? <span className="text-cap text-tk-ink-3">{signWhy}</span> : null}
            </>
          ) : (
            <Button
              size="s"
              tone="secondary"
              onClick={() => {
                mut((d) => {
                  d.signs.find((y) => y.id === g.id)!.done = `${g.second}, ${NOW.day} ${NOW.time}`;
                  if (g.range) settleRange(d.menu, g.range, true);
                  log(d, `${g.second} (demo)`, "Set-up", "Signed; now in effect", g.title);
                });
                say(`Demo: the ${g.second} signed. It is in effect.`);
              }}
            >
              Demo: the {g.second} signs
            </Button>
          )}
          {!g.returned && !mine && lead ? (
            <Button
              size="s"
              tone="ghost"
              onClick={() => setAsk({ kind: "return", id: g.id })}
              icon={<Undo2Icon aria-hidden className="size-4" />}
            >
              Return to the author
            </Button>
          ) : null}
          {mine ? (
            <Button
              size="s"
              tone="ghost"
              onClick={() => {
                mut((d) => {
                  d.signs = d.signs.filter((y) => y.id !== g.id);
                  if (g.range) settleRange(d.menu, g.range, false);
                  log(d, me, "Set-up", "Withdrew a draft", g.title);
                });
                say("Draft withdrawn.");
              }}
            >
              Withdraw
            </Button>
          ) : null}
        </div>
      )}
    </article>
  );
}

function ReturnDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const g = s.signs.find((x) => x.id === id)!;
  const [why, setWhy] = useState("");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Return to the author · ${g.title}`}
      submit="Return the draft"
      missing={why.trim().length < 6 ? "Say what needs to change" : undefined}
      onSubmit={() => {
        mut((d) => {
          const x = d.signs.find((y) => y.id === id)!;
          x.returned = { by: me, why: why.trim() };
          delete x.signed;
          log(d, me, "Set-up", "Returned a draft", `${g.title} · ${why.trim()}`);
        });
        say(`Returned to ${g.author}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`Returned · ${g.title}`}
            lines={[
              `To ${g.author}`,
              `Why: ${why.trim() || "…"}`,
              "Signatures so far are cleared",
              byLine(me),
            ]}
          />
        }
      >
        <span className="text-ui text-tk-ink">{g.effect}</span>
        <TextField label="What needs to change" value={why} onChange={setWhy} rows={3} />
      </DialogCols>
    </FormDialog>
  );
}

function SignDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const g = s.signs.find((x) => x.id === id)!;
  const [code, setCode] = useState("");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Sign · ${g.title}`}
      description="A signature needs a fresh code from your authenticator."
      submit="Sign"
      missing={!/^\d{6}$/.test(code) ? "Type the six-digit code" : undefined}
      onSubmit={() => {
        mut((d) => {
          d.signs.find((x) => x.id === id)!.signed = `${me}, ${NOW.day} ${NOW.time}`;
          log(d, me, "Set-up", "Signed as lead", `${g.title} · waits for the ${g.second}`);
        });
        say(`Signed. It waits for the ${g.second}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`Signed as lead · ${g.title}`}
            lines={[
              `Written by ${g.author}`,
              `Then the ${g.second} signs; it takes effect after that`,
              g.effect,
              byLine(me),
            ]}
          />
        }
      >
        <span className="text-ui text-tk-ink">{g.effect}</span>
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">Code from your authenticator</span>
          <Input
            aria-label="Code from your authenticator"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className={cx("w-36", NUM)}
          />
          <span className="text-cap text-tk-ink-3">Demo: any six digits.</span>
        </div>
      </DialogCols>
    </FormDialog>
  );
}

type ChangeKind = "value" | "add" | "remove" | "wording";
const CHANGE_WORD: Record<ChangeKind, string> = {
  value: "Change a value",
  add: "Add something",
  remove: "Remove something",
  wording: "Correct the wording",
};
type Source = "insert" | "cso" | "guideline" | "eqa" | "other";
const SOURCE_WORD: Record<Source, string> = {
  insert: "Maker's insert",
  cso: "CSO decision",
  guideline: "National guideline",
  eqa: "EQA or audit finding",
  other: "Other",
};
type When = "signed" | "date";
const CLINICAL = ["ranges", "limits", "delta", "release", "contacts"];

function ProposeDialog({ rule, onClose }: { rule: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const r = RULES.find((x) => x.id === rule)!;
  const [kind, setKind] = useState<ChangeKind | "">("");
  const [what, setWhat] = useState("");
  const [source, setSource] = useState<Source | "">("");
  const [ref, setRef] = useState("");
  const [when, setWhen] = useState<When>("signed");
  const [date, setDate] = useState("");
  const clinical = CLINICAL.includes(r.id);
  const second = clinical ? "CSO" : "Second lead";
  const open = s.signs.filter((g) => !g.done && about(r, g.title));
  const whenWord =
    when === "date" && date ? `From ${date}, once signed` : "As soon as it is signed";
  const missing = !kind
    ? "Choose what kind of change"
    : what.trim().length < 6
      ? "Say what should change"
      : !source
        ? "Choose the source"
        : ref.trim().length < 3
          ? "Name the source: document, version or decision"
          : when === "date" && !date
            ? "Choose the date"
            : undefined;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Propose a change · ${r.title}`}
      description={r.note}
      submit="Save the draft"
      missing={missing}
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          d.signs.unshift({
            id: `sg${d.seq}`,
            group: r.group,
            title: `${r.title}: ${CHANGE_WORD[kind as ChangeKind].toLowerCase()}`,
            author: me,
            second,
            effect: `${what.trim()} (${SOURCE_WORD[source as Source]}: ${ref.trim()}). ${whenWord}.`,
          });
          log(d, me, "Set-up", "Proposed a change", `${r.title} · ${what.trim()}`);
        });
        say("Draft saved. It waits for a signature.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Side label="Who signs">
              <SignPath
                g={{ id: "new", group: r.group, title: r.title, author: me, second, effect: "" }}
              />
            </Side>
            <Recorded
              head={`Draft · ${r.title}`}
              lines={[
                kind ? CHANGE_WORD[kind] : "Kind of change …",
                what.trim() || "…",
                `Source: ${source ? SOURCE_WORD[source] : "…"}${ref.trim() ? `, ${ref.trim()}` : ""}`,
                whenWord,
                byLine(me),
              ]}
            />
            {open.length ? (
              <Side label={`Already waiting · ${open.length}`}>
                <Related
                  empty=""
                  rows={open.map((g) => ({
                    key: g.id,
                    title: g.title,
                    note: `By ${g.author}`,
                  }))}
                />
              </Side>
            ) : null}
          </>
        }
      >
        <ChipPick<ChangeKind>
          label="Kind of change"
          value={kind}
          onChange={setKind}
          options={(Object.keys(CHANGE_WORD) as ChangeKind[]).map((k) => ({
            value: k,
            label: CHANGE_WORD[k],
          }))}
        />
        <TextField
          label="What should change"
          value={what}
          onChange={setWhat}
          rows={3}
          hint={
            clinical ? "Describe it; the values themselves go in the signed catalogue." : undefined
          }
        />
        <ChipPick<Source>
          label="Source"
          value={source}
          onChange={setSource}
          options={(Object.keys(SOURCE_WORD) as Source[]).map((k) => ({
            value: k,
            label: SOURCE_WORD[k],
          }))}
        />
        <TextField
          label="Document, version or decision"
          value={ref}
          onChange={setRef}
          placeholder="For example: insert version 4, March 2026"
        />
        <ChipPick<When>
          label="Takes effect"
          value={when}
          onChange={setWhen}
          options={[
            { value: "signed", label: "When signed" },
            { value: "date", label: "On a date" },
          ]}
        />
        {when === "date" ? (
          <div className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-2 font-medium">From</span>
            <Input
              aria-label="Takes effect from"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-44"
            />
          </div>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

export function SetupDialogs() {
  const { ask, setAsk } = useLab();
  const close = () => setAsk(null);
  if (ask?.kind === "sign") return <SignDialog id={ask.id} onClose={close} />;
  if (ask?.kind === "setting") return <SettingDialog id={ask.id} onClose={close} />;
  if (ask?.kind === "return") return <ReturnDialog id={ask.id} onClose={close} />;
  if (ask?.kind === "propose") return <ProposeDialog rule={ask.rule} onClose={close} />;
  return null;
}
