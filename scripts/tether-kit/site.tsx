"use client";

/**
 * The Tether Kit page: rulebook, foundations, parts and four staff screens. Built into a browser bundle by
 * scripts/tether-kit/build-previews.mjs; never imported by the app. All sample data comes from ./show-data.
 */
import type { QueueRow } from "./show-data";
import type { Column, Hue, WorkState } from "@/components/tether-kit";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIcon,
  BedDoubleIcon,
  Building2Icon,
  CalendarIcon,
  ClipboardListIcon,
  ClockIcon,
  FlagIcon,
  MessageSquareQuoteIcon,
  PillIcon,
  PlusIcon,
  SearchIcon,
  SirenIcon,
  StethoscopeIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react";

import {
  Avatar,
  BedStrip,
  Button,
  Card,
  CardHead,
  Checkbox,
  ChipGroup,
  Code,
  Count,
  cx,
  DataTable,
  Dialog,
  EmptyState,
  Fact,
  Field,
  FlagList,
  ICON,
  IconButton,
  Input,
  Label,
  LABEL,
  Meter,
  NoteBlocks,
  NUM,
  ObsGrid,
  PatientBar,
  Props,
  ScoreChip,
  SegBar,
  Segments,
  Select,
  Sparkline,
  Stat,
  StatRow,
  StatusTag,
  Switch,
  Tabs,
  Tag,
  Textarea,
  TriageTag,
  TwoLine,
  VitalRows,
  VitalTile,
} from "@/components/tether-kit";
import RULEBOOK from "@/docs/tether-kit/RULEBOOK.md";
import { deskData, floorData, obsData, wardData } from "./show-data";

const HUES: Hue[] = ["violet", "sky", "plum", "slate"];
const ic = "size-3.5";

/* ─── Page furniture ────────────────────────────────────────────────────────────────────────────────── */

function Section({
  id,
  title,
  lead,
  children,
}: {
  id: string;
  title: string;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="border-tk-line flex scroll-mt-16 flex-col gap-3 border-t pt-8">
      <h2 className="text-head text-tk-ink m-0 font-semibold">{title}</h2>
      {lead ? <p className="text-body text-tk-ink-2 m-0 max-w-2xl">{lead}</p> : null}
      {children}
    </section>
  );
}

/** One example: its name, the rules it shows, and the live part on the page ground. */
function Ex({
  title,
  rules,
  note,
  children,
  pad = true,
}: {
  title: string;
  rules?: string;
  note?: string;
  children: ReactNode;
  pad?: boolean;
}) {
  return (
    <figure className="rounded-card border-tk-line @container m-0 min-w-0 overflow-hidden border">
      <figcaption className="border-tk-line bg-tk-sunk flex flex-wrap items-baseline gap-x-2 border-b px-3 py-1.5">
        <span className="text-ui text-tk-ink font-medium">{title}</span>
        {rules ? <span className="font-tk-mono text-micro text-tk-ink-3">{rules}</span> : null}
        {note ? <span className="text-cap text-tk-ink-3 w-full">{note}</span> : null}
      </figcaption>
      <div className={cx("bg-tk-bg", pad && "p-3")}>{children}</div>
    </figure>
  );
}
const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2">{children}</div>
);
const Grid = ({ children }: { children: ReactNode }) => (
  <div className="grid gap-3 lg:grid-cols-2">{children}</div>
);

/** A staff screen in a window frame, so a whole layout can be judged at once. */
function Screen({
  id,
  title,
  place,
  sample,
  children,
}: {
  id: string;
  title: string;
  place: string;
  sample: string;
  children: ReactNode;
}) {
  return (
    <figure
      id={id}
      className="rounded-panel border-tk-line-strong bg-tk-bg @container m-0 min-w-0 scroll-mt-16 overflow-hidden border"
    >
      <figcaption className="border-tk-line bg-tk-surface flex flex-wrap items-center gap-x-2 gap-y-1 border-b px-3 py-2">
        <span className="text-ui text-tk-ink font-semibold">{title}</span>
        <span className="text-cap text-tk-ink-3">{place}</span>
        <span className="ml-auto">
          <Label>{sample}</Label>
        </span>
      </figcaption>
      <div className="flex flex-col gap-3 p-3">{children}</div>
    </figure>
  );
}

/* ─── The rulebook, rendered from docs/tether-kit/RULEBOOK.md ───────────────────────────────────────── */

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) =>
    part.startsWith("**") ? (
      <strong key={i} className="text-tk-ink font-semibold">
        {part.slice(2, -2)}
      </strong>
    ) : part.startsWith("`") ? (
      <code key={i} className="rounded-mark bg-tk-sunk font-tk-mono text-cap px-1">
        {part.slice(1, -1)}
      </code>
    ) : (
      part
    ),
  );
}

function Rulebook() {
  const out: ReactNode[] = [];
  const lines = RULEBOOK.split("\n");
  let i = 0;
  let k = 0;
  const take = (test: (l: string) => boolean) => {
    const got: string[] = [];
    while (i < lines.length && test(lines[i]!)) got.push(lines[i++]!);
    return got;
  };
  while (i < lines.length) {
    const l = lines[i]!;
    if (!l.trim() || l.startsWith("# ")) i++;
    else if (l.startsWith("## ")) {
      out.push(
        <h3 key={k++} className="text-title text-tk-ink m-0 pt-4 font-semibold">
          {l.slice(3)}
        </h3>,
      );
      i++;
    } else if (/^\s*\|/.test(l)) {
      const rows = take((x) => /^\s*\|/.test(x)).map((r) =>
        r
          .trim()
          .slice(1, -1)
          .split("|")
          .map((c) => c.trim()),
      );
      const [head, , ...body] = rows;
      out.push(
        <div key={k++} className="rounded-card border-tk-line overflow-x-auto border">
          <table className="text-ui w-full border-collapse">
            <thead>
              <tr>
                {head!.map((c) => (
                  <th
                    key={c}
                    className="border-tk-line bg-tk-sunk text-cap text-tk-ink-3 h-7 border-b px-3 text-left font-medium"
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((r, n) => (
                <tr key={n} className="border-tk-line border-b last:border-b-0">
                  {r.map((c, m) => (
                    <td key={m} className="text-tk-ink-2 px-3 py-1">
                      {inline(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (/^(- |\d+\. )/.test(l)) {
      const ordered = /^\d/.test(l);
      const items: string[] = [];
      while (
        i < lines.length &&
        (/^(- |\d+\. )/.test(lines[i]!) || /^\s{2,}\S/.test(lines[i]!)) &&
        !/^\s*\|/.test(lines[i]!)
      ) {
        const x = lines[i++]!;
        if (/^(- |\d+\. )/.test(x)) items.push(x.replace(/^(- |\d+\. )/, ""));
        else items[items.length - 1] += " " + x.trim();
      }
      const L = ordered ? "ol" : "ul";
      out.push(
        <L
          key={k++}
          className={cx(
            "text-body text-tk-ink-2 m-0 flex max-w-3xl flex-col gap-1.5 pl-5",
            ordered ? "list-decimal" : "list-disc",
          )}
        >
          {items.map((t, n) => (
            <li key={n}>{inline(t)}</li>
          ))}
        </L>,
      );
    } else {
      out.push(
        <p key={k++} className="text-body text-tk-ink-2 m-0 max-w-3xl">
          {inline(take((x) => !!x.trim() && !/^(#|- |\d+\. |\s*\|)/.test(x)).join(" "))}
        </p>,
      );
    }
  }
  return <div className="flex flex-col gap-2">{out}</div>;
}

/* ─── Foundations ───────────────────────────────────────────────────────────────────────────────────── */

const SWATCHES: [string, string[]][] = [
  ["Ground and lines", ["bg", "surface", "sunk", "hover", "line", "line-strong"]],
  ["Ink", ["ink", "ink-2", "ink-3", "ink-4"]],
  ["Action and accent", ["act", "accent", "accent-fill", "accent-tint", "accent-line"]],
  [
    "Health (patient state only)",
    [
      "ok-tint",
      "ok-text",
      "caution-tint",
      "caution-text",
      "critical-tint",
      "critical-text",
      "emergency",
      "info-tint",
      "info-text",
    ],
  ],
  [
    "Kinds",
    [
      "violet-tint",
      "violet-text",
      "sky-tint",
      "sky-text",
      "plum-tint",
      "plum-text",
      "slate-tint",
      "slate-text",
    ],
  ],
];
function Swatches() {
  return (
    <div className="flex flex-col gap-3">
      {SWATCHES.map(([name, keys]) => (
        <div key={name} className="flex flex-col gap-1">
          <span className={LABEL}>{name}</span>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2">
            {keys.map((key) => (
              <div key={key} className="flex items-center gap-2">
                <span
                  className="rounded-ctl border-tk-line-strong size-6 shrink-0 border"
                  style={{ background: `var(--tk-${key})` }}
                />
                <Code>{key}</Code>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
const TYPE: [string, string, string][] = [
  ["fig", "text-fig font-semibold", "28 · a headline figure"],
  ["head", "text-head font-semibold", "20 · section titles, tile values"],
  ["title", "text-title font-semibold", "16 · dialog titles"],
  ["body", "text-body", "14 · prose, the patient's name"],
  ["ui", "text-ui", "13 · the default: controls, rows, values"],
  ["cap", "text-cap", "12 · labels, tags, help"],
  ["micro", "text-micro", "11 · times and counts only"],
];

/* ─── The four staff screens ────────────────────────────────────────────────────────────────────────── */

function TriageScreen() {
  const d = useMemo(() => floorData(), []);
  const [tab, setTab] = useState<"open" | "done">("open");
  const open = d.queue.filter((q) => q.step !== "done");
  const done = d.queue.filter((q) => q.step === "done");
  const cols: Column<QueueRow>[] = [
    {
      key: "level",
      head: "Level",
      width: "7.5rem",
      cell: (r) => <TriageTag level={r.level}>{r.levelText}</TriageTag>,
      sort: (a, b) => (a.level ?? 9) - (b.level ?? 9),
    },
    {
      key: "who",
      head: "Patient",
      primary: true,
      cell: (r) => <TwoLine lead={<Avatar name={r.name} />} title={r.name} sub={r.who} />,
      sort: (a, b) => a.name.localeCompare(b.name),
    },
    { key: "code", head: "Code", cell: (r) => <Code>{r.code}</Code> },
    {
      key: "clinic",
      head: "Clinic",
      cell: (r) => <Label hue={HUES[r.clinicIndex % HUES.length]}>{r.clinic}</Label>,
    },
    {
      key: "reason",
      head: "Reason",
      cell: (r) => (
        <span className="text-tk-ink-2 inline-flex items-start gap-1">
          {r.own ? (
            <MessageSquareQuoteIcon
              {...ICON}
              aria-label="Their words"
              aria-hidden={undefined}
              className="text-tk-ink-3 mt-0.5 size-3 shrink-0"
            />
          ) : null}
          {r.reason}
        </span>
      ),
    },
    { key: "step", head: "Stage", cell: (r) => <Tag state={r.stepState}>{r.stepWords}</Tag> },
    {
      key: "wait",
      head: "In this stage",
      align: "right",
      width: "9rem",
      cell: (r) => (
        <span className="inline-flex w-full items-center justify-end gap-2">
          <span className="w-12">
            <Meter value={r.waitedMs} max={d.longestMs} label={`${r.waited} of the longest wait`} />
          </span>
          {r.waited}
        </span>
      ),
      sort: (a, b) => b.waitedMs - a.waitedMs,
    },
    {
      key: "act",
      head: "",
      width: "5.5rem",
      cell: (r) =>
        r.step === "triage" ? (
          <Button size="s" tone="secondary">
            Triage
          </Button>
        ) : r.step === "line" ? (
          <Button size="s" tone="ghost">
            Call
          </Button>
        ) : null,
    },
  ];
  const next = open[0];
  return (
    <Screen
      id="screen-triage"
      title="Reception and triage"
      place={`Clinic floor at ${d.clock}`}
      sample="Sample morning"
    >
      <StatRow>
        {d.steps
          .filter((s) => s.key !== "done")
          .map((s) => (
            <Stat key={s.key} label={s.label} value={s.value} />
          ))}
        <Stat label="Longest in a stage" value={d.longest} />
      </StatRow>
      {next ? (
        <Card className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className={LABEL}>Next</span>
          <TriageTag level={next.level}>{next.levelText}</TriageTag>
          <TwoLine
            lead={<Avatar name={next.name} />}
            title={next.name}
            sub={`${next.who} · ${next.reason}`}
          />
          <span className="ml-auto flex items-center gap-2">
            <span className={cx("text-cap text-tk-ink-3", NUM)}>
              {next.waited} · since {next.arrived}
            </span>
            {next.step === "triage" ? (
              <Button tone="primary" kbd="T">
                Start triage
              </Button>
            ) : (
              <Button tone="primary" kbd="C">
                Call to a room
              </Button>
            )}
          </span>
        </Card>
      ) : null}
      <Card flush>
        <CardHead
          icon={<UsersIcon {...ICON} className={ic} />}
          title="The line"
          aside="Most urgent first, then by arrival"
        >
          <span className="w-44">
            <Input
              aria-label="Search the line"
              placeholder="Name or code"
              lead={<SearchIcon {...ICON} className={ic} />}
            />
          </span>
          <Button icon={<PlusIcon {...ICON} className={ic} />}>Check in</Button>
        </CardHead>
        <Tabs
          label="The line"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "open", label: "Open", count: open.length },
            { value: "done", label: "Done today", count: done.length },
          ]}
        />
        <DataTable
          label="The line"
          columns={cols}
          rows={tab === "open" ? open : done}
          rowKey={(r) => r.id}
          empty={
            <div className="p-3">
              <EmptyState
                title="Nobody here yet"
                body="People appear when the desk checks them in."
              />
            </div>
          }
        />
      </Card>
    </Screen>
  );
}

function WardScreen() {
  const o = useMemo(() => obsData(), []);
  const w = useMemo(() => wardData(), []);
  const [view, setView] = useState<"grid" | "tiles">("grid");
  return (
    <Screen
      id="screen-ward"
      title="Nurse and ward"
      place={`Observations at ${o.now}`}
      sample="Sample night"
    >
      <div className="grid gap-3 @4xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Card flush>
          <CardHead
            icon={<ActivityIcon {...ICON} className={ic} />}
            title={o.name}
            aside={[o.frequency, o.openedBy].filter(Boolean).join(" · ")}
          >
            <Segments
              label="View"
              value={view}
              onChange={setView}
              options={[
                { value: "grid", label: "Chart" },
                { value: "tiles", label: "Latest" },
              ]}
            />
            <Button tone="primary" icon={<PlusIcon {...ICON} className={ic} />}>
              Record a set
            </Button>
          </CardHead>
          {o.news2 ? (
            <div className="border-tk-line flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-3 py-2">
              <span className="flex items-center gap-2">
                <ScoreChip size="l" value={o.news2.total} tone={o.news2.tone} label="NEWS2" />
                <span className="flex flex-col">
                  <span className="text-ui text-tk-ink font-semibold">NEWS2 at {o.news2.at}</span>
                  <span className="text-cap text-tk-ink-3">
                    {o.incomplete
                      ? `${o.incomplete} set without every input: not scored`
                      : "Every set scored"}
                  </span>
                </span>
              </span>
              <Sparkline points={o.news2.trend} label="NEWS2 trend" width={96} height={24} />
            </div>
          ) : null}
          {view === "grid" ? (
            <ObsGrid label="Sign" times={o.times} rows={o.rows} />
          ) : (
            <div className="divide-tk-line grid grid-cols-2 divide-x divide-y @2xl:grid-cols-3">
              {o.tiles.map((t) => (
                <VitalTile key={t.key} vital={t} />
              ))}
            </div>
          )}
          <div className="border-tk-line flex flex-col gap-1 border-t px-3 py-2">
            <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
              {o.bands.map((b) => (
                <li
                  key={b.range}
                  className="text-cap text-tk-ink-2 inline-flex items-center gap-1.5"
                >
                  <ScoreChip value={b.short} tone={b.tone} label="NEWS2" />
                  {b.label}
                </li>
              ))}
            </ul>
            <p className="text-cap text-tk-ink-3 m-0">{o.bandSource}</p>
          </div>
        </Card>
        <Card flush>
          <CardHead
            icon={<BedDoubleIcon {...ICON} className={ic} />}
            title="Beds"
            count={`${w.occupied} of ${w.total}`}
            aside="Sample states"
          />
          <div className="flex flex-col gap-3 p-3">
            <BedStrip label="Beds" beds={w.cells} />
            <SegBar label="Beds by state" segments={w.segments} />
          </div>
        </Card>
      </div>
    </Screen>
  );
}

function DeskScreen() {
  const d = useMemo(() => deskData(), []);
  return (
    <Screen
      id="screen-desk"
      title="Doctor's desk"
      place="Clerking · history"
      sample="Synthetic patient"
    >
      <PatientBar
        name={d.patient.name}
        who={d.who}
        allergies={{ state: "listed", items: d.allergies }}
        weight={null}
        actions={
          <>
            <Button icon={<ClipboardListIcon {...ICON} className={ic} />}>Orders</Button>
            <Button tone="primary" disabledReason="Impression and plan are not written yet">
              Sign note
            </Button>
          </>
        }
      >
        <Fact label="NEWS2">
          <span className="flex items-center gap-1.5">
            <ScoreChip
              value={d.news2.total}
              tone={d.news2.single3 ? "critical" : d.news2.total >= 5 ? "caution" : undefined}
              label="NEWS2"
            />
            {d.news2.provisional ? (
              <span className="text-cap text-tk-ink-3">Incomplete</span>
            ) : null}
          </span>
        </Fact>
      </PatientBar>
      <div className="grid gap-3 @3xl:grid-cols-[18rem_minmax(0,1fr)] @6xl:grid-cols-[18rem_minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-3">
          <Card flush>
            <CardHead
              icon={<ActivityIcon {...ICON} className={ic} />}
              title="Vital signs"
              aside="At triage"
            />
            <div className="px-3 py-1">
              <VitalRows
                vitals={d.vitals}
                pointsLabel={(n) => `${n} NEWS2 ${n === 1 ? "point" : "points"}`}
              />
            </div>
          </Card>
          <Card flush>
            <CardHead
              icon={<PillIcon {...ICON} className={ic} />}
              title="Medicines"
              count={d.medicines.length}
              aside="As the patient reports"
            />
            <ul className="m-0 flex list-none flex-col px-3 py-1">
              {d.medicines.map((m) => (
                <li
                  key={m}
                  className="border-tk-line text-ui text-tk-ink flex min-h-7 items-center border-b last:border-b-0"
                >
                  {m}
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <Card flush>
          <CardHead
            icon={<StethoscopeIcon {...ICON} className={ic} />}
            title="Note"
            aside="Written from the answers as you go"
          >
            <Tag state="doing">Draft</Tag>
          </CardHead>
          <div className="p-2">
            <NoteBlocks blocks={d.blocks} current="history" />
          </div>
        </Card>
        <Card flush className="@3xl:col-span-2 @6xl:col-span-1">
          <CardHead
            icon={<FlagIcon {...ICON} className={ic} />}
            title="Flags"
            count={d.flags.length}
            aside="Raised by the signed rules"
          />
          <div className="px-3 py-1">
            <FlagList flags={d.flags} words={{ urgent: "Urgent", caution: "Caution" }} />
          </div>
        </Card>
      </div>
    </Screen>
  );
}

function AdminScreen() {
  const f = useMemo(() => floorData(), []);
  const w = useMemo(() => wardData(), []);
  type C = (typeof f.clinics)[number];
  const cols: Column<C>[] = [
    {
      key: "name",
      head: "Clinic",
      primary: true,
      cell: (c) => <TwoLine title={<Label hue={HUES[c.index % HUES.length]}>{c.name}</Label>} />,
      sort: (a, b) => a.name.localeCompare(b.name),
    },
    { key: "room", head: "Room", cell: (c) => c.room },
    { key: "hours", head: "Hours", cell: (c) => <span className={NUM}>{c.hours}</span> },
    {
      key: "doctors",
      head: "Doctors",
      cell: (c) => (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {c.doctors.map((n) => (
            <span key={n} className="inline-flex items-center gap-1">
              <Avatar name={n} size="s" />
              {n}
            </span>
          ))}
        </span>
      ),
    },
    {
      key: "open",
      head: "Open visits",
      align: "right",
      cell: (c) => c.open,
      sort: (a, b) => b.open - a.open,
    },
    {
      key: "longest",
      head: "Longest in a stage",
      align: "right",
      width: "10rem",
      cell: (c) =>
        c.longest ? (
          <span className="inline-flex w-full items-center justify-end gap-2">
            <span className="w-12">
              <Meter value={c.longestMs} max={f.longestMs} label="Share of the longest wait" />
            </span>
            {c.longest}
          </span>
        ) : (
          <span className="text-tk-ink-3">Nobody waiting</span>
        ),
      sort: (a, b) => b.longestMs - a.longestMs,
    },
  ];
  return (
    <Screen
      id="screen-admin"
      title="Hospital admin"
      place={`Today at ${f.clock}`}
      sample="Sample day"
    >
      <StatRow>
        <Stat label="Open visits" value={f.queue.filter((q) => q.step !== "done").length} />
        <Stat label="Done today" value={f.queue.filter((q) => q.step === "done").length} />
        <Stat label="Longest in a stage" value={f.longest} />
        <Stat
          label="Beds occupied"
          value={w.occupied}
          unit={`of ${w.total}`}
          note={`${w.free} free`}
        />
      </StatRow>
      <div className="grid gap-3 @4xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Card flush>
          <CardHead
            icon={<Building2Icon {...ICON} className={ic} />}
            title="Clinics today"
            count={f.clinics.length}
          />
          <DataTable
            label="Clinics today"
            columns={cols}
            rows={f.clinics}
            rowKey={(c) => c.id}
            sortBy="open"
          />
        </Card>
        <div className="flex flex-col gap-3">
          <Card flush>
            <CardHead icon={<UsersIcon {...ICON} className={ic} />} title="Visits by stage" />
            <div className="p-3">
              <SegBar label="Visits by stage" segments={f.steps} />
            </div>
          </Card>
          <Card flush>
            <CardHead
              icon={<BedDoubleIcon {...ICON} className={ic} />}
              title="Beds by state"
              aside="Sample states"
            />
            <div className="p-3">
              <SegBar label="Beds by state" segments={w.segments} />
            </div>
          </Card>
        </div>
      </div>
    </Screen>
  );
}

/* ─── Parts ─────────────────────────────────────────────────────────────────────────────────────────── */

function Parts() {
  const [seg, setSeg] = useState<"all" | "mine" | "ward">("all");
  const [chips, setChips] = useState<string[]>(["night"]);
  const [on, setOn] = useState(true);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const states: [WorkState, string][] = [
    ["todo", "Waiting"],
    ["doing", "At tests"],
    ["live", "With a doctor"],
    ["done", "Done"],
  ];
  return (
    <>
      <Grid>
        <Ex title="Button" rules="C5 C7 S4 S5 A5 A6">
          <div className="flex flex-col gap-3">
            <Row>
              <Button tone="primary">Start triage</Button>
              <Button>Check in</Button>
              <Button tone="ghost">Cancel</Button>
              <Button tone="link">Open the chart</Button>
              <Button tone="emergency" icon={<SirenIcon {...ICON} className={ic} />}>
                Call resus
              </Button>
            </Row>
            <Row>
              <Button size="s">Small 24</Button>
              <Button size="m">Default 28</Button>
              <Button size="l">Large 32</Button>
              <Button kbd="N" icon={<PlusIcon {...ICON} className={ic} />}>
                New visit
              </Button>
              <IconButton label="Search">
                <SearchIcon {...ICON} className={ic} />
              </IconButton>
              <IconButton label="Add" tone="secondary">
                <PlusIcon {...ICON} className={ic} />
              </IconButton>
            </Row>
            <Row>
              <Button
                tone="primary"
                busy={busy}
                onClick={() => {
                  setBusy(true);
                  setTimeout(() => setBusy(false), 1600);
                }}
              >
                Send to the ward
              </Button>
              <Button tone="primary" disabledReason="Sign the discharge summary first">
                Discharge
              </Button>
              <span className="text-cap text-tk-ink-3">
                Hover or focus Discharge for its reason.
              </span>
            </Row>
          </div>
        </Ex>
        <Ex title="Tags: four kinds, never mixed" rules="T1 T2 C1 C2 C6">
          <div className="flex flex-col gap-2">
            <Props
              items={[
                {
                  label: "Tag · work",
                  value: (
                    <Row>
                      {states.map(([s, w]) => (
                        <Tag key={s} state={s}>
                          {w}
                        </Tag>
                      ))}
                    </Row>
                  ),
                },
                {
                  label: "Label · kind",
                  value: (
                    <Row>
                      {HUES.map((h) => (
                        <Label key={h} hue={h}>
                          {h[0]!.toUpperCase() + h.slice(1)}
                        </Label>
                      ))}
                    </Row>
                  ),
                },
                {
                  label: "StatusTag · patient",
                  value: (
                    <Row>
                      <StatusTag tone="ok">In range</StatusTag>
                      <StatusTag tone="caution">Not weighed</StatusTag>
                      <StatusTag tone="critical">Urgent</StatusTag>
                      <StatusTag tone="info">Isolation</StatusTag>
                    </Row>
                  ),
                },
                {
                  label: "TriageTag",
                  value: (
                    <Row>
                      {([1, 2, 3, 4, 5] as const).map((l) => (
                        <TriageTag key={l} level={l}>
                          L{l}
                        </TriageTag>
                      ))}
                      <TriageTag level={null}>Not triaged</TriageTag>
                    </Row>
                  ),
                },
                {
                  label: "ScoreChip",
                  value: (
                    <Row>
                      <ScoreChip value={1} label="Score" />
                      <ScoreChip value={5} tone="caution" label="Score" />
                      <ScoreChip value={7} tone="critical" label="Score" />
                      <ScoreChip value={null} label="Score" />
                      <ScoreChip size="l" value={3} label="Score" />
                    </Row>
                  ),
                },
                {
                  label: "Count",
                  value: (
                    <Row>
                      <Count>12</Count>
                    </Row>
                  ),
                },
              ]}
            />
          </div>
        </Ex>
        <Ex title="Fields" rules="A1 A2 A3 C1">
          <div className="grid gap-3 @md:grid-cols-2">
            <Field label="Booking code" hint="Six characters, on the patient's ticket.">
              {(ids) => <Input {...ids} defaultValue="K7M-42Q" className="font-tk-mono" />}
            </Field>
            <Field label="Weight" error="Enter a weight between 2 and 250 kg.">
              {(ids) => <Input {...ids} inputMode="decimal" defaultValue="300" unit="kg" />}
            </Field>
            <Field label="Phone">
              {(ids) => (
                <Input {...ids} inputMode="numeric" prefix="+256" placeholder="772 123 456" />
              )}
            </Field>
            <Field label="Clinic">
              {(ids) => (
                <Select {...ids} defaultValue="med">
                  <option value="med">Medical outpatients</option>
                  <option value="ante">Antenatal</option>
                  <option value="eye">Eye clinic</option>
                </Select>
              )}
            </Field>
            <Field label="Handover note" optional className="@md:col-span-2">
              {(ids) => <Textarea {...ids} placeholder="What the next shift needs to know" />}
            </Field>
          </div>
        </Ex>
        <Ex title="Choosing: one selected look per job" rules="S1 A4">
          <div className="flex flex-col gap-3">
            <Props
              items={[
                {
                  label: "Segments",
                  value: (
                    <Segments
                      label="Whose patients"
                      value={seg}
                      onChange={setSeg}
                      options={[
                        { value: "all", label: "All" },
                        { value: "mine", label: "Mine" },
                        { value: "ward", label: "This ward" },
                      ]}
                    />
                  ),
                },
                {
                  label: "Chips",
                  value: (
                    <ChipGroup
                      label="Timing"
                      value={chips}
                      onChange={setChips}
                      options={[
                        { value: "constant", label: "Constant" },
                        { value: "night", label: "Worse at night" },
                        { value: "morning", label: "Worse in the morning" },
                        { value: "exertion", label: "On exertion" },
                      ]}
                    />
                  ),
                },
                {
                  label: "Switch",
                  value: <Switch checked={on} onChange={setOn} label="Measure urine" />,
                },
                {
                  label: "Checkbox",
                  value: <Checkbox label="Allergies confirmed this visit" defaultChecked />,
                },
              ]}
            />
          </div>
        </Ex>
        <Ex title="Card, header and record rows" rules="E1 E3 L2 D5 N6">
          <Card flush>
            <CardHead
              icon={<UserIcon {...ICON} className={ic} />}
              title="Visit"
              aside="Booked at the desk"
            >
              <Button size="s" tone="ghost">
                Change
              </Button>
            </CardHead>
            <Props
              className="p-3"
              items={[
                {
                  icon: <Building2Icon {...ICON} className={ic} />,
                  label: "Clinic",
                  value: <Label hue="violet">Medical outpatients</Label>,
                },
                {
                  icon: <CalendarIcon {...ICON} className={ic} />,
                  label: "Day",
                  value: "Monday 8 December",
                },
                {
                  icon: <ClockIcon {...ICON} className={ic} />,
                  label: "Arrived",
                  value: <span className={NUM}>08:12</span>,
                },
                {
                  icon: <UsersIcon {...ICON} className={ic} />,
                  label: "Stage",
                  value: <Tag state="live">With a doctor</Tag>,
                },
              ]}
            />
          </Card>
        </Ex>
        <Ex title="Figures, trend and parts of a whole" rules="N3 N4 N5 C1">
          <div className="flex flex-col gap-3">
            <StatRow>
              <Stat label="Open visits" value={18} change={{ dir: "up", text: "4 since 08:00" }} />
              <Stat
                label="Median triage"
                value={6}
                unit="min"
                change={{ dir: "flat", text: "no change" }}
              />
              <Stat label="Beds free" value={3} unit="of 12" />
            </StatRow>
            <Row>
              <span className={LABEL}>Sparkline</span>
              <Sparkline points={[5, 4, 4, 3, 2, 1]} label="Falling from 5 to 1" />
              <span className={LABEL}>Meter</span>
              <span className="w-24">
                <Meter value={29} max={45} label="29 of 45 minutes" />
              </span>
            </Row>
            <SegBar
              label="Example parts"
              segments={[
                { key: "a", label: "For triage", value: 7 },
                { key: "b", label: "In the line", value: 6 },
                { key: "c", label: "With a doctor", value: 3 },
                { key: "d", label: "At tests", value: 2 },
              ]}
            />
            <p className="text-cap text-tk-ink-3 m-0">
              Example figures to show the parts; not from a record.
            </p>
          </div>
        </Ex>
      </Grid>
      <Ex
        title="Dialog: centred, landscape, one primary action"
        rules="L4 X1"
        note="Drawn in the page so it can be seen at rest. The button opens the real one."
      >
        <div className="flex flex-col items-center gap-3">
          <Button onClick={() => setOpen(true)}>Open the dialog</Button>
          <DialogBody inline open onClose={() => undefined} />
          <DialogBody open={open} onClose={() => setOpen(false)} />
        </div>
      </Ex>
      <Ex title="Empty state" rules="N1">
        <EmptyState
          title="No observations yet"
          body="The chart opens when the first set is recorded."
          action={
            <Button size="s" icon={<PlusIcon {...ICON} className={ic} />}>
              Record a set
            </Button>
          }
        />
      </Ex>
    </>
  );
}

function DialogBody({
  open,
  onClose,
  inline,
}: {
  open: boolean;
  onClose: () => void;
  inline?: boolean;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      inline={inline}
      title="Check in"
      description="Confirm who this is and where they are going."
      actions={
        <>
          <Button tone="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button tone="primary" onClick={onClose}>
            Check in
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 @md:grid-cols-2">
        <Field label="Booking code">
          {(ids) => <Input {...ids} defaultValue="K7M-42Q" className="font-tk-mono" />}
        </Field>
        <Field label="Clinic">
          {(ids) => (
            <Select {...ids}>
              <option>Medical outpatients</option>
              <option>Antenatal</option>
            </Select>
          )}
        </Field>
        <Field label="Reason, in their words" optional className="sm:col-span-2">
          {(ids) => <Textarea {...ids} rows={2} />}
        </Field>
      </div>
    </Dialog>
  );
}

/* ─── The page ──────────────────────────────────────────────────────────────────────────────────────── */

const NAV: [string, string][] = [
  ["screens", "Staff screens"],
  ["rulebook", "Rulebook"],
  ["colour", "Colour"],
  ["type", "Type and shape"],
  ["parts", "Core parts"],
  ["clinical", "Clinical parts"],
];
type Theme = "auto" | "light" | "dark";

export function Site() {
  const [theme, setTheme] = useState<Theme>("auto");
  useEffect(() => {
    if (theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);
  const d = useMemo(() => deskData(), []);
  const o = useMemo(() => obsData(), []);
  return (
    <div className="bg-tk-bg font-tk text-ui text-tk-ink min-h-dvh antialiased">
      <header className="border-tk-line bg-tk-surface sticky top-0 z-20 flex flex-wrap items-center gap-x-4 gap-y-1 border-b px-4 py-2">
        <span className="text-body text-tk-ink font-semibold">Tether Kit</span>
        <Label>Staff · prototype</Label>
        <nav aria-label="Sections" className="flex flex-wrap gap-x-3 gap-y-1">
          {NAV.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className="rounded-mark text-ui text-tk-ink-2 hover:text-tk-ink no-underline"
            >
              {label}
            </a>
          ))}
        </nav>
        <span className="ml-auto">
          <Segments
            label="Theme"
            value={theme}
            onChange={setTheme}
            options={[
              { value: "auto", label: "Auto" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
        </span>
      </header>
      <main className="mx-auto flex max-w-7xl flex-col gap-8 px-4 pt-8 pb-24">
        <div className="flex flex-col gap-2">
          <h1 className="text-fig text-tk-ink m-0 font-semibold">
            Dense screens for hospital staff
          </h1>
          <p className="text-body text-tk-ink-2 m-0 max-w-2xl">
            A component library for doctors, nurses, reception and hospital admin. Compact like a
            good record tool, with the rules medicine needs: colour that only ever means the
            patient, values that say when they are missing, and flags that say why. Every example
            below runs on the product&apos;s own fixtures and engines.
          </p>
        </div>
        <Section
          id="screens"
          title="Staff screens"
          lead="Four screens built only from kit parts, to judge the direction on real medical content. Narrow the window: tables become cards and columns stack."
        >
          <DeskScreen />
          <WardScreen />
          <TriageScreen />
          <AdminScreen />
        </Section>
        <Section
          id="rulebook"
          title="Rulebook"
          lead="The guide new parts are built from. Its source is docs/tether-kit/RULEBOOK.md; rules marked tested fail the build when broken."
        >
          <Rulebook />
        </Section>
        <Section
          id="colour"
          title="Colour"
          lead="Ink on white, one accent, and health colours kept for the patient. Switch the theme at the top right: every token has a designed dark value."
        >
          <Swatches />
        </Section>
        <Section
          id="type"
          title="Type and shape"
          lead="Seven type steps, four corners, three control heights. Nothing in between."
        >
          <Grid>
            <Ex title="Type scale" rules="Y1 Y2 Y6">
              <div className="flex flex-col gap-1">
                {TYPE.map(([name, cls, use]) => (
                  <div key={name} className="flex flex-wrap items-baseline gap-x-3">
                    <span className={cx(cls, "text-tk-ink", NUM)}>118 mmHg</span>
                    <Code>{name}</Code>
                    <span className="text-cap text-tk-ink-3">{use}</span>
                  </div>
                ))}
              </div>
            </Ex>
            <Ex title="Corners and heights" rules="E2 D2">
              <div className="flex flex-col gap-3">
                <Row>
                  {(
                    [
                      ["mark 4", "rounded-mark"],
                      ["ctl 6", "rounded-ctl"],
                      ["card 8", "rounded-card"],
                      ["panel 12", "rounded-panel"],
                    ] as const
                  ).map(([n, c]) => (
                    <span
                      key={n}
                      className={cx(
                        "border-tk-line-strong bg-tk-surface text-cap text-tk-ink-2 flex h-12 w-20 items-center justify-center border",
                        c,
                      )}
                    >
                      {n}
                    </span>
                  ))}
                </Row>
                <Row>
                  {(
                    [
                      ["24", "h-6"],
                      ["28", "h-7"],
                      ["32", "h-8"],
                    ] as const
                  ).map(([n, c]) => (
                    <span
                      key={n}
                      className={cx(
                        "rounded-ctl border-tk-line-strong bg-tk-surface text-cap text-tk-ink-2 flex w-20 items-center justify-center border",
                        c,
                      )}
                    >
                      {n} px
                    </span>
                  ))}
                  <span className="text-cap text-tk-ink-3">Rows are 32; observation rows 28.</span>
                </Row>
              </div>
            </Ex>
          </Grid>
        </Section>
        <Section
          id="parts"
          title="Core parts"
          lead="The small set most screens are made of. Each example names the rules it shows."
        >
          <Parts />
        </Section>
        <Section
          id="clinical"
          title="Clinical parts"
          lead="Parts that carry a patient's data. Each takes its values, words and tones from the caller; none computes a score or holds clinical wording."
        >
          <Ex
            title="PatientBar: the three states of a fact that must not be hidden"
            rules="K1 K7 N1"
            note="Synthetic patient from the clerking fixture; the second and third bars show the missing states."
          >
            <div className="flex flex-col gap-2">
              <PatientBar
                name={d.patient.name}
                who={d.who}
                ids={[{ label: "Bed", value: "B4" }]}
                place="Medical ward"
                allergies={{ state: "listed", items: d.allergies }}
                weight={
                  o.weight ? { text: `${o.weight.kg} kg`, note: `from ${o.weight.source}` } : null
                }
              />
              <PatientBar
                name={d.patient.name}
                who={d.who}
                allergies={{ state: "not_recorded", words: "Not recorded" }}
                weight={null}
                actions={<Button size="s">Record allergies</Button>}
              />
              <PatientBar
                name={d.patient.name}
                who={d.who}
                allergies={{ state: "none_known", words: "No known drug allergies" }}
                weight={null}
                weightMissing="Unable to weigh"
                tag={<Label>Restricted record</Label>}
              />
            </div>
          </Ex>
          <Grid>
            <Ex
              title="VitalRows: value, points and gaps"
              rules="K2 N1 C2 C3"
              note="NEWS2 points from the product's scoring engine over the fixture's triage vitals."
            >
              <Card>
                <VitalRows
                  vitals={d.vitals}
                  pointsLabel={(n) => `${n} NEWS2 ${n === 1 ? "point" : "points"}`}
                />
              </Card>
            </Ex>
            <Ex
              title="FlagList: every flag says why"
              rules="K3 L5 C2"
              note="Raised by the signed clerking rules for this patient."
            >
              <Card>
                <FlagList flags={d.flags} words={{ urgent: "Urgent", caution: "Caution" }} />
              </Card>
            </Ex>
          </Grid>
          <Ex
            title="ObsGrid and VitalTile"
            rules="N1 N2 N3 Y4 L3"
            note="The monitoring fixture's night. A dot is an hour with no entry."
            pad={false}
          >
            <ObsGrid label="Sign" times={o.times} rows={o.rows} />
            <div className="divide-tk-line border-tk-line grid grid-cols-2 divide-x border-t @2xl:grid-cols-5">
              {o.tiles.map((t) => (
                <VitalTile key={t.key} vital={t} />
              ))}
            </div>
          </Ex>
        </Section>
        <p className="text-cap text-tk-ink-3 m-0">
          Tether Kit prototype for staff screens. Built from components/tether-kit. Examples, not
          patients.
        </p>
      </main>
    </div>
  );
}
