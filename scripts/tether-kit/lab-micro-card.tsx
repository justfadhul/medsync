/**
 * One culture's card: the patient and specimen band, microscopy, the blood culture bottles, plate readings by day,
 * each isolate's identification and susceptibility panel (what is reported and what is withheld), the critical's
 * calls and the reports. Every act opens its own dialog (lab-micro-dialogs.tsx, lab-micro-ast.tsx).
 */
import type { Culture, Isolate, RowView } from "./lab-micro-data";
import type { ReactNode } from "react";
import { PhoneIcon } from "lucide-react";

import {
  Button,
  cx,
  DataTable,
  ICON,
  NUM,
  StatusTag,
  Tag,
  Timeline,
} from "@/components/tether-kit";
import { FormDialog } from "./desk-frame";
import { PeekFacts, PeekHead, Related } from "./desk-parts";
import { ptMore, PTS, useLab } from "./lab-data";
import {
  ABS,
  dayOf,
  firstFlag,
  GROWTH_WORD,
  hoursWord,
  incubated,
  nextOf,
  org,
  QUANT_WORD,
  readPanel,
  SPEC_WORD,
  ttp,
  UNIT,
  whenWord,
} from "./lab-micro-data";
import { CultureTags, NextTag, SirCell } from "./lab-micro-parts";

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-1.5">
      <PeekHead>{title}</PeekHead>
      {children}
    </section>
  );
}

export function MicroCard({ c, onClose }: { c: Culture; onClose: () => void }) {
  const { setAsk } = useLab();
  const p = PTS[c.pt]!;
  const n = nextOf(c);
  const go = (act: string, iso?: number) =>
    setAsk({ kind: "micro", act, id: c.id, iso: iso === undefined ? undefined : `${iso}` });
  const flag = firstFlag(c);
  const blood = c.type === "blood";
  const canFlag = blood && (c.bottles ?? []).some((b) => !b.flag) && !c.final;
  const growing = c.plates.some((x) => x.growth !== "none");
  const acts: { act: string; label: string; primary: boolean; show: boolean }[] = [
    {
      act: "call",
      label: "Phone the critical",
      primary: n === "phone",
      show: c.crit?.state === "open",
    },
    { act: "flag", label: "Record a positive flag", primary: false, show: canFlag },
    {
      act: "gram",
      label: c.gram ? "Change the Gram stain" : "Enter the Gram stain",
      primary: n === "gram",
      show: !c.final && (!blood || !!flag),
    },
    {
      act: "plate",
      label: "Read plates",
      primary: n === "plates",
      show: !c.final && (!blood || !!flag),
    },
    {
      act: "id",
      label: c.isolates.length ? "Add an isolate" : "Identify",
      primary: n === "identify",
      show: !c.final && (growing || !!flag),
    },
    { act: "prelim", label: "Preliminary report", primary: n === "prelim", show: !c.final },
    {
      act: "final",
      label: n === "ng5" ? "Final: no growth at 5 days" : "Final report",
      primary: n === "final" || n === "ng5",
      show: !c.final && (n === "final" || n === "ng5" || c.isolates.length > 0),
    },
  ];
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`${SPEC_WORD[c.type]} · ${c.id}`}
      description={`${c.from} · day ${dayOf(c)} · requested by ${c.orderedBy}`}
    >
      <div className="bg-tk-sunk rounded-ctl flex flex-col gap-1 px-3 py-2">
        <span className="text-ui text-tk-ink font-semibold">{p.name}</span>
        <span className="text-cap text-tk-ink-2">{ptMore(c.pt)}</span>
        <CultureTags c={c} />
      </div>
      <PeekFacts
        items={[
          ["Specimen", `${SPEC_WORD[c.type]}${c.site ? `, ${c.site.toLowerCase()}` : ""}`],
          ["Collected", whenWord(c.collected)],
          ["Received", whenWord(c.received)],
          ["Next", <NextTag key="n" n={n} />],
          ["Clinical question", c.question ?? "Not given on the request"],
          ["Requested by", c.orderedBy],
          ["Ward", c.from],
          ["Day in progress", `Day ${dayOf(c)}`],
        ]}
      />
      <span className="flex flex-wrap gap-1.5">
        {acts
          .filter((a) => a.show)
          .map((a) => (
            <Button
              key={a.act}
              size="s"
              tone={a.primary ? "primary" : "secondary"}
              icon={a.act === "call" ? <PhoneIcon {...ICON} className="size-4" /> : undefined}
              onClick={() => go(a.act)}
            >
              {a.label}
            </Button>
          ))}
        {c.isolates
          .filter(() => !c.final)
          .map((i) => (
            <Button
              key={`ast${i.no}`}
              size="s"
              tone={n === "ast" && !i.astAt ? "primary" : "secondary"}
              onClick={() => go("ast", i.no)}
            >
              {i.astAt ? "Change" : "Read"} AST, isolate {i.no}
            </Button>
          ))}
      </span>
      <div className="grid gap-5 @3xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          {blood ? (
            <Block title="Bottles">
              <Related
                empty="No bottle loaded."
                rows={(c.bottles ?? []).map((b) => ({
                  key: b.id,
                  title: (
                    <span className="flex flex-wrap items-center gap-1.5">
                      {b.kind} bottle
                      {b.flag ? (
                        <StatusTag tone="critical">Flagged positive</StatusTag>
                      ) : (
                        <Tag>No growth so far</Tag>
                      )}
                    </span>
                  ),
                  note: b.flag
                    ? `Loaded ${whenWord(b.loaded)} · flagged ${whenWord(b.flag)} · time to positivity ${hoursWord(ttp(b)!)}`
                    : `Loaded ${whenWord(b.loaded)} · in the incubator ${hoursWord(incubated(c))} of 5 days`,
                }))}
              />
            </Block>
          ) : null}
          <Block title="Gram stain and microscopy">
            {c.gram ? (
              <div className="flex flex-col gap-0.5">
                <span className="text-ui text-tk-ink font-medium">{c.gram.found.join(", ")}</span>
                <span className="text-cap text-tk-ink-2">
                  {[
                    c.gram.cells && `Pus cells: ${QUANT_WORD[c.gram.cells].toLowerCase()}`,
                    c.gram.epi && `epithelial cells: ${QUANT_WORD[c.gram.epi].toLowerCase()}`,
                    c.gram.note,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                <span className="text-cap text-tk-ink-3">
                  {c.gram.by} · {whenWord(c.gram.at)}
                </span>
              </div>
            ) : (
              <span className="text-cap text-tk-ink-3">
                {blood && !flag
                  ? "Done when a bottle flags positive."
                  : c.type === "stool"
                    ? "Not routine for stool."
                    : "Not done yet."}
              </span>
            )}
          </Block>
          {!blood || flag ? (
            <Block title="Plates by day">
              <Related
                empty="No reading yet."
                rows={c.plates.map((x, i) => ({
                  key: `${x.day}-${i}`,
                  title: (
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className={cx("font-medium", NUM)}>Day {x.day}</span>
                      <Tag>{GROWTH_WORD[x.growth]}</Tag>
                      {x.count ? <span className={NUM}>{x.count}</span> : null}
                    </span>
                  ),
                  note: `${x.text ? `${x.text} · ` : ""}${x.media.join(", ")} · ${x.by}, ${whenWord(x.at)}`,
                }))}
              />
            </Block>
          ) : null}
          {c.crit ? (
            <Block title="Critical">
              <span className="flex flex-wrap items-center gap-1.5">
                <StatusTag tone="critical">Critical</StatusTag>
                <span className="text-ui text-tk-ink">{c.crit.what}</span>
              </span>
              <span className="text-cap text-tk-ink-3">
                Raised {whenWord(c.crit.raised)} ·{" "}
                {c.crit.ack
                  ? `acknowledged by ${c.crit.ack.by}, by phone, ${c.crit.ack.at}`
                  : "not acknowledged yet"}
              </span>
              <Related
                empty="No call logged yet."
                rows={c.crit.calls.map((x, i) => ({
                  key: `${i}`,
                  title: `${x.to}, ${x.role.toLowerCase()}`,
                  note: `${x.at} · ${x.outcome === "reached" ? (x.readBack ? "reached, read back" : "reached, not read back") : "no answer"} · ${x.by}`,
                }))}
              />
            </Block>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {c.isolates.map((i) => (
            <IsolateBlock key={i.no} c={c} i={i} />
          ))}
          {!c.isolates.length ? (
            <Block title="Isolates">
              <span className="text-cap text-tk-ink-3">None identified yet.</span>
            </Block>
          ) : null}
          <Block title="Reports">
            {c.prelims.length || c.final ? (
              <Timeline
                label={`Reports for ${c.id}`}
                events={[
                  ...c.prelims.map((r, i) => ({
                    key: `p${i}`,
                    at: r.at.t,
                    title: `Preliminary, ${whenWord(r.at)}`,
                    detail: r.text,
                    by: r.by,
                  })),
                  ...(c.final
                    ? [
                        {
                          key: "f",
                          at: c.final.at.t,
                          title: `Final, ${whenWord(c.final.at)}`,
                          detail: c.final.text,
                          by: c.final.by,
                        },
                      ]
                    : []),
                ]}
              />
            ) : (
              <span className="text-cap text-tk-ink-3">No report issued yet.</span>
            )}
          </Block>
        </div>
      </div>
    </FormDialog>
  );
}

function IsolateBlock({ c, i }: { c: Culture; i: Isolate }) {
  const views = readPanel(c, i);
  return (
    <Block title={`Isolate ${i.no}`}>
      <span className="text-ui text-tk-ink font-semibold italic">{org(i.org).name}</span>
      <span className="text-cap text-tk-ink-3">
        {i.how} · {i.by}, {whenWord(i.at)}
      </span>
      {i.astAt ? (
        <>
          <div className="border-tk-line rounded-ctl overflow-hidden border">
            <DataTable<RowView>
              label={`Susceptibility for isolate ${i.no}`}
              rows={views.filter((v) => v.row.raw || v.row.hand?.cat)}
              rowKey={(v) => v.row.ab}
              columns={[
                {
                  key: "ab",
                  head: "Antibiotic",
                  primary: true,
                  cell: (v) => ABS[v.row.ab].name,
                },
                {
                  key: "raw",
                  head: "Result",
                  align: "right",
                  cell: (v) =>
                    v.row.raw ? (
                      <span className={NUM}>
                        {v.row.raw} {UNIT[v.row.method]}
                      </span>
                    ) : (
                      <span className="text-tk-ink-3">Not tested</span>
                    ),
                },
                { key: "cat", head: "S/I/R", cell: (v) => <SirCell v={v} /> },
                {
                  key: "rel",
                  head: "To the clinician",
                  cell: (v) => (v.release ? <Tag state="done">Reported</Tag> : <Tag>Withheld</Tag>),
                },
              ]}
            />
          </div>
          <span className="text-cap text-tk-ink-3">
            Read by {i.astBy}, {whenWord(i.astAt)}
          </span>
        </>
      ) : (
        <span className="text-cap text-tk-ink-3">Susceptibility set up; not read yet.</span>
      )}
    </Block>
  );
}
