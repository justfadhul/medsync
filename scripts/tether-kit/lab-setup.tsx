/**
 * Set-up (live: /lab/setup and its pages). What waits for a signature first: the author never signs their own
 * draft, a signature needs a fresh second factor, and clinical rules wait for the CSO after the lead. Then the
 * lab's settings by group. Values are "from the signed catalogue" and the demo shows no number for any of them.
 */
import type { Page, SignItem } from "./lab-data";
import { useState } from "react";
import { PenLineIcon } from "lucide-react";

import { Button, cx, Input, NUM, Tag } from "@/components/tether-kit";
import { FormDialog, TextField, Views } from "./desk-frame";
import { CARD, DialogCols, PeekFacts, PeekTable } from "./desk-parts";
import { LEAD_ONLY, log, NOW, useLab } from "./lab-data";
import { MenuWhy } from "./lab-menu";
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
  const { s, me, lead, setAsk, view, setView, go } = useLab();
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
  const [open, setOpen] = useState<string | null>(null);
  const why = (g: SignItem) =>
    g.author === me
      ? "You wrote this draft. Someone else signs it."
      : !lead
        ? LEAD_ONLY
        : g.signed
          ? `Signed by ${g.signed}; waits for the ${g.second}`
          : undefined;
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
            count: s.signs.filter((g) => !g.signed).length,
          },
          { value: "settings", label: "Settings" },
        ]}
      />
      <span className="text-cap text-tk-ink-3 -mt-2">
        Only the laboratory lead changes Set-up. Every change is a draft until it is signed, and a
        fresh authenticator code is asked at signing.
      </span>
      {v === "sign" ? (
        <PeekTable<SignItem>
          label="Waiting for a signature"
          cols={[
            {
              key: "t",
              head: "Draft",
              cell: (g) => (
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-ui text-tk-ink font-semibold">{g.title}</span>
                  <span className="text-cap text-tk-ink-3">Written by {g.author}</span>
                  <span className="flex flex-wrap gap-1">
                    {g.signed ? (
                      <Tag state="doing">Waits for the {g.second}</Tag>
                    ) : (
                      <Tag>Waits for the lead</Tag>
                    )}
                  </span>
                </span>
              ),
            },
            { key: "e", head: "What it changes", wide: true, cell: (g) => g.effect },
            {
              key: "w",
              head: "Second signer",
              wide: true,
              cell: (g) => (
                <span className="flex flex-col">
                  <span>{g.second}</span>
                  <span className="text-cap text-tk-ink-3">Drafted by {g.author}</span>
                </span>
              ),
            },
          ]}
          groups={[...new Set(s.signs.map((g) => g.group))].map((t) => ({
            title: t,
            rows: s.signs.filter((g) => g.group === t),
          }))}
          rowKey={(g) => g.id}
          open={open}
          onOpen={setOpen}
          empty="Nothing waits for a signature."
          peek={(g) => (
            <>
              <PeekFacts
                items={[
                  ["What it changes", g.effect],
                  ["Written by", g.author],
                  ["Lead", g.signed ?? "Not yet"],
                  ["Then", g.second],
                ]}
              />
              <span>
                <Button
                  size="s"
                  tone="primary"
                  disabledReason={why(g)}
                  onClick={() => setAsk({ kind: "sign", id: g.id })}
                >
                  <PenLineIcon aria-hidden className="size-4" /> Sign
                </Button>
              </span>
            </>
          )}
        />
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
          <section
            aria-label="Set up tests, not results"
            className={cx(CARD, "flex flex-col gap-2 p-4")}
          >
            <h2 className="text-head text-tk-ink m-0 font-semibold">Set up tests, not results</h2>
            <MenuWhy />
          </section>
        </div>
      )}
    </>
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
  if (ask?.kind === "propose") return <ProposeDialog rule={ask.rule} onClose={close} />;
  return null;
}
