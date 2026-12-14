/**
 * Small parts of the Microbiology page: the culture's tags, what it needs next, and an S/I/R cell. Red comes only
 * from StatusTag and only for the specimen's clinical state (a positive blood culture, organisms in CSF); work and
 * growth words are neutral tags, and S/I/R is never coloured.
 */
import type { Culture, Next, RowView } from "./lab-micro-data";

import { StatusTag, Tag } from "@/components/tether-kit";
import { Inset } from "./desk-frame";
import { Side } from "./desk-parts";
import { ptMore, PTS } from "./lab-data";
import {
  dayOf,
  firstFlag,
  NEXT_WORD,
  org,
  organismsSeen,
  SIR_WORD,
  SPEC_WORD,
} from "./lab-micro-data";

export function CultureTags({ c }: { c: Culture }) {
  const flag = c.type === "blood" && firstFlag(c);
  const csf = c.type === "csf" && organismsSeen(c.gram);
  const growing = c.type !== "blood" && c.plates.some((p) => p.growth !== "none");
  const last = c.plates.at(-1);
  return (
    <span className="flex flex-wrap items-center gap-1">
      {flag ? <StatusTag tone="critical">Positive blood culture</StatusTag> : null}
      {csf ? <StatusTag tone="critical">Organisms seen in CSF</StatusTag> : null}
      {c.crit?.state === "open" ? <Tag state="doing">Not acknowledged</Tag> : null}
      {c.urgent ? <Tag state="doing">Urgent</Tag> : null}
      {growing ? <Tag>{last?.growth === "mixed" ? "Mixed growth" : "Growth"}</Tag> : null}
      {c.type !== "blood" && last && !growing ? <Tag>No growth so far</Tag> : null}
      {c.type === "blood" && !flag && !c.final ? <Tag>No growth so far</Tag> : null}
      {c.isolates.map((i) => (
        <Tag key={i.no}>{org(i.org).name}</Tag>
      ))}
      {c.final ? <Tag state="done">Final report</Tag> : null}
    </span>
  );
}

export function NextTag({ n }: { n: Next }) {
  return (
    <Tag
      state={n === "done" ? "done" : n === "bottles" ? "todo" : n === "phone" ? "live" : "doing"}
    >
      {NEXT_WORD[n]}
    </Tag>
  );
}

/** A category in a letter and its word; screens in words. Never coloured: S/I/R is not the patient's state. */
export function SirCell({ v }: { v: RowView }) {
  if (v.read.screen)
    return (
      <span className="text-ui text-tk-ink">
        Screen {v.read.screen}
        <span className="text-cap text-tk-ink-3 block">
          {v.read.screenWord ??
            (v.read.screen === "positive" ? "Mechanism detected" : "Not detected")}
        </span>
      </span>
    );
  if (!v.cat)
    return <span className="text-cap text-tk-ink-3">{v.read.why ?? "No breakpoint set"}</span>;
  return (
    <span className="flex flex-col">
      <span className="text-ui text-tk-ink font-semibold">
        {v.cat} <span className="text-cap text-tk-ink-2 font-normal">{SIR_WORD[v.cat]}</span>
      </span>
      {v.row.hand?.cat ? (
        <span className="text-cap text-tk-ink-3">By hand: {v.row.hand.why}</span>
      ) : null}
    </span>
  );
}

/** The specimen said back in the aside of every dialog: two identifiers, the number and the culture. */
export function CultureSide({ c }: { c: Culture }) {
  return (
    <Side label="Culture">
      <Inset>
        <span className="font-medium">{PTS[c.pt]!.name}</span>
        <span className="text-cap text-tk-ink-2">{ptMore(c.pt)}</span>
        <span className="text-cap text-tk-ink-2">
          {c.id} · {SPEC_WORD[c.type]}
          {c.site ? `, ${c.site.toLowerCase()}` : ""} · {c.from} · day {dayOf(c)}
        </span>
      </Inset>
    </Side>
  );
}
