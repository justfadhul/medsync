/**
 * One culture's card, laid out to fit a landscape screen without scrolling: the patient and facts in one band, the
 * acts in one row, then three columns (bottles and Gram; plates, the critical's calls and the reports as one-line
 * histories with "Show all"; the isolates with their sensitivity panels). On a phone the columns stack. Every act
 * opens its own dialog (lab-micro-dialogs.tsx, lab-micro-ast.tsx).
 */
import type { Culture, Isolate } from "./lab-micro-data";
import type { ReactNode } from "react";
import { useState } from "react";
import { PhoneIcon } from "lucide-react";

import { Button, cx, ICON, NUM, StatusTag, Tag } from "@/components/tether-kit";
import { FormDialog } from "./desk-frame";
import { PeekHead } from "./desk-parts";
import { ptMore, PTS, useLab } from "./lab-data";
import {
  dayOf,
  firstFlag,
  GROWTH_WORD,
  hoursWord,
  incubated,
  nextOf,
  org,
  QUANT_WORD,
  SPEC_WORD,
  ttp,
  whenWord,
} from "./lab-micro-data";
import { CultureTags } from "./lab-micro-parts";
import { AstLegend, AstPanel } from "./lab-micro-sens";

function Block({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-1.5">
      {aside ? (
        <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
          <PeekHead>{title}</PeekHead>
          {aside}
        </span>
      ) : (
        <PeekHead>{title}</PeekHead>
      )}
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
    {
      act: "report",
      label: "View the report",
      primary: false,
      show: !!c.final || c.prelims.length > 0,
    },
  ];
  const two = c.isolates.length > 1;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`${SPEC_WORD[c.type]} · ${c.id}`}
      description={`${c.from} · day ${dayOf(c)}`}
    >
      <div className="bg-tk-sunk rounded-ctl flex flex-wrap items-start gap-x-4 gap-y-1.5 px-3 py-2">
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-ui text-tk-ink">
            <span className="font-semibold">{p.name}</span>{" "}
            <span className="text-cap text-tk-ink-2">{ptMore(c.pt)}</span>
          </span>
          <CultureTags c={c} />
        </span>
        <Fact k="Specimen">
          {SPEC_WORD[c.type]}
          {c.site ? `, ${c.site.toLowerCase()}` : ""}
        </Fact>
        <Fact k="Collected · received">
          {whenWord(c.collected)} ·{" "}
          {c.received.d === c.collected.d ? c.received.t : whenWord(c.received)}
        </Fact>
        <Fact k="Requested by · question">
          {c.orderedBy} · {c.question ?? "not given"}
        </Fact>
      </div>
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
      <div
        className={cx(
          "grid gap-5",
          two
            ? "@3xl:grid-cols-[minmax(0,0.8fr)_minmax(0,0.8fr)_minmax(0,2.2fr)]"
            : "@3xl:grid-cols-[minmax(0,0.7fr)_minmax(0,0.75fr)_minmax(0,2.15fr)]",
        )}
      >
        <div className="flex min-w-0 flex-col gap-4">
          {blood ? (
            <Block title="Bottles">
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {(c.bottles ?? []).map((b) => (
                  <li key={b.id} className="flex flex-col">
                    <span className="text-ui text-tk-ink flex flex-wrap items-center gap-1.5">
                      {b.kind}
                      {b.flag ? (
                        <StatusTag tone="critical">Flagged positive</StatusTag>
                      ) : (
                        <Tag>No growth so far</Tag>
                      )}
                    </span>
                    <span className={cx("text-cap text-tk-ink-3", NUM)}>
                      {b.flag
                        ? `Flagged ${whenWord(b.flag)} · time to positivity ${hoursWord(ttp(b)!)}`
                        : `${hoursWord(incubated(c))} of 5 days`}
                    </span>
                  </li>
                ))}
              </ul>
            </Block>
          ) : null}
          <Block title="Gram stain">
            {c.gram ? (
              <div className="flex flex-col gap-0.5">
                <span className="text-ui text-tk-ink font-medium">{c.gram.found.join(", ")}</span>
                <span className="text-cap text-tk-ink-2">
                  {[
                    c.gram.cells && `Pus cells ${QUANT_WORD[c.gram.cells].toLowerCase()}`,
                    c.gram.epi && `epithelial cells ${QUANT_WORD[c.gram.epi].toLowerCase()}`,
                    c.gram.note,
                    `${c.gram.by}, ${whenWord(c.gram.at)}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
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
          {c.isolates.length ? (
            <Block title="Identification">
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {c.isolates.map((i) => (
                  <li key={i.no} className="flex min-w-0 flex-col">
                    <span className="text-ui text-tk-ink">
                      {two ? `${i.no}. ` : ""}
                      <span className="italic">{org(i.org).name}</span>
                    </span>
                    <span className="text-cap text-tk-ink-3">
                      {i.how} · {i.by}, {whenWord(i.at)}
                    </span>
                  </li>
                ))}
              </ul>
            </Block>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {!blood || flag ? (
            <Block title="Plates by day">
              <History
                what="readings"
                empty="No reading yet."
                lines={c.plates.map((x, i) => ({
                  key: `${x.day}-${i}`,
                  head: `Day ${x.day} · ${GROWTH_WORD[x.growth]}${x.count ? `, ${x.count}` : ""}`,
                  more: `${x.text ? `${x.text} · ` : ""}${x.by}, ${whenWord(x.at)}`,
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
                  ? `acknowledged by ${c.crit.ack.by}, ${c.crit.ack.at}`
                  : "not acknowledged"}
              </span>
              <History
                what="calls"
                empty="No call logged yet."
                lines={c.crit.calls.map((x, i) => ({
                  key: `${i}`,
                  head: `${x.at} · ${x.to}, ${x.role.toLowerCase()}`,
                  more: `${x.outcome === "reached" ? (x.readBack ? "reached, read back" : "reached, not read back") : "no answer"} · ${x.by}`,
                }))}
              />
            </Block>
          ) : null}
          <Block title="Reports">
            <History
              what="reports"
              empty="No report issued yet."
              lines={[
                ...c.prelims.map((r, i) => ({
                  key: `p${i}`,
                  head: `Preliminary, ${whenWord(r.at)} · ${r.by}`,
                  more: r.text,
                })),
                ...(c.final
                  ? [
                      {
                        key: "f",
                        head: `Final, ${whenWord(c.final.at)} · ${c.final.by}`,
                        more: c.final.text,
                      },
                    ]
                  : []),
              ]}
            />
          </Block>
        </div>
        <div className={cx("grid min-w-0 content-start gap-4", two && "@3xl:grid-cols-2")}>
          {c.isolates.map((i) => (
            <IsolateBlock key={i.no} c={c} i={i} />
          ))}
          {!c.isolates.length ? (
            <Block title="Isolates and sensitivities">
              <span className="text-cap text-tk-ink-3">None identified yet.</span>
            </Block>
          ) : null}
        </div>
      </div>
    </FormDialog>
  );
}

function Fact({ k, children }: { k: string; children: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="text-cap text-tk-ink-3">{k}</span>
      <span className="text-ui text-tk-ink">{children}</span>
    </span>
  );
}

/** A history as one line, the latest, with "Show all" for the rest; each line opens to its detail. */
function History({
  lines,
  empty,
  what,
}: {
  lines: { key: string; head: string; more: string }[];
  empty: string;
  what: string;
}) {
  const [all, setAll] = useState(false);
  if (!lines.length) return <span className="text-cap text-tk-ink-3">{empty}</span>;
  const shown = all ? lines : lines.slice(-1);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {shown.map((l) => (
          <li key={l.key} className="flex min-w-0 flex-col">
            <span className={cx("text-ui text-tk-ink", NUM)}>{l.head}</span>
            <span className={cx("text-cap text-tk-ink-3", !all && "line-clamp-2")}>{l.more}</span>
          </li>
        ))}
      </ul>
      {lines.length > 1 ? (
        <Button size="s" tone="link" onClick={() => setAll(!all)}>
          {all ? "Show the latest only" : `Show all ${lines.length} ${what}`}
        </Button>
      ) : null}
    </div>
  );
}

function IsolateBlock({ c, i }: { c: Culture; i: Isolate }) {
  return (
    <Block title={`Isolate ${i.no} · sensitivities`} aside={i.astAt ? <AstLegend /> : undefined}>
      <span className="text-cap text-tk-ink-3">
        <span className="text-ui text-tk-ink font-semibold italic">{org(i.org).name}</span>
        {i.astAt ? ` · AST read by ${i.astBy}, ${whenWord(i.astAt)}` : ""}
      </span>
      {i.astAt ? (
        <AstPanel c={c} i={i} />
      ) : (
        <span className="text-cap text-tk-ink-3">Susceptibility set up; not read yet.</span>
      )}
    </Block>
  );
}
