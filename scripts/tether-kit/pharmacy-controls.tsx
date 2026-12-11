/**
 * Controls (real workspace: /pharmacy/controls/*): Controlled drugs (registers, to fix, balance checks, paper), Shift
 * handover and Investigations. The real register also carries each dose and its residue, and flags doses given
 * sooner than a signed gap; this preview counts units only and leaves every dose and gap out.
 */
import type { CdFlag, FlagKind, PlaceId } from "./pharmacy-data";
import { useState } from "react";

import {
  Button,
  Checkbox,
  DataTable,
  EmptyState,
  Label,
  NumberInput,
  RadioGroup,
  Stat,
  StatRow,
  StatusTabs,
  Stepper,
  Tag,
} from "@/components/tether-kit";
import {
  FormDialog,
  Inset,
  Line,
  Lines,
  Panel,
  PickField,
  Quiet,
  Sub,
  TextField,
  Views,
} from "./desk-frame";
import { medName, NOW, placeName, PLACES, STAFF } from "./pharmacy-data";
import { IN_CHARGE_ONLY, usePharm } from "./pharmacy-desk";
import { MedName, WitnessStep } from "./pharmacy-parts";

/* ─── Controlled drugs ──────────────────────────────────────────────────────────────────────────────── */

const FLAG_TAG: Record<FlagKind, string> = {
  disc: "Count",
  wit: "Witness",
  due: "Check",
  paper: "Paper",
};
const FLAG_ACT: Record<FlagKind, string> = {
  disc: "Resolve",
  wit: "Add the witness",
  due: "Check now",
  paper: "Check",
};
const CHECK_WORD = { ok: "Matches", open: "Not matching", resolved: "Resolved" };
type CdAsk =
  | { kind: "check"; place: PlaceId; flag?: string }
  | { kind: "resolve"; flag: CdFlag }
  | { kind: "witness"; flag: CdFlag }
  | { kind: "paper"; flag: CdFlag }
  | null;

export function CdPage() {
  const { s, say, view, setView } = usePharm();
  const v = view("cd", "register") as "register" | "flags" | "checks" | "paper";
  const [reg, setReg] = useState(s.registers[0]!.id);
  const [ask, setAsk] = useState<CdAsk>(null);
  const open = s.flags.filter((f) => !f.closed);
  const toFix = open.filter((f) => f.kind !== "paper");
  const paper = s.flags.filter((f) => f.kind === "paper");
  const r = s.registers.find((x) => x.id === reg)!;
  const cdPlaces = [...new Set(s.registers.map((x) => x.place))];
  const act = (f: CdFlag) =>
    f.kind === "disc"
      ? setAsk({ kind: "resolve", flag: f })
      : f.kind === "wit"
        ? setAsk({ kind: "witness", flag: f })
        : f.kind === "due"
          ? setAsk({ kind: "check", place: "store", flag: f.id })
          : setAsk({ kind: "paper", flag: f });
  return (
    <>
      <StatRow>
        <Stat
          label="Registers"
          value={s.registers.length}
          note={`${new Set(s.registers.map((x) => x.med)).size} medicines in ${cdPlaces.length} places`}
        />
        <Stat
          label="Movements, last 24 h"
          value={s.registers.reduce(
            (n, x) =>
              n +
              x.entries.filter((e) => e.at.startsWith("Thu 10") || e.at.startsWith("today")).length,
            0,
          )}
        />
        <Stat label="Entries to fix" value={toFix.filter((f) => f.kind !== "due").length} />
        <Stat label="Balance checks due" value={toFix.filter((f) => f.kind === "due").length} />
      </StatRow>
      <Views
        label="Controlled drugs views"
        value={v}
        onChange={(x) => setView("cd", x)}
        tabs={[
          { value: "register", label: "Registers", count: s.registers.length },
          { value: "flags", label: "To fix", count: toFix.length },
          { value: "checks", label: "Balance checks" },
          { value: "paper", label: "Paper", count: paper.filter((f) => !f.closed).length },
        ]}
      />
      {v === "register" ? (
        <Panel
          title={`${medName(r.med)} · ${placeName(r.place)}`}
          aside={`Balance ${r.balance} units · ${r.checked ? `Checked ${r.checked}` : "Never checked"}`}
          actions={
            <>
              <StatusTabs
                label="Registers"
                value={reg}
                onChange={setReg}
                tabs={s.registers.map((x) => ({
                  value: x.id,
                  label: `${medName(x.med).replace("Sample controlled medicine ", "")} · ${placeName(x.place)}`,
                }))}
              />
              <Button size="s" onClick={() => setAsk({ kind: "check", place: r.place })}>
                Balance check
              </Button>
              <Button
                size="s"
                tone="ghost"
                onClick={() => say("Register copy: nothing prints in this preview")}
              >
                Print
              </Button>
            </>
          }
        >
          <DataTable
            label="Register"
            rows={r.entries}
            rowKey={(e) => String(e.no)}
            columns={[
              { key: "no", head: "No.", align: "right", cell: (e) => e.no },
              { key: "at", head: "Date", cell: (e) => e.at },
              {
                key: "what",
                head: "Patient, or from / to",
                primary: true,
                cell: (e) => (
                  <span className="flex flex-col">
                    <span className="text-tk-ink font-medium">{e.what}</span>
                    <span className="text-cap text-tk-ink-3">{e.kind}</span>
                    {e.tags?.length ? (
                      <span className="flex flex-wrap gap-1 pt-0.5">
                        {e.tags.map((t) => (
                          <Tag key={t}>{t}</Tag>
                        ))}
                      </span>
                    ) : null}
                  </span>
                ),
              },
              { key: "in", head: "In", align: "right", cell: (e) => e.qtyIn || "None" },
              { key: "out", head: "Out", align: "right", cell: (e) => e.qtyOut || "None" },
              { key: "bal", head: "Balance", align: "right", cell: (e) => e.balance },
              { key: "by", head: "Signed", cell: (e) => e.by },
              { key: "wit", head: "Witness", cell: (e) => e.witness ?? "None" },
            ]}
          />
          <Quiet>
            The register is the ledger itself: every line is a movement, so the balance cannot drift
            from the stock, and nothing can be deleted. A correction is a new signed line.
          </Quiet>
        </Panel>
      ) : null}
      {v === "flags" ? (
        <Panel
          title="To fix"
          count={toFix.length}
          aside="Most serious first. Each one is closed by a signed action, never deleted."
        >
          {toFix.length ? (
            <Lines label="To fix">
              {toFix.map((f) => (
                <Line
                  key={f.id}
                  title={f.title}
                  note={f.meta}
                  tags={<Label>{FLAG_TAG[f.kind]}</Label>}
                  action={
                    <Button
                      size="s"
                      tone={f === toFix[0] ? "primary" : "secondary"}
                      onClick={() => act(f)}
                    >
                      {FLAG_ACT[f.kind]}
                    </Button>
                  }
                />
              ))}
            </Lines>
          ) : (
            <Quiet>Nothing to fix. Every entry is witnessed and every count matches.</Quiet>
          )}
        </Panel>
      ) : null}
      {v === "checks" ? (
        <>
          <Panel
            title="Places"
            aside="Wards and the dispensary every day, the store weekly, always with a witness."
          >
            <Lines label="Places holding controlled medicines">
              {cdPlaces.map((p) => {
                const last = s.checks.find((c) => c.place === p);
                return (
                  <Line
                    key={p}
                    title={placeName(p)}
                    note={last ? `Last checked ${last.at}` : "Never checked"}
                    action={
                      <Button size="s" onClick={() => setAsk({ kind: "check", place: p })}>
                        Check now
                      </Button>
                    }
                  />
                );
              })}
            </Lines>
          </Panel>
          <Panel title="Balance checks" count={s.checks.length}>
            <DataTable
              label="Balance checks"
              rows={s.checks}
              rowKey={(c) => c.id}
              empty={<EmptyState title="No balance checks yet." />}
              columns={[
                { key: "at", head: "When", cell: (c) => c.at },
                { key: "place", head: "Place", primary: true, cell: (c) => placeName(c.place) },
                { key: "n", head: "Counted", cell: (c) => c.counted },
                {
                  key: "res",
                  head: "Result",
                  cell: (c) => (
                    <Tag state={c.result === "open" ? "doing" : "done"}>{CHECK_WORD[c.result]}</Tag>
                  ),
                },
                { key: "by", head: "Signed", cell: (c) => c.by },
                { key: "wit", head: "Witness", cell: (c) => c.witness },
              ]}
            />
          </Panel>
        </>
      ) : null}
      {v === "paper" ? (
        <Panel
          title="Witnessed on paper during a network cut"
          count={paper.filter((f) => !f.closed).length}
          aside="Each one is checked against the paper register by the in-charge, then confirmed here."
        >
          {paper.length ? (
            <Lines label="Paper witnesses">
              {paper.map((f) => (
                <Line
                  key={f.id}
                  title={f.title}
                  note={f.closed ?? f.meta}
                  tags={
                    <Tag state={f.closed ? "done" : "doing"}>
                      {f.closed ? "Checked" : "For the in-charge"}
                    </Tag>
                  }
                  action={
                    f.closed ? undefined : (
                      <Button size="s" onClick={() => act(f)}>
                        Check
                      </Button>
                    )
                  }
                />
              ))}
            </Lines>
          ) : (
            <Quiet>None. Entries witnessed on paper during a network cut appear here.</Quiet>
          )}
        </Panel>
      ) : null}

      {ask?.kind === "check" ? (
        <BalanceCheckDialog place={ask.place} flag={ask.flag} onClose={() => setAsk(null)} />
      ) : null}
      {ask?.kind === "resolve" ? (
        <ResolveDialog flag={ask.flag} onClose={() => setAsk(null)} />
      ) : null}
      {ask?.kind === "witness" || ask?.kind === "paper" ? (
        <LateWitnessDialog
          flag={ask.flag}
          paper={ask.kind === "paper"}
          onClose={() => setAsk(null)}
        />
      ) : null}
    </>
  );
}

function BalanceCheckDialog({
  place,
  flag,
  onClose,
}: {
  place: PlaceId;
  flag?: string;
  onClose: () => void;
}) {
  const { s, mut, say, me } = usePharm();
  const regs = s.registers.filter((r) => r.place === place);
  const [n, setN] = useState<Record<string, string>>({});
  const [compared, setCompared] = useState(false);
  const [witness, setWitness] = useState<string | null>(null);
  const all = regs.every((r) => (n[r.id] ?? "").trim());
  const diffs = regs.filter((r) => Number(n[r.id]) !== r.balance);
  const short = (r: (typeof regs)[number]) =>
    medName(r.med).replace("Sample controlled medicine ", "");
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Balance check · ${placeName(place)}`}
      description="Count what is physically there first. The register's figure shows only after you have counted."
      submit="Sign and ask a witness"
      missing={
        !regs.length
          ? "No controlled medicine is held here."
          : !all
            ? "Count every medicine first"
            : !compared
              ? "Compare with the register"
              : !witness
                ? "Choose who is witnessing"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          d.checks.unshift({
            id: `ck${d.seq}`,
            at: `today ${NOW.time}`,
            place,
            counted: regs
              .map(
                (r) =>
                  `${short(r)} ${n[r.id]}${Number(n[r.id]) !== r.balance ? ` (reg. ${r.balance})` : ""}`,
              )
              .join(" · "),
            result: diffs.length ? "open" : "ok",
            by: me,
            witness: witness!,
          });
          for (const r of d.registers)
            if (r.place === place && Number(n[r.id]) === r.balance) r.checked = `today ${NOW.time}`;
          if (flag)
            d.flags.find((f) => f.id === flag)!.closed = `Checked today ${NOW.time} by ${me}`;
          for (const r of diffs) {
            d.seq += 1;
            d.flags.unshift({
              id: `fl${d.seq}`,
              kind: "disc",
              title: `${medName(r.med)} at ${placeName(place)}: counted ${n[r.id]}, register says ${r.balance}`,
              meta: `counted today ${NOW.time} by ${me}`,
              register: r.id,
            });
            d.cases.unshift({
              id: `CS-0${d.seq}`,
              title: `${medName(r.med)} at ${placeName(place)}: counted ${n[r.id]}, register ${r.balance}`,
              sev: "high",
              src: "Controlled-drug balance check",
              found: `today ${NOW.time}`,
              by: me,
              owner: null,
              status: "new",
              due: "Due in 24 h",
              steps: [{ at: `today ${NOW.time}`, what: "Case opened", by: "MedSync" }],
            });
          }
        });
        say(
          diffs.length
            ? `Check saved. ${diffs.length} not matching: flagged, and a case is open for the in-charge.`
            : "Check saved. All match.",
        );
        onClose();
      }}
    >
      {regs.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="min-w-0 flex-1 basis-48">
            <MedName id={r.med} />
          </span>
          <NumberInput
            label={`Counted, ${medName(r.med)}`}
            value={n[r.id] ?? ""}
            onChange={(x) => {
              setCompared(false);
              setN((o) => ({ ...o, [r.id]: x }));
            }}
            unit="units"
            min={0}
          />
          <span className="text-cap text-tk-ink-2 w-28">
            {!compared
              ? "Register hidden"
              : Number(n[r.id]) === r.balance
                ? "Matches"
                : `Register ${r.balance}`}
          </span>
        </div>
      ))}
      <span>
        <Button
          size="s"
          disabledReason={all ? undefined : "Count every medicine first"}
          onClick={() => setCompared(true)}
        >
          Compare with the register
        </Button>
      </span>
      {compared ? (
        <p className="text-cap text-tk-ink-2 m-0">
          {diffs.length
            ? `${diffs.length} not matching: saving flags them and opens a case for the in-charge.`
            : "All match."}
        </p>
      ) : null}
      {compared ? (
        <WitnessStep
          what={`Balance check · ${placeName(place)}`}
          value={witness}
          onChange={setWitness}
        />
      ) : null}
    </FormDialog>
  );
}

function ResolveDialog({ flag, onClose }: { flag: CdFlag; onClose: () => void }) {
  const { mut, say, me, inCharge } = usePharm();
  const [found, setFound] = useState<string | null>(null);
  const [incident, setIncident] = useState("");
  const [witness, setWitness] = useState<string | null>(null);
  const loss = found === "Confirmed loss" || found === "Confirmed excess";
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Resolve a count that does not match"
      description={flag.meta}
      submit="Sign and ask a witness"
      missing={
        !found
          ? "Choose what was found"
          : loss && incident.trim().length < 3
            ? "Type the incident report number"
            : !witness
              ? "Choose who is witnessing"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.flags.find((f) => f.id === flag.id)!.closed =
            `Resolved: ${found} · ${me}, today ${NOW.time}`;
          const ck = d.checks.find((c) => c.result === "open");
          if (ck) ck.result = "resolved";
          const cs = d.cases.find((c) => c.status !== "closed" && c.src.startsWith("Controlled"));
          if (cs) cs.fixed = `Number fixed: ${found!.toLowerCase()} · ${me}, today ${NOW.time}`;
        });
        say("Resolved. The case records why it happened.");
        onClose();
      }}
    >
      <Inset>
        <span className="font-medium">{flag.title}</span>
      </Inset>
      <Sub>What was found</Sub>
      <RadioGroup
        label="What was found"
        value={found}
        onChange={setFound}
        options={[
          { value: "Recounted: it matches", label: "Recounted: it matches" },
          {
            value: "A movement was not entered",
            label: "It was given but not entered",
            note: "Saved as a late entry, marked late in the register for good.",
          },
          {
            value: "Confirmed loss",
            label: "Confirmed loss",
            disabledReason: inCharge ? undefined : "Only the in-charge pharmacist can sign a loss.",
          },
          {
            value: "Confirmed excess",
            label: "Confirmed excess",
            disabledReason: inCharge ? undefined : "Only the in-charge pharmacist can sign a loss.",
          },
        ]}
      />
      {loss ? (
        <TextField
          label="Incident report number"
          hint="The one thing typed: it links this line to the incident report."
          value={incident}
          onChange={setIncident}
        />
      ) : null}
      {found ? (
        <WitnessStep what={`Resolving: ${found}`} value={witness} onChange={setWitness} />
      ) : null}
    </FormDialog>
  );
}

function LateWitnessDialog({
  flag,
  paper,
  onClose,
}: {
  flag: CdFlag;
  paper: boolean;
  onClose: () => void;
}) {
  const { mut, say, me, inCharge } = usePharm();
  const [witness, setWitness] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  return (
    <FormDialog
      open
      onClose={onClose}
      title={paper ? "Check a paper witness" : "Add the missing witness"}
      description={flag.meta}
      submit={paper ? "Confirm it matches the register" : "Save, marked as late"}
      missing={
        paper
          ? !inCharge
            ? IN_CHARGE_ONLY
            : ok
              ? undefined
              : "Tick that it matches the paper register"
          : witness
            ? undefined
            : "Choose who is witnessing"
      }
      onSubmit={() => {
        mut((d) => {
          d.flags.find((f) => f.id === flag.id)!.closed = paper
            ? `Matches the register · checked by ${me}, today ${NOW.time}`
            : `Witness added late: ${witness} · today ${NOW.time}`;
          if (!paper)
            for (const r of d.registers)
              for (const e of r.entries)
                if (e.witness === null) {
                  e.witness = witness;
                  e.tags = [...(e.tags ?? []), "Witness added late"];
                }
        });
        say(paper ? "Checked." : "Saved, marked as late.");
        onClose();
      }}
    >
      <Inset>
        <span className="font-medium">{flag.title}</span>
      </Inset>
      {paper ? (
        <Checkbox
          label="The entry matches the paper controlled-drugs register"
          checked={ok}
          onChange={(e) => setOk(e.target.checked)}
        />
      ) : (
        <WitnessStep what={flag.title} value={witness} onChange={setWitness} />
      )}
    </FormDialog>
  );
}

/* ─── Shift handover ────────────────────────────────────────────────────────────────────────────────── */

const HO_WORD = {
  ok: "Matches",
  open: "Not matching",
  pending: "Waiting to accept",
  missed: "Missed",
};
const MISS_REASONS = [
  "Done on paper: paper sheet attached",
  "Same person covered both shifts",
  "Not done: reported to the in-charge",
];

export function HandoverPage() {
  const { s, mut, say, inCharge } = usePharm();
  const [start, setStart] = useState(false);
  const [explain, setExplain] = useState<string | null>(null);
  const [why, setWhy] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const station = placeName(s.station);
  const missed = s.handovers.filter((h) => h.result === "missed" && !h.explained);
  const log = inCharge ? s.handovers : s.handovers.filter((h) => h.place === s.station);
  return (
    <>
      <StatRow>
        <Stat
          label="Stations handed over at 08:00"
          value={`${s.handovers.filter((h) => h.at.includes("08:00")).length} of ${PLACES.filter((p) => p.live).length}`}
        />
        <Stat label="Missed in the last 36 h" value={missed.length} />
        <Stat
          label="Counts not matching"
          value={s.handovers.filter((h) => h.result === "open").length}
        />
        <Stat
          label="Handovers signed today"
          value={
            s.handovers.filter((h) => h.at.startsWith("Fri 11") || h.at.startsWith("today")).length
          }
        />
      </StatRow>
      <Panel
        title="Your station"
        aside={`${station} · day shift (08:00–17:00)`}
        actions={
          <Button
            size="s"
            tone="primary"
            disabledReason={s.handoverSent ? `Waiting for ${s.handoverSent} to accept` : undefined}
            onClick={() => setStart(true)}
          >
            Hand over now
          </Button>
        }
      >
        <Lines label="Your station">
          <Line
            title="Next handover at 17:00"
            note="Count, keys and open items, signed by both shifts"
            tags={
              s.handoverSent ? (
                <Tag state="doing">Waiting for {s.handoverSent} to accept</Tag>
              ) : (
                <Tag>Due at 17:00</Tag>
              )
            }
            action={
              s.handoverSent ? (
                <Button
                  size="s"
                  onClick={() => {
                    mut((d) => {
                      const h = d.handovers.find((x) => x.result === "pending");
                      if (h) h.result = "ok";
                      d.handoverSent = null;
                    });
                    say("Accepted. The handover is in the log.");
                  }}
                >
                  Demo: {s.handoverSent} accepts
                </Button>
              ) : undefined
            }
          />
        </Lines>
        <Quiet>
          You hand over only the station you are working at. Handovers at other stations and on the
          wards are overseen by the in-charge pharmacist.
        </Quiet>
      </Panel>
      {inCharge ? (
        <Panel
          title="To act on, all stations"
          count={missed.length}
          aside="Closed by a signed explanation, never deleted."
        >
          {missed.length ? (
            <Lines label="To act on">
              {missed.map((h, i) => (
                <Line
                  key={h.id}
                  title={`No handover recorded: ${placeName(h.place)} at ${h.at}`}
                  note="Nobody signed one shift over to the next: the count, the keys and the seal are unaccounted for"
                  tags={<Label>Missed</Label>}
                  action={
                    <Button
                      size="s"
                      tone={i ? "secondary" : "primary"}
                      onClick={() => {
                        setWhy(null);
                        setNote("");
                        setExplain(h.id);
                      }}
                    >
                      Explain
                    </Button>
                  }
                />
              ))}
            </Lines>
          ) : (
            <Quiet>Every handover done and every count matched.</Quiet>
          )}
        </Panel>
      ) : null}
      <Panel title={inCharge ? "Handover log" : `Handover log · ${station}`} count={log.length}>
        <DataTable
          label="Handover log"
          rows={log}
          rowKey={(h) => h.id}
          empty={<EmptyState title="No handover recorded at this station yet." />}
          columns={[
            { key: "at", head: "When", cell: (h) => h.at },
            { key: "place", head: "Place", primary: true, cell: (h) => placeName(h.place) },
            { key: "who", head: "Handed over → taken over", cell: (h) => `${h.from} → ${h.to}` },
            { key: "n", head: "Counted", cell: (h) => h.counted },
            { key: "keys", head: "Keys · seal", cell: (h) => h.keys },
            { key: "items", head: "Open items", align: "right", cell: (h) => h.items },
            {
              key: "res",
              head: "Result",
              cell: (h) => (
                <span className="flex flex-col gap-0.5">
                  <span>
                    <Tag
                      state={h.result === "ok" ? "done" : h.result === "pending" ? "live" : "doing"}
                    >
                      {HO_WORD[h.result]}
                    </Tag>
                  </span>
                  {h.explained ? (
                    <span className="text-cap text-tk-ink-3">Explained: {h.explained}</span>
                  ) : null}
                </span>
              ),
            },
          ]}
        />
      </Panel>
      {start ? <HandoverDialog onClose={() => setStart(false)} /> : null}
      <FormDialog
        open={!!explain}
        onClose={() => setExplain(null)}
        title="Missed handover"
        description="The missed slot stays in the history with this explanation and your name."
        submit="Save"
        missing={
          !why
            ? "Choose what happened"
            : why.startsWith("Not done") && note.trim().length < 3
              ? "Write a note (required)"
              : undefined
        }
        onSubmit={() => {
          mut((d) => {
            d.handovers.find((h) => h.id === explain)!.explained = why!;
          });
          say("Recorded.");
          setExplain(null);
        }}
      >
        <Sub>What happened</Sub>
        <RadioGroup
          label="What happened"
          value={why}
          onChange={setWhy}
          options={MISS_REASONS.map((x) => ({ value: x, label: x }))}
        />
        <TextField
          label="Note"
          optional={!why?.startsWith("Not done")}
          value={note}
          onChange={setNote}
          rows={2}
        />
      </FormDialog>
    </>
  );
}

function HandoverDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = usePharm();
  const station = placeName(s.station);
  const regs = s.registers.filter((r) => r.place === s.station);
  const items = s.flags.filter(
    (f) => !f.closed && f.register && regs.some((r) => r.id === f.register),
  );
  const [to, setTo] = useState("");
  const [n, setN] = useState<Record<string, string>>({});
  const [compared, setCompared] = useState(false);
  const [keys, setKeys] = useState(false);
  const [seal, setSeal] = useState(false);
  const [seen, setSeen] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const counted = regs.every((r) => (n[r.id] ?? "").trim());
  const diffs = regs.filter((r) => Number(n[r.id]) !== r.balance);
  const step = (ok: boolean, current: boolean) => (ok ? "done" : current ? "current" : "todo");
  const s1 = !!to;
  const s2 = counted && compared;
  const s3 = keys && seal;
  const s4 = seen.length === items.length;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Shift handover · ${station}`}
      description="The day shift hands over to the night shift · due 17:00. Mid-shift, someone is leaving early or handing the keys to a colleague."
      submit={to ? `Sign and send to ${to}` : "Sign and send"}
      missing={
        !s1
          ? "Choose who is taking over"
          : !counted
            ? "Count every item"
            : !compared
              ? "Compare the count"
              : !keys
                ? "Hand over the keys"
                : !seal
                  ? "Check the emergency tray seal"
                  : !s4
                    ? "Go through every open item"
                    : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          d.handovers.unshift({
            id: `h${d.seq}`,
            at: `today ${NOW.time}`,
            place: d.station,
            from: me,
            to,
            counted:
              regs
                .map(
                  (r) => `${medName(r.med).replace("Sample controlled medicine ", "")} ${n[r.id]}`,
                )
                .join(" · ") || "Keys only",
            keys: "Keys handed over · Seal intact",
            items: items.length,
            result: "pending",
          });
          d.handoverSent = to;
        });
        say(`Sent. ${to} accepts on their own screen.`);
        onClose();
      }}
    >
      <Stepper
        label="Handover steps"
        steps={[
          { id: "1", label: "Who", state: step(s1, true) },
          { id: "2", label: "Count together", state: step(s2, s1) },
          { id: "3", label: "Keys and seal", state: step(s3, s1 && s2) },
          { id: "4", label: `Open items (${items.length})`, state: step(s4 && s3, s1 && s2 && s3) },
          { id: "5", label: "Notes", state: "todo" },
        ]}
      />
      <div className="grid items-start gap-4 @3xl:grid-cols-2">
        <div className="flex flex-col gap-3">
          <Sub aside={`Handing over: ${me}`}>1 · Who</Sub>
          <PickField
            label="Taking over: staff on duty from 17:00"
            hint="From the duty roster. Someone not on duty at that time can't take over."
            value={to}
            onChange={setTo}
            placeholder="Choose who is taking over"
            options={STAFF.filter((p) => p.name !== me && p.role !== "Nurse in-charge").map(
              (p) => ({
                value: p.name,
                label: `${p.name} · ${p.role}`,
              }),
            )}
          />
          <Sub aside="The person taking over counts.">2 · Count together</Sub>
          {regs.length ? (
            regs.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="min-w-0 flex-1 basis-40">
                  <MedName id={r.med} />
                </span>
                <NumberInput
                  label={`Counted, ${medName(r.med)}`}
                  value={n[r.id] ?? ""}
                  onChange={(x) => {
                    setCompared(false);
                    setN((o) => ({ ...o, [r.id]: x }));
                  }}
                  unit="units"
                  min={0}
                />
                <span className="text-cap text-tk-ink-2 w-24">
                  {!compared
                    ? "Ledger hidden"
                    : Number(n[r.id]) === r.balance
                      ? "Matches"
                      : `Ledger ${r.balance}`}
                </span>
              </div>
            ))
          ) : (
            <p className="text-cap text-tk-ink-3 m-0">Keys only: nothing to count here.</p>
          )}
          <span>
            <Button
              size="s"
              disabledReason={counted ? undefined : "Count every item"}
              onClick={() => setCompared(true)}
            >
              Compare with the ledger
            </Button>
          </span>
          {compared ? (
            <p className="text-cap text-tk-ink-2 m-0">
              {diffs.length
                ? `${diffs.length} not matching: you can still hand over, and the difference is flagged.`
                : "Everything matches."}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-3">
          <Sub>3 · Keys and seal</Sub>
          <Checkbox
            label="Controlled-drugs cupboard key handed over"
            checked={keys}
            onChange={(e) => setKeys(e.target.checked)}
          />
          <Checkbox
            label="Emergency tray: seal intact"
            note="Opened and resealed? Type the new seal number in the notes."
            checked={seal}
            onChange={(e) => setSeal(e.target.checked)}
          />
          <Sub aside="Tick each one as it is explained.">4 · Open items ({items.length})</Sub>
          {items.length ? (
            items.map((f) => (
              <Checkbox
                key={f.id}
                label={f.title}
                note="Controlled drugs, to fix"
                checked={seen.includes(f.id)}
                onChange={(e) =>
                  setSeen((x) => (e.target.checked ? [...x, f.id] : x.filter((y) => y !== f.id)))
                }
              />
            ))
          ) : (
            <p className="text-cap text-tk-ink-3 m-0">Nothing open at {station}.</p>
          )}
          <Sub>5 · Notes for the next shift</Sub>
          <TextField
            label="Notes"
            optional
            value={notes}
            onChange={setNotes}
            rows={2}
            placeholder="Anything else they need to know"
          />
        </div>
      </div>
    </FormDialog>
  );
}
