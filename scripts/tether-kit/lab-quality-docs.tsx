/**
 * Document control (ISO 15189:2022 8.3.2): the SOP register with each document's version, owner and next review,
 * reviews that are overdue, and a sign-to-read record per version. A new version clears the signatures, because
 * staff must read what changed; earlier versions stay listed as obsolete.
 */
import type { Sop } from "./lab-quality-qm";
import { useState } from "react";
import { BookOpenCheckIcon, CalendarClockIcon, FileClockIcon, FileTextIcon } from "lucide-react";

import { Button, Code, cx, NUM, SearchField, Tag } from "@/components/tether-kit";
import { Empty } from "./desk-fields";
import { Figures, FilterChip, PeekFacts, PeekHead, Related } from "./desk-parts";
import { LEAD_ONLY, log, NOW, useLab } from "./lab-data";
import { QTable } from "./lab-quality-parts";
import { daysTo, daysWord, sopRead, sopUnread } from "./lab-quality-qm";

const due = (d: Sop) => daysTo(d.review);
const overdue = (d: Sop) => (due(d) ?? 0) < 0;

function SopPeek({ d }: { d: Sop }) {
  const { mut, say, me, lead, setAsk } = useLab();
  const mine = d.readers.includes(me);
  return (
    <>
      <PeekFacts
        items={[
          ["Version", `${d.version}, in use since ${d.effective}`],
          ["Owner", d.owner],
          ["Next review", `${d.review} · ${due(d) === null ? "date not read" : daysWord(due(d)!)}`],
          [
            "Last review",
            d.last ? `${d.last.at}, ${d.last.by}: ${d.last.note}` : "Not recorded on the desk",
          ],
        ]}
      />
      <div className="flex flex-col gap-1.5">
        <PeekHead>Read and signed, version {d.version}</PeekHead>
        <Related
          rows={d.readers.map((w) => {
            const r = d.reads.find((x) => x.who === w && x.version === d.version);
            const old = d.reads.filter((x) => x.who === w && x.version < d.version).at(-1);
            return {
              key: w,
              title: (
                <span className="flex flex-wrap items-center gap-2">
                  {w}
                  {r ? <Tag state="done">Signed</Tag> : <Tag state="todo">Not read</Tag>}
                </span>
              ),
              note: r
                ? `Signed ${r.at}`
                : old
                  ? `Read version ${old.version}; not this one`
                  : "Has not signed this document",
            };
          })}
          empty="Nobody is listed to read it."
        />
      </div>
      {d.past.length ? (
        <div className="flex flex-col gap-1.5">
          <PeekHead>Obsolete versions, kept</PeekHead>
          <Related
            rows={d.past.map((p) => ({
              key: `${p.version}`,
              title: `Version ${p.version}`,
              note: `${p.effective} to ${p.retired} · marked obsolete`,
            }))}
            empty="None."
          />
        </div>
      ) : null}
      <span className="flex flex-wrap gap-1.5">
        {mine && !sopRead(d, me) ? (
          <Button
            size="s"
            tone="primary"
            onClick={() => {
              mut((x) => {
                x.qm.sops
                  .find((y) => y.id === d.id)!
                  .reads.push({ who: me, version: d.version, at: `today ${NOW.time}` });
                log(x, me, "Quality", "Signed a document as read", `${d.id} v${d.version}`);
              });
              say(`Signed: you have read ${d.id} version ${d.version}.`);
            }}
          >
            I have read version {d.version}
          </Button>
        ) : null}
        <Button
          size="s"
          tone={overdue(d) ? "primary" : undefined}
          disabledReason={lead ? undefined : LEAD_ONLY}
          onClick={() => setAsk({ kind: "sopreview", id: d.id })}
        >
          Record the review
        </Button>
      </span>
    </>
  );
}

export function DocsView({ openId, set }: { openId?: string; set: (v: string) => void }) {
  const { s, me } = useLab();
  const [q, setQ] = useState("");
  const [only, setOnly] = useState("");
  const [area, setArea] = useState("");
  const docs = s.qm.sops;
  const soon = (d: Sop) => {
    const n = due(d);
    return n !== null && n >= 0 && n <= 30;
  };
  const rows = docs.filter(
    (d) =>
      (!only ||
        (only === "overdue" && overdue(d)) ||
        (only === "soon" && soon(d)) ||
        (only === "unread" && sopUnread(d).length > 0) ||
        (only === "mine" && d.readers.includes(me) && !sopRead(d, me))) &&
      (!area || d.area === area) &&
      (!q.trim() || `${d.id} ${d.title} ${d.owner}`.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const fig = (k: string) => ({ on: only === k, open: () => setOnly(only === k ? "" : k) });
  const areas = [...new Set(docs.map((d) => d.area))];
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "Review overdue",
            value: docs.filter(overdue).length,
            note: "Past the review date",
            icon: FileClockIcon,
            ...fig("overdue"),
          },
          {
            label: "Review in 30 days",
            value: docs.filter(soon).length,
            note: "Plan the review",
            icon: CalendarClockIcon,
            ...fig("soon"),
          },
          {
            label: "Not read by everyone",
            value: docs.filter((d) => sopUnread(d).length).length,
            note: `${docs.reduce((n, d) => n + sopUnread(d).length, 0)} signatures missing`,
            icon: FileTextIcon,
            ...fig("unread"),
          },
          {
            label: "For you to read",
            value: docs.filter((d) => d.readers.includes(me) && !sopRead(d, me)).length,
            note: "Current versions you have not signed",
            icon: BookOpenCheckIcon,
            ...fig("mine"),
          },
        ]}
      />
      <QTable<Sop>
        label="Document register"
        rows={rows}
        rowKey={(d) => d.id}
        open={openId ?? null}
        onOpen={(k) => set(k ? `docs|${k}` : "docs")}
        peek={(d) => <SopPeek d={d} />}
        sortBy={{ key: "rev", dir: 1 }}
        count={`${rows.length} of ${docs.length} documents`}
        empty={<Empty title="No document matches" why="Clear the search or a filter." />}
        toolbar={
          <>
            <SearchField
              label="Search documents"
              placeholder="Number, title or owner"
              value={q}
              onChange={setQ}
              className="w-64 max-w-full"
              results={`${rows.length} documents`}
            />
            <span role="group" aria-label="Area" className="flex flex-wrap gap-1.5">
              {areas.map((a) => (
                <FilterChip
                  key={a}
                  label={a}
                  n={docs.filter((d) => d.area === a).length}
                  on={area === a}
                  onClick={() => setArea(area === a ? "" : a)}
                />
              ))}
            </span>
          </>
        }
        cols={[
          {
            key: "doc",
            head: "Document",
            sort: (a, b) => a.id.localeCompare(b.id),
            cell: (d) => (
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-ui text-tk-ink font-semibold">{d.title}</span>
                <span className="text-cap text-tk-ink-3">
                  <Code>{d.id}</Code> · version {d.version} · {d.area}
                </span>
                <span className="flex flex-wrap gap-1">
                  {overdue(d) ? <Tag state="todo">Review overdue</Tag> : null}
                  {sopUnread(d).length ? (
                    <Tag>{sopUnread(d).length} to sign</Tag>
                  ) : (
                    <Tag state="done">Read by all</Tag>
                  )}
                </span>
              </span>
            ),
          },
          {
            key: "own",
            head: "Owner",
            wide: true,
            sort: (a, b) => a.owner.localeCompare(b.owner),
            cell: (d) => d.owner,
          },
          {
            key: "rev",
            head: "Next review",
            wide: true,
            sort: (a, b) => (due(a) ?? 9999) - (due(b) ?? 9999),
            cell: (d) => (
              <span className="flex flex-col">
                <span className="text-tk-ink">{d.review}</span>
                <span className="text-cap text-tk-ink-3">
                  {due(d) === null ? "" : daysWord(due(d)!)}
                </span>
              </span>
            ),
          },
          {
            key: "read",
            head: "Signed to read",
            wide: true,
            right: true,
            sort: (a, b) => sopUnread(b).length - sopUnread(a).length,
            cell: (d) => (
              <span className={cx(NUM)}>
                {d.readers.length - sopUnread(d).length} of {d.readers.length}
              </span>
            ),
          },
        ]}
      />
      <span className="text-cap text-tk-ink-3">
        Titles, owners, versions and dates are invented for the demo. Control of documents follows
        ISO 15189:2022 8.3.2.
      </span>
    </>
  );
}
