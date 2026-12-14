/**
 * One transfusion request, as the bench works it: the patient band with the group on file, the sample check
 * (WHO 2001, figure 6.5), the group-check rule for first-time patients (BSH 2012, 7.2.1), the forward and reverse
 * group with the interpretation computed from the reactions, the antibody screen, units chosen by the rule table and
 * crossmatched, then issue and what came back. A discrepancy blocks group-specific issue until it is resolved.
 */
import type { LabState } from "./lab-data";
import type { Allocation, SampleCheck, TxRequest, TxSample } from "./lab-transfusion-data";
import type { BloodGroup, Reactions, Rx, Screen, XmMethod } from "./lab-transfusion-rules";
import { useState } from "react";

import { Button, Checkbox, Code, StatusTag, Tag } from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, TextField } from "./desk-frame";
import { PeekFacts, Related } from "./desk-parts";
import { LEAD_ONLY, NOW, useLab } from "./lab-data";
import { opts } from "./lab-parts";
import {
  checked,
  compatFor,
  dayWord,
  groupOf,
  issueBlocks,
  readyUnits,
  samplesOf,
  stageOf,
  TX_KIND_WORD,
  txMore,
  txPt,
  unitOf,
  validity,
} from "./lab-transfusion-data";
import {
  CompatWord,
  GroupText,
  ReqFlags,
  StageTag,
  txLog,
  UrgencyTag,
} from "./lab-transfusion-parts";
import {
  COMPONENT_WORD,
  EI_WHY,
  groupKey,
  GROUPS,
  groupShort,
  groupWord,
  interpret,
  isBlocked,
  issueLimits,
  NO_RX,
  RED,
  RX_ROWS,
  RX_WORD,
  SAMPLE_NOTE,
  SCREEN_WORD,
  SRC,
  XM_WORD,
} from "./lab-transfusion-rules";

const RECENT_WORD = { yes: "Yes", no: "No", unknown: "Not known" } as const;

function Section({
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
      className="border-tk-line flex min-w-0 flex-col gap-2 border-t pt-3"
      aria-label={title}
    >
      <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-ui text-tk-ink m-0 font-semibold">{title}</h3>
        {aside ? <span className="text-cap text-tk-ink-3">{aside}</span> : null}
      </span>
      {children}
    </section>
  );
}

const reqOf = (d: LabState, id: string) => d.tx.requests.find((x) => x.id === id)!;

export function TxRequestDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, setAsk } = useLab();
  const tx = s.tx;
  const r = tx.requests.find((x) => x.id === id);
  if (!r) return null;
  const p = txPt(r.pt);
  const g = groupOf(tx, r);
  const st = stageOf(tx, r);
  const blocks = issueBlocks(tx, r);
  const done = st === "transfused" || st === "returned" || st === "rejected";
  const xm = r.kind === "xm";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`${TX_KIND_WORD[r.kind]} · ${r.id}`}
      description={`${r.ward} · received ${r.receivedAt}`}
      submit={xm && !done ? "Issue" : undefined}
      missing={blocks[0]}
      onSubmit={() => setAsk({ kind: "tx_issue", id: r.id })}
      extra={
        xm && !done && st !== "issued" ? (
          <Button onClick={() => setAsk({ kind: "tx_emergency", req: r.id })}>
            Emergency group O
          </Button>
        ) : undefined
      }
    >
      <div className="bg-tk-sunk rounded-ctl flex flex-col gap-1 px-3 py-2">
        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <span className="text-title text-tk-ink font-semibold">{p.name}</span>
          <span className="text-cap text-tk-ink-2">{txMore(r.pt)}</span>
        </span>
        <span className="text-cap text-tk-ink-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          {g.onFile ? (
            <>
              Group on file: <GroupText g={g.onFile} full /> ({tx.history[r.pt]!.when})
            </>
          ) : (
            "No group on file: a first-time patient here"
          )}
          {p.antibody ? <StatusTag tone="caution">{p.antibody}</StatusTag> : null}
        </span>
      </div>
      <PeekFacts
        items={[
          [
            "Asked for",
            xm
              ? `${r.units} × ${COMPONENT_WORD[r.component].toLowerCase()}`
              : "Group, screen and hold",
          ],
          ["Urgency", <UrgencyTag key="u" r={r} />],
          ["Needed", r.neededBy],
          ["Doctor", r.doctor],
          ["Reason on the form", r.reason],
          ["Transfused or pregnant in 3 months", RECENT_WORD[r.recent]],
          ["Sample valid", validity(r).word],
          [
            "Stage",
            <span key="s" className="flex flex-wrap gap-1">
              <StageTag tx={tx} r={r} />
              <ReqFlags s={s} r={r} />
            </span>,
          ],
        ]}
      />
      {xm && !done && blocks.length ? (
        <div className="flex flex-col gap-0.5" role="status">
          <span className="text-cap text-tk-ink-2 font-medium">Before issue</span>
          {blocks.map((b) => (
            <span key={b} className="text-cap text-tk-ink-2">
              · {b}
            </span>
          ))}
        </div>
      ) : null}
      {r.emergency ? <EmergencyNote r={r} /> : null}
      <SampleSection r={r} />
      <GroupSection r={r} />
      {RED.includes(r.component) || r.kind === "gs" ? <ScreenSection r={r} /> : null}
      {xm ? <UnitsSection r={r} /> : null}
      {xm ? <IssuedSection r={r} /> : null}
      <Section title="History">
        <Related
          empty="Nothing yet."
          rows={r.log.map((l, i) => ({
            key: `${i}`,
            title: l.what,
            note: `${l.at} · ${l.who}`,
          }))}
        />
      </Section>
    </FormDialog>
  );
}

function EmergencyNote({ r }: { r: TxRequest }) {
  const e = r.emergency!;
  return (
    <div className="bg-tk-sunk rounded-ctl flex flex-col gap-0.5 px-3 py-2">
      <span className="text-ui text-tk-ink flex flex-wrap items-center gap-2">
        <Tag state="doing">Uncrossmatched</Tag> Emergency group O authorised by {e.by} ({e.role}) at{" "}
        {e.at}
      </span>
      <span className="text-cap text-tk-ink-2">
        Still owed: {e.owed.length ? e.owed.join(", ") : "nothing"} (BSH 2012, 8.5.1 and 8.1.4)
      </span>
    </div>
  );
}

/* ─── The sample ─────────────────────────────────────────────────────────────────────────────────── */

const REJECT_WORD = {
  mismatch: "Label does not match the form",
  ids: "Fewer than two identifiers",
  unsigned: "Not signed or dated",
  prelabelled: "Pre-labelled or illegible",
  quality: "Haemolysed, clotted or too little",
} as const;
type RejectWhy = keyof typeof REJECT_WORD;

function SampleSection({ r }: { r: TxRequest }) {
  const { s, mut, say, me } = useLab();
  const g = groupOf(s.tx, r);
  const { first, check } = samplesOf(r);
  const [adding, setAdding] = useState(false);
  const [by, setBy] = useState("");
  const [apart, setApart] = useState(false);
  const wantCheck = g.needsCheck && !check && r.kind === "xm";
  return (
    <Section
      title="Sample"
      aside="Label, form and identifiers: WHO 2001, figure 6.5. Group check: BSH 2012, 7.2.1"
    >
      {r.samples.map((x, i) => (
        <SampleRow key={x.id} r={r} x={x} n={i} />
      ))}
      {!r.samples.length ? (
        <span className="text-cap text-tk-ink-3">No sample received yet.</span>
      ) : null}
      {wantCheck && first ? (
        adding ? (
          <div className="bg-tk-sunk rounded-ctl flex flex-col gap-2 p-3">
            <TextField label="Second sample taken by" value={by} onChange={setBy} />
            <Checkbox
              label="Taken separately from the first sample"
              note="Not at the same time, ideally by someone else (SHOT Bite 10)"
              checked={apart}
              onChange={(e) => setApart(e.target.checked)}
            />
            <span className="flex flex-wrap gap-1.5">
              <Button
                size="s"
                tone="primary"
                disabledReason={
                  by.trim().length < 3
                    ? "Who took it"
                    : !apart
                      ? "Two samples taken together repeat the same error"
                      : undefined
                }
                onClick={() => {
                  mut((d) => {
                    const q = reqOf(d, r.id);
                    q.samples.push({
                      id: `S-${r.id.slice(3)}-${q.samples.length + 1}`,
                      takenBy: by.trim(),
                      takenAt: NOW.time,
                      day: 0,
                    });
                    txLog(d, me, q, "Group-check sample received", `taken by ${by.trim()}`);
                  });
                  say("Group-check sample received. Check it, then group it.");
                  setAdding(false);
                }}
              >
                Receive the sample
              </Button>
              <Button size="s" tone="ghost" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            </span>
          </div>
        ) : (
          <span className="flex flex-wrap items-center gap-2">
            <Tag>Group check needed</Tag>
            <span className="text-cap text-tk-ink-2">
              No group on file: a second sample must give the same group before non-emergency issue.
            </span>
            <Button size="s" onClick={() => setAdding(true)}>
              Second sample arrived
            </Button>
          </span>
        )
      ) : null}
    </Section>
  );
}

function SampleRow({ r, x, n }: { r: TxRequest; x: TxSample; n: number }) {
  const { mut, say, me } = useLab();
  const [c, setC] = useState<SampleCheck>({ match: false, ids: false, signed: false });
  const [why, setWhy] = useState<RejectWhy | "">("");
  const all = c.match && c.ids && c.signed;
  const label = n === 0 ? "First sample" : "Group-check sample";
  return (
    <div className="flex flex-col gap-2">
      <span className="text-ui text-tk-ink flex flex-wrap items-center gap-2">
        <Code>{x.id}</Code> {label} · taken {x.takenAt} by {x.takenBy}
        {x.rejected ? (
          <Tag state="done">Rejected</Tag>
        ) : checked(x) ? (
          <Tag state="done">Checked</Tag>
        ) : (
          <Tag>To check</Tag>
        )}
      </span>
      {x.rejected ? (
        <span className="text-cap text-tk-ink-2">
          {x.rejected}. Ask the ward for a new sample and form (WHO 2001, p. 106).
        </span>
      ) : x.check ? (
        <span className="text-cap text-tk-ink-3">
          Label matches the form · two identifiers · signed and dated. Checked by {x.check.by} at{" "}
          {x.check.at}.
        </span>
      ) : (
        <div className="bg-tk-sunk rounded-ctl flex flex-col gap-2 p-3">
          <Checkbox
            label="Name, number and date of birth on the tube match the form"
            checked={c.match}
            onChange={(e) => setC({ ...c, match: e.target.checked })}
          />
          <Checkbox
            label="At least two identifiers on the tube"
            checked={c.ids}
            onChange={(e) => setC({ ...c, ids: e.target.checked })}
          />
          <Checkbox
            label="Signed and dated by whoever took it"
            checked={c.signed}
            onChange={(e) => setC({ ...c, signed: e.target.checked })}
          />
          <span className="flex flex-wrap gap-1.5">
            <Button
              size="s"
              tone="primary"
              disabledReason={all ? undefined : "Every check must pass, or reject the sample"}
              onClick={() => {
                mut((d) => {
                  const q = reqOf(d, r.id);
                  const y = q.samples.find((z) => z.id === x.id)!;
                  y.check = { ...c, by: me, at: NOW.time };
                  txLog(d, me, q, "Sample checked against the form", x.id);
                });
                say(`${x.id} accepted.`);
              }}
            >
              Accept
            </Button>
          </span>
          <ChipPick<RejectWhy>
            label="Or reject it"
            value={why}
            onChange={setWhy}
            options={opts(REJECT_WORD)}
          />
          {why ? (
            <span>
              <Button
                size="s"
                onClick={() => {
                  mut((d) => {
                    const q = reqOf(d, r.id);
                    const y = q.samples.find((z) => z.id === x.id)!;
                    y.rejected = REJECT_WORD[why];
                    txLog(d, me, q, "Sample rejected", `${x.id} · ${REJECT_WORD[why]}`);
                  });
                  say(`${x.id} rejected. The ward is asked for a new sample and form.`);
                }}
              >
                Reject: {REJECT_WORD[why].toLowerCase()}
              </Button>
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}

/* ─── ABO and RhD ────────────────────────────────────────────────────────────────────────────────── */

function GroupSection({ r }: { r: TxRequest }) {
  const { s } = useLab();
  const g = groupOf(s.tx, r);
  const live = r.samples.filter((x) => !x.rejected && checked(x));
  return (
    <Section
      title="ABO and RhD group"
      aside="Forward with anti-A, anti-B and anti-D twice; reverse with A1 and B cells (BSH 2012, 4.3)"
    >
      {!live.length ? (
        <span className="text-cap text-tk-ink-3">Check a sample first.</span>
      ) : (
        live.map((x, i) => (
          <GroupEntry key={x.id} r={r} x={x} label={i ? "Group check" : "First sample"} />
        ))
      )}
      {g.problem ? (
        <Discrepancy
          r={r}
          problem={g.problem}
          head={!live.some((x) => x.reactions && interpret(x.reactions).problem)}
        />
      ) : null}
      {r.discrepancy?.resolution ? (
        <span className="text-cap text-tk-ink-2">
          Resolved by {r.discrepancy.by}: {r.discrepancy.resolution}
          {r.discrepancy.group ? ` · group ${groupWord(r.discrepancy.group)}` : " · group O only"}
        </span>
      ) : null}
      {g.group && !g.problem ? (
        <span className="text-ui text-tk-ink flex flex-wrap items-center gap-2">
          Group for issue: <GroupText g={g.group} full />
          {g.needsCheck ? (
            g.confirmed ? (
              <Tag state="done">Confirmed by a second sample</Tag>
            ) : (
              <Tag>Not yet confirmed</Tag>
            )
          ) : g.onFile ? (
            <Tag state="done">Matches the group on file</Tag>
          ) : null}
        </span>
      ) : null}
    </Section>
  );
}

function GroupEntry({ r, x, label }: { r: TxRequest; x: TxSample; label: string }) {
  const { mut, say, me } = useLab();
  const [rx, setRx] = useState<Reactions>(x.reactions ?? NO_RX);
  const res = interpret(rx);
  if (x.reactions) {
    const done = interpret(x.reactions);
    return (
      <div className="flex flex-col gap-1">
        <span className="text-cap text-tk-ink-2">
          {label} · <Code>{x.id}</Code> · grouped by {x.groupedBy} at {x.groupedAt}
        </span>
        <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-1 @2xl:grid-cols-6">
          {RX_ROWS.map((row) => (
            <div key={row.key} className="flex min-w-0 flex-col">
              <dt className="text-cap text-tk-ink-3">
                {row.part} · {row.label}
              </dt>
              <dd className="text-ui text-tk-ink m-0">{RX_WORD[x.reactions![row.key] as Rx]}</dd>
            </div>
          ))}
        </dl>
        {done.group ? (
          <span className="text-cap text-tk-ink-2">
            Reads as <GroupText g={done.group} full />
          </span>
        ) : (
          <span className="flex flex-wrap items-center gap-2">
            <StatusTag tone="caution">Discrepancy</StatusTag>
            <span className="text-cap text-tk-ink-2">{done.problem}</span>
          </span>
        )}
      </div>
    );
  }
  return (
    <div className="bg-tk-sunk rounded-ctl flex flex-col gap-3 p-3">
      <span className="text-cap text-tk-ink-2 font-medium">
        {label} · <Code>{x.id}</Code>
      </span>
      <div className="grid gap-3 @2xl:grid-cols-2">
        {RX_ROWS.map((row) => (
          <ChipPick<Rx>
            key={row.key}
            label={`${row.part} · ${row.label}`}
            value={rx[row.key]}
            onChange={(v) => setRx({ ...rx, [row.key]: v })}
            options={opts(RX_WORD)}
          />
        ))}
      </div>
      <span className="flex flex-wrap items-center gap-2" role="status">
        {res.missing ? (
          <span className="text-cap text-tk-ink-3">{res.missing} reactions to enter</span>
        ) : res.group ? (
          <span className="text-ui text-tk-ink">
            Reads as <GroupText g={res.group} full />
          </span>
        ) : (
          <>
            <StatusTag tone="caution">Discrepancy</StatusTag>
            <span className="text-cap text-tk-ink-2">{res.problem}</span>
          </>
        )}
      </span>
      <span>
        <Button
          size="s"
          tone="primary"
          disabledReason={res.missing ? "Enter every reaction" : undefined}
          onClick={() => {
            mut((d) => {
              const q = reqOf(d, r.id);
              const y = q.samples.find((z) => z.id === x.id)!;
              y.reactions = rx;
              y.groupedBy = me;
              y.groupedAt = NOW.time;
              const gg = groupOf(d.tx, q);
              if (q.emergency && gg.group)
                q.emergency.owed = q.emergency.owed.filter((o) => o !== "ABO and RhD group");
              txLog(
                d,
                me,
                q,
                "Grouped",
                gg.problem
                  ? `${x.id} · discrepancy: ${gg.problem}`
                  : `${x.id} · ${res.group ? groupWord(res.group) : ""}`,
              );
            });
            say(
              res.group
                ? `${x.id} grouped ${groupWord(res.group)}.`
                : `${x.id}: discrepancy recorded. Issue is blocked until it is resolved.`,
            );
          }}
        >
          Record the group
        </Button>
      </span>
    </div>
  );
}

function Discrepancy({ r, problem, head }: { r: TxRequest; problem: string; head: boolean }) {
  const { mut, say, me, lead } = useLab();
  const [how, setHow] = useState("");
  const [grp, setGrp] = useState("");
  return (
    <div className="flex flex-col gap-2 pt-1">
      {head ? (
        <span className="flex flex-wrap items-center gap-2">
          <StatusTag tone="caution">Discrepancy</StatusTag>
          <span className="text-ui text-tk-ink">{problem}</span>
        </span>
      ) : null}
      <span className="text-cap text-tk-ink-2">
        Group-specific issue is blocked. Resolve before issue; if transfusion cannot wait, group O
        red cells only (BSH 2012, 4.8 and 7.7.4).
      </span>
      <TextField
        label="How it was resolved"
        hint="Repeat test, new sample, referral"
        value={how}
        onChange={setHow}
        rows={2}
      />
      <ChipPick<string>
        label="Group after resolution"
        value={grp}
        onChange={setGrp}
        options={[
          ...GROUPS.map((g) => ({ value: groupKey(g), label: groupShort(g) })),
          { value: "O_only", label: "Unresolved: group O only" },
        ]}
      />
      <span>
        <Button
          size="s"
          disabledReason={
            !lead
              ? LEAD_ONLY
              : how.trim().length < 6
                ? "Say how it was resolved"
                : !grp
                  ? "Choose the group"
                  : undefined
          }
          onClick={() => {
            const chosen: BloodGroup | undefined = GROUPS.find((g) => groupKey(g) === grp);
            mut((d) => {
              const q = reqOf(d, r.id);
              q.discrepancy = {
                what: problem,
                resolution: how.trim(),
                group: chosen,
                by: me,
              };
              txLog(
                d,
                me,
                q,
                "Discrepancy resolved",
                `${how.trim()} · ${chosen ? groupWord(chosen) : "group O only"}`,
              );
            });
            say(
              chosen
                ? `Resolved as ${groupWord(chosen)}.`
                : "Recorded: group O only until resolved.",
            );
          }}
        >
          Record the resolution
        </Button>
      </span>
    </div>
  );
}

/* ─── Antibody screen ────────────────────────────────────────────────────────────────────────────── */

function ScreenSection({ r }: { r: TxRequest }) {
  const { s, mut, say, me } = useLab();
  const g = groupOf(s.tx, r);
  const [v, setV] = useState<Screen | "">(r.screen ?? "");
  return (
    <Section
      title="Antibody screen"
      aside="Where screening cells are available (BSH 2012, 5; Kampala labs often have none)"
    >
      {r.screen ? (
        <span className="text-ui text-tk-ink flex flex-wrap items-center gap-2">
          {r.screen === "pos" ? (
            <StatusTag tone="caution">Positive</StatusTag>
          ) : (
            SCREEN_WORD[r.screen]
          )}
          <span className="text-cap text-tk-ink-3">by {r.screenBy}</span>
          {r.screen === "pos" ? (
            <span className="text-cap text-tk-ink-2">
              Full IAT crossmatch only; identify the antibody or refer (BSH 2012, 7.3.3).
            </span>
          ) : null}
        </span>
      ) : (
        <div className="flex flex-col gap-2">
          <ChipPick<Screen> label="Result" value={v} onChange={setV} options={opts(SCREEN_WORD)} />
          <span>
            <Button
              size="s"
              disabledReason={
                !g.grouped ? "Group the sample first" : !v ? "Choose the result" : undefined
              }
              onClick={() => {
                mut((d) => {
                  const q = reqOf(d, r.id);
                  q.screen = v as Screen;
                  q.screenBy = me;
                  if (q.emergency)
                    q.emergency.owed = q.emergency.owed.filter((o) => o !== "Antibody screen");
                  txLog(d, me, q, "Antibody screen", SCREEN_WORD[v as Screen]);
                });
                say(`Screen recorded: ${SCREEN_WORD[v as Screen].toLowerCase()}.`);
              }}
            >
              Record the screen
            </Button>
          </span>
        </div>
      )}
    </Section>
  );
}

/* ─── Units and crossmatch ───────────────────────────────────────────────────────────────────────── */

function UnitsSection({ r }: { r: TxRequest }) {
  const { s } = useLab();
  const tx = s.tx;
  const [picking, setPicking] = useState(false);
  const red = RED.includes(r.component);
  const live = r.allocations.filter((a) => {
    const u = unitOf(tx, a.unit);
    return u && (u.state === "reserved" || a.xm?.result === "incompatible");
  });
  const st = stageOf(tx, r);
  const canPick = st !== "transfused" && st !== "returned" && !r.emergency;
  return (
    <Section
      title={red ? "Units and crossmatch" : "Units"}
      aside={
        red ? `Electronic issue: ${EI_WHY}` : "Plasma and platelets go by group, no crossmatch"
      }
    >
      {live.length ? (
        live.map((a) => <AllocationRow key={a.unit} r={r} a={a} />)
      ) : (
        <span className="text-cap text-tk-ink-3">No unit reserved.</span>
      )}
      {canPick ? (
        picking ? (
          <UnitPicker r={r} onDone={() => setPicking(false)} />
        ) : (
          <span>
            <Button
              size="s"
              disabledReason={
                !groupOf(tx, r).group
                  ? "Group the sample first, or use emergency group O"
                  : red && !r.screen
                    ? "Record the antibody screen first"
                    : undefined
              }
              onClick={() => setPicking(true)}
            >
              Select units
            </Button>
          </span>
        )
      ) : null}
    </Section>
  );
}

function AllocationRow({ r, a }: { r: TxRequest; a: Allocation }) {
  const { s, mut, say, me } = useLab();
  const tx = s.tx;
  const u = unitOf(tx, a.unit)!;
  const red = RED.includes(r.component);
  const blocked = isBlocked(r.screen, !!txPt(r.pt).antibody);
  const [m, setM] = useState<XmMethod | "">(blocked ? "iat" : "");
  const c = compatFor(tx, r, u);
  const record = (result: "compatible" | "incompatible") => {
    mut((d) => {
      const q = reqOf(d, r.id);
      const al = q.allocations.find((x) => x.unit === a.unit)!;
      al.xm = { method: m as XmMethod, result, by: me, at: NOW.time };
      if (result === "incompatible") {
        const uu = d.tx.units.find((x) => x.id === a.unit)!;
        uu.state = "stock";
        uu.reservedFor = undefined;
        uu.reservedUntil = undefined;
      }
      if (q.emergency)
        q.emergency.owed = q.emergency.owed.filter((o) => o !== "Retrospective crossmatch");
      txLog(d, me, q, `${XM_WORD[m as XmMethod]} crossmatch`, `${a.unit} ${result}`);
    });
    say(
      result === "compatible"
        ? `${a.unit} compatible. Reserved for ${txPt(r.pt).name}.`
        : `${a.unit} incompatible with this patient: back to stock. Choose another unit.`,
    );
  };
  return (
    <div className="flex flex-col gap-1.5 py-1">
      <span className="text-ui text-tk-ink flex flex-wrap items-center gap-2">
        <Code>{u.id}</Code> <GroupText g={u.group} /> · {COMPONENT_WORD[u.component]} · expires{" "}
        {dayWord(u.exp)}
        <CompatWord c={c} />
      </span>
      {a.reason ? <span className="text-cap text-tk-ink-3">Chosen because: {a.reason}</span> : null}
      {u.reservedUntil && u.state === "reserved" ? (
        <span className="text-cap text-tk-ink-3">
          Reserved until {u.reservedUntil} (at most 48 hours after the time asked, WHO 2001, p. 108)
        </span>
      ) : null}
      {!red ? null : a.xm ? (
        <span className="flex flex-wrap items-center gap-2">
          {a.xm.result === "incompatible" ? (
            <StatusTag tone="critical">Incompatible</StatusTag>
          ) : (
            <Tag state="done">Compatible</Tag>
          )}
          <span className="text-cap text-tk-ink-3">
            {XM_WORD[a.xm.method]} · {a.xm.by} at {a.xm.at}
            {a.xm.method === "is" ? " · detects ABO incompatibility only (BSH 2012, 7.4)" : ""}
          </span>
        </span>
      ) : (
        <div className="bg-tk-sunk rounded-ctl flex flex-col gap-2 p-3">
          <ChipPick<XmMethod>
            label="Crossmatch method"
            value={m}
            onChange={setM}
            options={[
              { value: "is", label: XM_WORD.is, disabledReason: blocked },
              { value: "iat", label: XM_WORD.iat },
            ]}
          />
          <span className="flex flex-wrap gap-1.5">
            <Button
              size="s"
              disabledReason={m ? undefined : "Choose the method"}
              onClick={() => record("compatible")}
            >
              Compatible
            </Button>
            <Button
              size="s"
              disabledReason={m ? undefined : "Choose the method"}
              onClick={() => record("incompatible")}
            >
              Incompatible
            </Button>
          </span>
        </div>
      )}
    </div>
  );
}

function UnitPicker({ r, onDone }: { r: TxRequest; onDone: () => void }) {
  const { s, mut, say, me } = useLab();
  const tx = s.tx;
  const [pending, setPending] = useState("");
  const [why, setWhy] = useState("");
  const tried = new Set(r.allocations.map((a) => a.unit));
  const pool = tx.units
    .filter(
      (u) => u.component === r.component && u.state === "stock" && u.exp >= 0 && !tried.has(u.id),
    )
    .map((u) => ({ u, c: compatFor(tx, r, u) }))
    .sort(
      (a, b) =>
        ["identical", "compatible", "reason", "blocked"].indexOf(a.c.verdict) -
          ["identical", "compatible", "reason", "blocked"].indexOf(b.c.verdict) ||
        a.u.exp - b.u.exp,
    );
  const need = r.units - readyUnits(tx, r).length;
  const reserve = (id: string, reason?: string) => {
    mut((d) => {
      const q = reqOf(d, r.id);
      const u = d.tx.units.find((x) => x.id === id)!;
      u.state = "reserved";
      u.reservedFor = q.id;
      u.reservedUntil = "48 hours after the time asked";
      q.allocations.push({ unit: id, reason });
      txLog(d, me, q, "Unit reserved", `${id}${reason ? ` · ${reason}` : ""}`);
    });
    say(`${id} reserved.${RED.includes(r.component) ? " Crossmatch it next." : ""}`);
    setPending("");
    setWhy("");
  };
  return (
    <div className="bg-tk-sunk rounded-ctl flex flex-col gap-2 p-3">
      <span className="text-cap text-tk-ink-2">
        {need > 0 ? `${need} more to reserve.` : "Enough reserved."} Same group first, then
        compatible, soonest expiry first. Rules: {SRC.who}; {SRC.bsh}. {SAMPLE_NOTE}.
      </span>
      <Related
        empty={`No ${COMPONENT_WORD[r.component].toLowerCase()} in stock.`}
        rows={pool.slice(0, 12).map(({ u, c }) => ({
          key: u.id,
          title: (
            <span className="flex flex-wrap items-center gap-2">
              <Code>{u.id}</Code> <GroupText g={u.group} /> · expires {dayWord(u.exp)}
              <CompatWord c={c} />
            </span>
          ),
          note: (
            <span className="flex flex-col gap-1">
              <span>
                {c.why} ({c.source})
              </span>
              {pending === u.id ? (
                <span className="flex flex-col gap-1.5">
                  <TextField label="Why this unit" value={why} onChange={setWhy} />
                  <span>
                    <Button
                      size="s"
                      tone="primary"
                      disabledReason={why.trim().length < 4 ? "Say why" : undefined}
                      onClick={() => reserve(u.id, why.trim())}
                    >
                      Reserve with this reason
                    </Button>
                  </span>
                </span>
              ) : null}
            </span>
          ),
          action:
            pending === u.id ? undefined : (
              <Button
                size="s"
                disabledReason={c.verdict === "blocked" ? "Not safe for this patient" : undefined}
                onClick={() => (c.verdict === "reason" ? setPending(u.id) : reserve(u.id))}
              >
                Reserve
              </Button>
            ),
        }))}
      />
      <span>
        <Button size="s" tone="ghost" onClick={onDone}>
          Done
        </Button>
      </span>
    </div>
  );
}

/* ─── Issued and after ───────────────────────────────────────────────────────────────────────────── */

function IssuedSection({ r }: { r: TxRequest }) {
  const { s, mut, say, me, setAsk } = useLab();
  const tx = s.tx;
  const out = r.allocations
    .map((a) => unitOf(tx, a.unit))
    .filter((u) => u && (u.issue || u.state === "transfused" || u.state === "quarantined"));
  if (!out.length) return null;
  return (
    <Section
      title="Issued"
      aside={`Fridge and time limits: ${SRC.who}, pp. 113–114. ${SAMPLE_NOTE}`}
    >
      <Related
        empty="Nothing issued."
        rows={out.map((u) => {
          const lim = issueLimits(u!.component, u!.issue?.at ?? NOW.time);
          return {
            key: u!.id,
            title: (
              <span className="flex flex-wrap items-center gap-2">
                <Code>{u!.id}</Code> <GroupText g={u!.group} />
                <Tag state={u!.state === "issued" ? "doing" : "done"}>
                  {u!.state === "issued"
                    ? "On the ward"
                    : u!.state === "transfused"
                      ? "Transfused"
                      : u!.state === "quarantined"
                        ? "Held for a reaction"
                        : u!.issue?.back
                          ? "Returned"
                          : "Back"}
                </Tag>
                {u!.issue?.uncrossmatched ? <Tag>Uncrossmatched</Tag> : null}
              </span>
            ),
            note:
              u!.state === "issued"
                ? `Issued ${u!.issue!.at} to ${u!.issue!.collector} · back to the fridge by ${lim.back} · complete ${lim.complete}`
                : u!.issue?.back
                  ? `Back at ${u!.issue.back.at}, ${u!.issue.back.mins} minutes out`
                  : u!.transfused
                    ? `Transfused ${u!.transfused.at} · ${u!.transfused.by}`
                    : undefined,
            action:
              u!.state === "issued" ? (
                <span className="flex flex-wrap gap-1">
                  <Button
                    size="s"
                    onClick={() => {
                      mut((d) => {
                        const q = reqOf(d, r.id);
                        const x = d.tx.units.find((y) => y.id === u!.id)!;
                        x.state = "transfused";
                        x.transfused = { at: NOW.time, by: `${q.ward}, told ${me}` };
                        txLog(d, me, q, "Transfusion confirmed by the ward", u!.id);
                      });
                      say(`${u!.id} recorded as transfused.`);
                    }}
                  >
                    Transfused
                  </Button>
                  <Button size="s" onClick={() => setAsk({ kind: "tx_back", id: u!.id })}>
                    Returned
                  </Button>
                  <Button
                    size="s"
                    tone="ghost"
                    onClick={() => setAsk({ kind: "tx_reaction", unit: u!.id })}
                  >
                    Report a reaction
                  </Button>
                </span>
              ) : u!.state === "transfused" ? (
                <Button
                  size="s"
                  tone="ghost"
                  onClick={() => setAsk({ kind: "tx_reaction", unit: u!.id })}
                >
                  Report a reaction
                </Button>
              ) : undefined,
          };
        })}
      />
    </Section>
  );
}
