/**
 * Send-out views beside the board: transit stability rules and readings, partner monitoring (turnaround against
 * the agreed target, rejection rate, EQA status), fees and the monthly invoice, and the pending referrals a
 * clinician sees on the patient's lab report. Stability rules name their published source (sample, not
 * CSO-signed); fees, targets and partner figures are demo values and say so.
 */
import type { Partner, SendOut } from "./lab-data";
import { useState } from "react";

import { Button, Code, cx, DataTable, FOCUS, NUM, Tag } from "@/components/tether-kit";
import { Inset } from "./desk-frame";
import { CARD, FilterChip, PeekFacts, PeekHead } from "./desk-parts";
import { PTS, test, TESTS, useLab } from "./lab-data";
import {
  breached,
  checkWord,
  EQA_WORD,
  feeOf,
  inTargetPct,
  PARTNER_KIND_WORD,
  PAYER_WORD,
  pendingFor,
  pendingWord,
  reconcile,
  rejectPct,
  ROUTE_WORD,
  STABILITY,
  transitCheck,
  ugx,
  UNSET_WHY,
} from "./lab-sendouts-data";
import { TransitTag } from "./lab-sendouts-dialogs";

const partnerOf = (ps: Partner[], id: string) => ps.find((p) => p.id === id);
const REF_TESTS = TESTS.filter((t) => t.section === "ref");

/* ─── Transit ─────────────────────────────────────────────────────────────────────────────────────── */

export function TransitView() {
  const { s } = useLab();
  const [only, setOnly] = useState<"" | "breach">("");
  const ships = s.sendouts.filter(
    (x) => (x.stage === "out" || x.transit) && !x.filed && !x.problem?.outcome,
  );
  const checked = ships.map((so) => ({ so, c: transitCheck(so) }));
  const shown = only ? checked.filter((x) => breached(x.c)) : checked;
  const nBreach = checked.filter((x) => breached(x.c)).length;
  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Shipments" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-head text-tk-ink m-0">Shipments</h3>
          <FilterChip label="All" on={!only} onClick={() => setOnly("")} />
          <FilterChip
            label="Limit passed"
            n={nBreach}
            on={only === "breach"}
            onClick={() => setOnly(only ? "" : "breach")}
          />
        </div>
        <div className={CARD}>
          <DataTable<(typeof checked)[number]>
            label="Shipments against their transit rule"
            rows={shown}
            rowKey={(r) => r.so.id}
            empty={
              <p className="text-ui text-tk-ink-3 m-0 px-3 py-8 text-center">Nothing in transit.</p>
            }
            columns={[
              {
                key: "s",
                head: "Specimen",
                primary: true,
                sort: (a, b) => a.so.spec.localeCompare(b.so.spec),
                cell: ({ so }) => (
                  <span className="flex min-w-0 flex-col">
                    <span>
                      <Code>{so.spec}</Code> · {test(so.test).name}
                    </span>
                    <span className="text-cap text-tk-ink-3">
                      {partnerOf(s.partners, so.partner)?.name}
                    </span>
                  </span>
                ),
              },
              {
                key: "r",
                head: "Reading",
                sort: (a, b) => (a.so.transit?.hours ?? -1) - (b.so.transit?.hours ?? -1),
                cell: ({ so }) =>
                  so.transit ? (
                    <span className={NUM}>
                      {so.transit.hours} h · {so.transit.min} to {so.transit.max} °C
                    </span>
                  ) : (
                    <span className="text-tk-ink-3">None yet</span>
                  ),
              },
              {
                key: "c",
                head: "Check",
                sort: (a, b) => Number(breached(b.c)) - Number(breached(a.c)),
                cell: ({ c }) => (
                  <span className="flex min-w-0 flex-col items-start gap-0.5 py-1">
                    <TransitTag c={c} />
                    <span className="text-cap text-tk-ink-3">{checkWord(c)}</span>
                  </span>
                ),
              },
            ]}
          />
        </div>
      </section>
      <section aria-label="Transit rules" className="flex flex-col gap-2">
        <h3 className="text-head text-tk-ink m-0">Rules by sample</h3>
        <div className={CARD}>
          <DataTable<(typeof REF_TESTS)[number]>
            label="Allowed time and temperature in transit"
            rows={REF_TESTS}
            rowKey={(t) => t.id}
            columns={[
              {
                key: "t",
                head: "Test",
                primary: true,
                sort: (a, b) => a.name.localeCompare(b.name),
                cell: (t) => (
                  <span className="flex min-w-0 flex-col">
                    <span>{t.name}</span>
                    <span className="text-cap text-tk-ink-3">
                      {STABILITY[t.id]?.sample ?? t.specimen}
                    </span>
                  </span>
                ),
              },
              {
                key: "a",
                head: "Allowed",
                sort: (a, b) => Number(!!STABILITY[b.id]) - Number(!!STABILITY[a.id]),
                cell: (t) => {
                  const r = STABILITY[t.id];
                  return r ? (
                    <span className="flex min-w-0 flex-col py-1">
                      {r.holds.map((h) => (
                        <span key={h.words}>{h.words}</span>
                      ))}
                      {r.note ? <span className="text-cap text-tk-ink-3">{r.note}</span> : null}
                    </span>
                  ) : (
                    <span className="flex min-w-0 flex-col py-1">
                      <span>Not set</span>
                      <span className="text-cap text-tk-ink-3">
                        {UNSET_WHY[t.id] ?? "No rule set"}
                      </span>
                    </span>
                  );
                },
              },
              {
                key: "src",
                head: "Source",
                cell: (t) => (
                  <span className="text-cap text-tk-ink-2">
                    {STABILITY[t.id] ? `${STABILITY[t.id]!.source}. Sample, not CSO-signed.` : "—"}
                  </span>
                ),
              },
            ]}
          />
        </div>
      </section>
    </div>
  );
}

/* ─── Partners ────────────────────────────────────────────────────────────────────────────────────── */

export function PartnersView({
  open,
  onOpen,
}: {
  open: string | undefined;
  onOpen: (id?: string) => void;
}) {
  const { s, setAsk } = useLab();
  const p = open ? partnerOf(s.partners, open) : undefined;
  const nowOf = (id: string) => s.sendouts.filter((x) => x.partner === id && !x.filed);
  return (
    <div className="flex flex-col gap-3">
      <div className={CARD}>
        <DataTable<Partner>
          label="Partners: turnaround, rejection and EQA"
          rows={s.partners}
          rowKey={(x) => x.id}
          onRow={(x) => onOpen(open === x.id ? undefined : x.id)}
          columns={[
            {
              key: "n",
              head: "Partner",
              primary: true,
              sort: (a, b) => a.name.localeCompare(b.name),
              cell: (x) => (
                <span className="flex min-w-0 flex-col py-1">
                  <button
                    type="button"
                    aria-expanded={open === x.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpen(open === x.id ? undefined : x.id);
                    }}
                    className={cx(
                      "text-ui text-tk-ink rounded-mark text-left font-semibold underline-offset-2 hover:underline",
                      FOCUS,
                    )}
                  >
                    {x.name}
                  </button>
                  <span className="text-cap text-tk-ink-3">
                    {x.mon ? PARTNER_KIND_WORD[x.mon.kind] : "Partner"}
                    {x.mon?.route === "hub" ? " · through the hub" : ""}
                  </span>
                  <span className="flex flex-wrap gap-1">
                    {x.signed ? <Tag state="done">Signed</Tag> : <Tag>Second signature due</Tag>}
                    {open === x.id ? <Tag state="live">Open below</Tag> : null}
                  </span>
                </span>
              ),
            },
            {
              key: "tat",
              head: "Back in target",
              align: "right",
              sort: (a, b) => (inTargetPct(a) ?? -1) - (inTargetPct(b) ?? -1),
              cell: (x) => {
                const v = inTargetPct(x);
                return v === null ? "No data" : `${v}% · median ${x.mon!.last90.median} d`;
              },
            },
            {
              key: "rej",
              head: "Refused",
              align: "right",
              sort: (a, b) => (rejectPct(a) ?? -1) - (rejectPct(b) ?? -1),
              cell: (x) => {
                const v = rejectPct(x);
                return v === null ? "No data" : `${v}%`;
              },
            },
            {
              key: "eqa",
              head: "EQA",
              sort: (a, b) => (a.mon?.eqa.status ?? "").localeCompare(b.mon?.eqa.status ?? ""),
              cell: (x) =>
                x.mon ? (
                  <Tag state={x.mon.eqa.status === "on_file" ? "done" : "todo"}>
                    {EQA_WORD[x.mon.eqa.status]}
                  </Tag>
                ) : (
                  "—"
                ),
            },
          ]}
        />
      </div>
      <p className="text-cap text-tk-ink-3 m-0">
        Last 90 days and agreed targets are demo figures.
      </p>
      {p ? (
        <section
          aria-label={p.name}
          className="border-tk-line bg-tk-surface rounded-panel flex flex-col gap-3 border p-3"
        >
          <h3 className="text-head text-tk-ink m-0">{p.name}</h3>
          <PeekFacts
            items={[
              ["Contact", p.contact],
              ["Route", p.mon ? ROUTE_WORD[p.mon.route] : "Not recorded"],
              ["Now", `${nowOf(p.id).filter((x) => !x.result).length} out or waiting`],
              ["Can be used", p.signed ? "Yes" : "Not until signed in Set-up"],
            ]}
          />
          {p.mon ? (
            <>
              <div className="flex flex-col gap-1.5">
                <PeekHead>Agreed turnaround (demo)</PeekHead>
                <ul className="text-ui text-tk-ink m-0 flex list-none flex-col gap-0.5 p-0">
                  {p.tests.map((t) => (
                    <li key={t} className="flex flex-wrap justify-between gap-x-3">
                      <span>{test(t).name}</span>
                      <span className={NUM}>
                        {p.mon!.target[t] ? `${p.mon!.target[t]} days` : "Not agreed"}
                        {feeOf(p.id, t)
                          ? ` · ${ugx(feeOf(p.id, t)!.fee)}, ${PAYER_WORD[feeOf(p.id, t)!.payer].toLowerCase()}`
                          : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <PeekFacts
                items={[
                  ["Sent, 90 days", `${p.mon.last90.sent}`],
                  ["Back", `${p.mon.last90.back}`],
                  ["Back in target", `${p.mon.last90.inTarget}`],
                  ["Refused", `${p.mon.last90.rejected}`],
                ]}
              />
              <Inset>
                <span className="font-medium">
                  EQA and accreditation: {EQA_WORD[p.mon.eqa.status]}
                </span>
                <span className="text-cap text-tk-ink-2">
                  {p.mon.eqa.note}
                  {p.mon.eqa.by ? ` · ${p.mon.eqa.by}, ${p.mon.eqa.at}` : ""}
                </span>
              </Inset>
            </>
          ) : null}
          <span className="flex flex-wrap gap-1.5">
            <Button size="s" onClick={() => setAsk({ kind: "so", act: "eqa", id: p.id })}>
              Record EQA status
            </Button>
            <Button size="s" onClick={() => onOpen(undefined)}>
              Close
            </Button>
          </span>
        </section>
      ) : null}
    </div>
  );
}

/* ─── Fees ────────────────────────────────────────────────────────────────────────────────────────── */

export function FeesView() {
  const { s, setAsk } = useLab();
  const [payer, setPayer] = useState("");
  const rows = s.sendouts.filter((x) => !payer || x.payer === payer);
  const total = rows.reduce((n, x) => n + (feeOf(x.partner, x.test)?.fee ?? 0), 0);
  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Invoices" className="flex flex-col gap-2">
        <h3 className="text-head text-tk-ink m-0">Monthly invoices</h3>
        <ul className="border-tk-line rounded-panel bg-tk-surface m-0 flex list-none flex-col border p-0">
          {(s.soInvoices ?? []).map((inv) => {
            const diffs = reconcile(s, inv).filter((r) => r.kind !== "match").length;
            return (
              <li
                key={inv.id}
                className="border-tk-line flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b px-3 py-2.5 last:border-b-0"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-ui text-tk-ink font-semibold">
                    {partnerOf(s.partners, inv.partner)?.name} · {inv.month}
                  </span>
                  <span className={cx("text-cap text-tk-ink-3", NUM)}>
                    {inv.ref} · {inv.lines.length} lines ·{" "}
                    {ugx(inv.lines.reduce((n, l) => n + l.fee, 0))} · {diffs} difference
                    {diffs === 1 ? "" : "s"}
                    {inv.note ? ` · ${inv.note}` : ""}
                  </span>
                </span>
                <Tag
                  state={
                    inv.state === "reconciled" ? "done" : inv.state === "queried" ? "doing" : "todo"
                  }
                >
                  {inv.state === "reconciled"
                    ? "Reconciled"
                    : inv.state === "queried"
                      ? "Queried"
                      : "To reconcile"}
                </Tag>
                <Button
                  size="s"
                  tone={inv.state === "reconciled" ? undefined : "primary"}
                  onClick={() => setAsk({ kind: "so", act: "invoice", id: inv.id })}
                >
                  {inv.state === "reconciled" ? "Open" : "Reconcile"}
                </Button>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-label="Fees by referral" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-head text-tk-ink m-0">Fees by referral</h3>
          <FilterChip label="All payers" on={!payer} onClick={() => setPayer("")} />
          {Object.entries(PAYER_WORD).map(([k, w]) => (
            <FilterChip
              key={k}
              label={w}
              on={payer === k}
              onClick={() => setPayer(payer === k ? "" : k)}
            />
          ))}
        </div>
        <div className={CARD}>
          <DataTable<SendOut>
            label="Fees by referral"
            rows={rows}
            rowKey={(x) => x.id}
            empty={
              <p className="text-ui text-tk-ink-3 m-0 px-3 py-8 text-center">No referral here.</p>
            }
            columns={[
              {
                key: "r",
                head: "Referral",
                primary: true,
                sort: (a, b) => a.id.localeCompare(b.id),
                cell: (x) => (
                  <span className="flex min-w-0 flex-col">
                    <span>
                      <Code>{x.id}</Code> · {test(x.test).name}
                    </span>
                    <span className="text-cap text-tk-ink-3">
                      {partnerOf(s.partners, x.partner)?.name} · sent {x.sent ?? "not yet"}
                    </span>
                  </span>
                ),
              },
              {
                key: "w",
                head: "Who pays",
                sort: (a, b) => (a.payer ?? "").localeCompare(b.payer ?? ""),
                cell: (x) => (x.payer ? PAYER_WORD[x.payer] : "Not recorded"),
              },
              {
                key: "f",
                head: "Fee (demo)",
                align: "right",
                sort: (a, b) =>
                  (feeOf(a.partner, a.test)?.fee ?? 0) - (feeOf(b.partner, b.test)?.fee ?? 0),
                cell: (x) => {
                  const f = feeOf(x.partner, x.test);
                  return f ? ugx(f.fee) : "Not agreed";
                },
              },
            ]}
          />
        </div>
        <p className={cx("text-cap text-tk-ink-3 m-0", NUM)}>
          {rows.length} referrals · {ugx(total)} · fees are demo values, not an agreed price list.
        </p>
      </section>
    </div>
  );
}

/* ─── Pending, on the patient's lab report ───────────────────────────────────────────────────────── */

/** Referred tests for this patient with no result yet, and when each is expected. */
export function PendingOut({ pt }: { pt: string }) {
  const { s } = useLab();
  const rows = pendingFor(s, pt);
  if (!rows.length) return null;
  return (
    <section aria-label="Referred, waiting" className="flex flex-col gap-1">
      <h4 className="text-cap text-tk-ink-3 m-0 font-medium">
        Referred tests still waiting for {PTS[pt]!.name}
      </h4>
      <ul className="text-cap text-tk-ink-2 m-0 flex list-none flex-col gap-0.5 p-0">
        {rows.map((x) => (
          <li key={x.id} className="flex flex-col">
            <span className="text-tk-ink font-medium">{test(x.test).name}</span>
            <span>
              {partnerOf(s.partners, x.partner)?.name ?? x.partner} · {pendingWord(x)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
