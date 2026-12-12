/**
 * Set-up (live: /lab/setup and its pages). What waits for a signature first: the author never signs their own
 * draft, a signature needs a fresh second factor, and clinical rules wait for the CSO after the lead. Then the
 * lab's settings by group. Values are "from the signed catalogue" and the demo shows no number for any of them.
 */
import type { Page, SignItem } from "./lab-data";
import { useState } from "react";
import { CheckIcon, PenLineIcon, Undo2Icon } from "lucide-react";

import { Button, cx, ICON, Input, NUM, Tag } from "@/components/tether-kit";
import { FormDialog, TextField, Views } from "./desk-frame";
import { CARD, DialogCols, FilterChip } from "./desk-parts";
import { LEAD_ONLY, log, NOW, useLab } from "./lab-data";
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
    note: "By age and sex. From the signed catalogue; none shown here.",
  },
  {
    id: "limits",
    group: "Result safety",
    title: "Critical limits",
    note: "Results beyond them are phoned with read-back. From the signed catalogue.",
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
    note: "Expiry warning window: not set. Minimum stock per item.",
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

export function SetupPage() {
  const { s, setAsk, view, setView, go } = useLab();
  const onMenu = Object.keys(s.menu.entries).length;
  const status = (r: Rule): { word: string; draft?: boolean } => {
    const waiting = s.signs.filter(
      (g) => !g.signed && (g.group === r.group || g.title.startsWith(r.title)),
    );
    if (r.id === "menu") return { word: onMenu ? `${onMenu} tests` : "No tests yet" };
    if (r.id === "profiles") return { word: `${s.menu.profiles.length} profiles` };
    if (r.id === "lots") return { word: "Expiry window not set", draft: true };
    if (r.id === "partners") return { word: `${s.partners.length} partners` };
    if (r.id === "connections")
      return { word: `${s.connections.filter((c) => c.state === "connected").length} live` };
    if (r.id === "research") return { word: "Not simulated" };
    if (waiting.some((g) => g.title.startsWith(r.title)))
      return { word: "Draft waiting", draft: true };
    if (r.id === "qc" && s.plans.some((p) => !p.signed))
      return { word: "Draft to sign", draft: true };
    return { word: "Signed (sample)" };
  };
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
      {v === "sign" ? (
        <SignQueue />
      ) : (
        <div className="flex flex-col gap-5">
          <div className="grid items-start gap-4 @3xl:grid-cols-2">
            {[...new Set(RULES.map((r) => r.group))].map((grp) => (
              <section key={grp} aria-label={grp} className={cx(CARD, "flex flex-col")}>
                <span className="border-tk-line flex flex-wrap items-baseline gap-x-2 border-b px-4 py-2.5">
                  <h2 className="text-ui text-tk-ink m-0 font-semibold">{grp}</h2>
                  <span className="text-cap text-tk-ink-3">{GROUP_NOTE[grp]}</span>
                </span>
                <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                  {RULES.filter((r) => r.group === grp).map((r) => (
                    <li
                      key={r.id}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2"
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-ui text-tk-ink flex flex-wrap items-center gap-2">
                          {r.title}
                          <Tag state={status(r).draft ? "doing" : undefined}>{status(r).word}</Tag>
                        </span>
                        <span className="text-cap text-tk-ink-3">{r.note}</span>
                      </span>
                      {r.to ? (
                        <Button size="s" tone="ghost" onClick={() => go(...r.to!)}>
                          Open
                        </Button>
                      ) : (
                        <Button
                          size="s"
                          tone="ghost"
                          aria-label={`Propose a change to ${r.title}`}
                          onClick={() => setAsk({ kind: "propose", rule: r.id })}
                        >
                          Propose a change
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      )}
    </>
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

function ProposeDialog({ rule, onClose }: { rule: string; onClose: () => void }) {
  const { mut, say, me } = useLab();
  const r = RULES.find((x) => x.id === rule)!;
  const [what, setWhat] = useState("");
  const [why, setWhy] = useState("");
  const clinical = ["ranges", "limits", "delta", "release", "contacts"].includes(r.id);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Propose a change · ${r.title}`}
      description="A proposal is a draft. It changes nothing until it is signed by someone other than you."
      submit="Save the draft"
      missing={
        what.trim().length < 6
          ? "Say what should change"
          : why.trim().length < 6
            ? "Say why, with the source"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          d.signs.unshift({
            id: `sg${d.seq}`,
            group: r.group,
            title: `${r.title}, proposed change`,
            author: me,
            second: clinical ? "CSO" : "Second lead",
            effect: what.trim(),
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
          <Recorded
            head={`Draft · ${r.title}`}
            lines={[
              what.trim() || "…",
              `Why: ${why.trim() || "…"}`,
              "You cannot sign it yourself",
              clinical ? "The lead signs, then the CSO" : "The lead signs, then a second lead",
              byLine(me),
            ]}
            after="Clinical values are never typed into the demo; the signed catalogue holds them."
          />
        }
      >
        <span className="text-cap text-tk-ink-3">{r.note}</span>
        <TextField label="What should change" value={what} onChange={setWhat} rows={3} />
        <TextField
          label="Why, and the source"
          value={why}
          onChange={setWhy}
          rows={2}
          placeholder="For example: the maker's new insert, or a CSO decision"
        />
      </DialogCols>
    </FormDialog>
  );
}

export function SetupDialogs() {
  const { ask, setAsk } = useLab();
  const close = () => setAsk(null);
  if (ask?.kind === "sign") return <SignDialog id={ask.id} onClose={close} />;
  if (ask?.kind === "return") return <ReturnDialog id={ask.id} onClose={close} />;
  if (ask?.kind === "propose") return <ProposeDialog rule={ask.rule} onClose={close} />;
  return null;
}
