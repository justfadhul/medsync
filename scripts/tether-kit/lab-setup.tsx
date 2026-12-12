/**
 * Set-up (live: /lab/setup and its pages). What waits for a signature first: the author never signs their own
 * draft, a signature needs a fresh second factor, and clinical rules wait for the CSO after the lead. Then the
 * lab's settings by group. Values are "from the signed catalogue" and the demo shows no number for any of them.
 */
import type { SignItem } from "./lab-data";
import { useState } from "react";
import { PenLineIcon } from "lucide-react";

import { Button, cx, Input, NUM, Tag } from "@/components/tether-kit";
import { FormDialog, TextField, Views } from "./desk-frame";
import { DialogCols, PeekFacts, PeekTable, Related } from "./desk-parts";
import { LEAD_ONLY, log, NOW, useLab } from "./lab-data";
import { byLine, Recorded } from "./lab-parts";

interface Rule {
  id: string;
  group: string;
  title: string;
  note: string;
}
const RULES: Rule[] = [
  {
    id: "cat",
    group: "Catalogue and menu",
    title: "Test catalogue",
    note: "Names, specimens, units and decimals. From the signed catalogue.",
  },
  {
    id: "menu",
    group: "Catalogue and menu",
    title: "Order menu and profiles",
    note: "What wards can order, and the profiles that group tests.",
  },
  {
    id: "ranges",
    group: "Ranges and limits",
    title: "Reference ranges",
    note: "By age and sex. From the signed catalogue; none shown here.",
  },
  {
    id: "limits",
    group: "Ranges and limits",
    title: "Critical limits",
    note: "Results beyond them are phoned with read-back. From the signed catalogue.",
  },
  {
    id: "contacts",
    group: "Criticals and contacts",
    title: "Who is phoned, in what order",
    note: "The orderer, then department contacts, then hospital contacts.",
  },
  {
    id: "delta",
    group: "Delta rules",
    title: "Delta rules",
    note: "A large change from the last result holds release until decided.",
  },
  {
    id: "release",
    group: "Patient release",
    title: "Results patients can see",
    note: "Which tests reach the patient app, and after how long.",
  },
  {
    id: "analysers",
    group: "Analysers and connections",
    title: "Analysers and their tests",
    note: "Pairing is done with the maker; the menu follows an analyser that is down.",
  },
  {
    id: "hmis",
    group: "HMIS mapping",
    title: "HMIS 105 mapping",
    note: "Which desk counts fill which form cells. Proposed, not signed.",
  },
  {
    id: "times",
    group: "Settings",
    title: "Stated turnaround times",
    note: "Per test. Sample in this demo.",
  },
  {
    id: "undo",
    group: "Settings",
    title: "Undo window for a receipt",
    note: "A wrong receipt can be undone for five minutes.",
  },
];

export function SetupPage() {
  const { s, me, lead, setAsk, view, setView } = useLab();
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
        <div className="flex flex-col gap-4">
          {[...new Set(RULES.map((r) => r.group))].map((grp) => (
            <section key={grp} className="flex flex-col gap-1.5">
              <span className="text-cap text-tk-ink-3 font-medium">{grp}</span>
              <Related
                rows={RULES.filter((r) => r.group === grp).map((r) => ({
                  key: r.id,
                  title: (
                    <span className="flex flex-wrap items-center gap-2">
                      {r.title}
                      {s.signs.some((g) => g.title.startsWith(r.title) && !g.signed) ? (
                        <Tag>Draft waiting</Tag>
                      ) : null}
                    </span>
                  ),
                  note: r.note,
                  action: (
                    <Button
                      size="s"
                      tone="ghost"
                      aria-label={`Propose a change to ${r.title}`}
                      onClick={() => setAsk({ kind: "propose", rule: r.id })}
                    >
                      Propose a change
                    </Button>
                  ),
                }))}
                empty=""
              />
            </section>
          ))}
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
