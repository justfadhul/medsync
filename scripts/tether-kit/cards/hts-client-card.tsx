/**
 * The HIV Counselling and Testing (HTS) client card, three ways: the fill form staff enter a visit on, the client's
 * slip the client holds (no more than the paper slip carries), and the paper card at its true size (A4), blank or
 * filled. The result, and every field that shows or implies it, is hidden on screen until someone reveals it with
 * a reason; each reveal and each re-hide is written to a log. The result is drawn in ink: it is not an emergency,
 * and no colour is given to it. Data and rules: `hts-client-data.ts`. Sample, not CSO-signed.
 */
import type { Entry, FieldDef, Problem, Values } from "./card-model";
import type { HtsClient, HtsFacility } from "./hts-client-data";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  EyeIcon,
  EyeOffIcon,
  FileTextIcon,
  LockIcon,
  PrinterIcon,
  ScrollTextIcon,
} from "lucide-react";

import {
  Banner,
  Button,
  Code,
  cx,
  Dialog,
  EmptyState,
  ICON,
  Notice,
  NUM,
  RadioGroup,
  Segments,
  Select,
  Tag,
} from "@/components/tether-kit";
import { Line, Lines, Panel, Views } from "../desk-frame";
import { PrintPreview } from "../lab-print";
import { PrintCopy } from "../lab-request-print";
import { CardForm } from "./card-form";
import { answered, clean, fmtDate, list, str, validate, word } from "./card-model";
import {
  ageOn,
  DEMO_TODAY,
  emptyValues,
  FIELDS,
  htsChecks,
  SAMPLE_CLIENT,
  SAMPLE_ENTRIES,
  SAMPLE_FACILITY,
  SECTIONS,
  SENSITIVE_KEYS,
  SOURCES,
} from "./hts-client-data";

/** A source's short name, for asides and the paper's footnote. */
export const SRC_WORD: Record<string, string> = {
  moh2010: "2010 MoH card (Annex VI)",
  acp018: "HMIS ACP 018 (UgandaEMR)",
};
const srcWord = (id: string) => SRC_WORD[id] ?? id;

/* ─── Reveal: the result stays hidden until someone opens it, with a reason, and it is logged ───────── */

/** Why someone opens a result. Sample reasons for the demo; the real list is the owner's and the CSO's. */
export const REVEAL_REASONS = [
  { value: "giving", label: "Giving the result to the client" },
  { value: "linking", label: "Linking the client to care or prevention" },
  { value: "checking", label: "Checking the entry against the register" },
  { value: "printing", label: "Printing the filled card" },
] as const;
export type RevealReason = (typeof REVEAL_REASONS)[number]["value"];

export interface RevealLogItem {
  n: number;
  at: string;
  by: string;
  entry: string;
  where: string;
  act: "shown" | "hidden";
  reason?: string;
}

const clock = () => new Date().toTimeString().slice(0, 5);
const entryWord = (e: Entry) =>
  `${fmtDate(str(e.values, "date"))} · serial ${str(e.values, "serialNo") || "not recorded"}`;

/** Who may see what, and the log: one hook, so the workbench and the library's live states behave alike. */
export function useReveal(by: string) {
  const [shownIds, setShown] = useState<ReadonlySet<string>>(new Set());
  const [log, setLog] = useState<RevealLogItem[]>([]);
  const [asking, setAsking] = useState<{ entry: Entry; where: string } | null>(null);
  const add = (item: Omit<RevealLogItem, "n" | "at" | "by">) =>
    setLog((l) => [{ n: l.length + 1, at: clock(), by, ...item }, ...l]);
  return {
    isShown: (id: string) => shownIds.has(id),
    ask: (entry: Entry, where: string) => setAsking({ entry, where }),
    hide: (entry: Entry, where: string) => {
      setShown((s) => {
        const n = new Set(s);
        n.delete(entry.id);
        return n;
      });
      add({ entry: entryWord(entry), where, act: "hidden" });
    },
    log,
    dialog: (
      <RevealDialog
        target={asking ? entryWord(asking.entry) : ""}
        open={!!asking}
        onCancel={() => setAsking(null)}
        onConfirm={(reason) => {
          if (!asking) return;
          setShown((s) => new Set(s).add(asking.entry.id));
          add({
            entry: entryWord(asking.entry),
            where: asking.where,
            act: "shown",
            reason: REVEAL_REASONS.find((r) => r.value === reason)?.label,
          });
          setAsking(null);
        }}
      />
    ),
  };
}
export type Reveal = ReturnType<typeof useReveal>;

function RevealDialog({
  open,
  target,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  target: string;
  onCancel: () => void;
  onConfirm: (reason: RevealReason) => void;
}) {
  const [reason, setReason] = useState<RevealReason | null>(null);
  const close = () => {
    setReason(null);
    onCancel();
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title="Show the HIV result"
      description={`${SAMPLE_CLIENT.name} · ${target}. Showing it is written to the log with your name, the time and the reason.`}
      actions={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button
            tone="primary"
            icon={<EyeIcon {...ICON} className="size-4" />}
            disabledReason={reason ? undefined : "Choose why you are opening the result"}
            onClick={() => {
              if (!reason) return;
              onConfirm(reason);
              setReason(null);
            }}
          >
            Show the result
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <RadioGroup<RevealReason>
          label="Why are you opening it?"
          value={reason}
          onChange={setReason}
          options={REVEAL_REASONS}
        />
        <Notice>
          Sample reasons for the demo; the real list needs the owner’s and the CSO’s sign-off.
        </Notice>
      </div>
    </Dialog>
  );
}

/** A hidden value said in words, with the one way to open it. */
function Hidden({ onShow, small }: { onShow?: () => void; small?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={cx(
          "bg-tk-sunk text-tk-ink-2 rounded-mark inline-flex items-center gap-1 px-1.5",
          small ? "text-cap" : "text-ui py-0.5",
        )}
      >
        <LockIcon {...ICON} className="size-3 shrink-0" />
        Result hidden
      </span>
      {onShow ? (
        <Button
          size="s"
          tone="ghost"
          icon={<EyeIcon {...ICON} className="size-3.5" />}
          onClick={onShow}
        >
          Show
        </Button>
      ) : null}
    </span>
  );
}

export function RevealLog({ items }: { items: readonly RevealLogItem[] }) {
  return (
    <Panel
      title="Result log"
      count={items.length}
      icon={<ScrollTextIcon {...ICON} className="size-4" />}
    >
      {items.length ? (
        <Lines label="Result log">
          {items.map((l) => (
            <Line
              key={l.n}
              title={`${l.act === "shown" ? "Shown" : "Hidden again"} · ${l.entry}`}
              note={`${l.by} · ${l.where}${l.reason ? ` · ${l.reason}` : ""}`}
              meta={l.at}
            />
          ))}
        </Lines>
      ) : (
        <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">
          No result has been opened. Each time one is shown or hidden again, it is written here
          (demo log, kept in this page only).
        </p>
      )}
    </Panel>
  );
}

/* ─── The client's slip: what the client holds ───────────────────────────────────────────────────────── */

const SLIP_RESULT = [
  { value: "positive", label: "Positive" },
  { value: "negative", label: "Negative" },
] as const;

/**
 * One visit's client's slip, as the 2010 card prints it below the cut line: date, name, sex, age, district, health
 * facility, serial no., test results (Positive, Negative), comments, counsellor's name and date. Nothing else.
 */
export function HtsSlip({
  client,
  facility,
  entry,
  shown,
  onShow,
  onHide,
}: {
  client: HtsClient;
  facility: HtsFacility;
  entry: Entry;
  shown: boolean;
  onShow: () => void;
  onHide: () => void;
}) {
  const v = entry.values;
  const result = str(v, "finalResult");
  const rows: { label: string; value: ReactNode }[] = [
    { label: "Date", value: fmtDate(str(v, "date")) },
    { label: "Client's name", value: client.name },
    { label: "Sex", value: client.sex },
    { label: "Age", value: str(v, "age") ? `${str(v, "age")} years` : <Missing /> },
    { label: "District name", value: facility.district },
    { label: "Health facility", value: facility.healthUnit },
    { label: "Serial no.", value: <Code>{str(v, "serialNo") || "not recorded"}</Code> },
  ];
  return (
    <article
      aria-label={`Client's slip, ${entryWord(entry)}`}
      className="bg-tk-surface border-tk-line rounded-card flex max-w-xl flex-col border"
    >
      <header className="border-tk-line flex flex-wrap items-baseline gap-x-2 gap-y-1 border-b px-3 py-2">
        <h3 className="text-ui text-tk-ink m-0 font-semibold">Client’s slip</h3>
        <span className={cx("text-cap text-tk-ink-3", NUM)}>{fmtDate(str(v, "date"))}</span>
        <span className="ml-auto">
          <Tag state="done">Sample</Tag>
        </span>
      </header>
      <dl className="m-0 grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] gap-x-3 gap-y-1.5 px-3 py-2.5">
        {rows.map((r) => (
          <div key={r.label} className="col-span-2 grid grid-cols-subgrid items-baseline">
            <dt className="text-cap text-tk-ink-3">{r.label}</dt>
            <dd className="text-ui text-tk-ink m-0">{r.value}</dd>
          </div>
        ))}
        <div className="col-span-2 grid grid-cols-subgrid items-start">
          <dt className="text-cap text-tk-ink-3 pt-0.5">Test results</dt>
          <dd className="text-ui text-tk-ink m-0 flex flex-col gap-1">
            {shown ? (
              <>
                <span className="flex flex-wrap gap-x-4 gap-y-1">
                  {SLIP_RESULT.map((o) => (
                    <PaperOpt key={o.value} on={result === o.value} label={o.label} />
                  ))}
                </span>
                {result && result !== "positive" && result !== "negative" ? (
                  <span className="text-cap text-tk-ink-2">
                    Recorded as {word(fieldOf("finalResult"), v)}: the slip has no box for it, so
                    neither is ticked.
                  </span>
                ) : !result ? (
                  <span className="text-cap text-tk-ink-3">No result recorded on this visit.</span>
                ) : null}
                <span>
                  <Button
                    size="s"
                    tone="ghost"
                    icon={<EyeOffIcon {...ICON} className="size-3.5" />}
                    onClick={onHide}
                  >
                    Hide again
                  </Button>
                </span>
              </>
            ) : (
              <Hidden onShow={onShow} />
            )}
          </dd>
        </div>
        <div className="col-span-2 grid grid-cols-subgrid items-baseline">
          <dt className="text-cap text-tk-ink-3">Comments</dt>
          <dd className="text-ui text-tk-ink m-0">
            {str(v, "comments") || <Missing words="No comments" />}
          </dd>
        </div>
        <div className="col-span-2 grid grid-cols-subgrid items-baseline">
          <dt className="text-cap text-tk-ink-3">Counsellor’s name</dt>
          <dd className="text-ui text-tk-ink m-0">{str(v, "counsellor") || <Missing />}</dd>
        </div>
      </dl>
    </article>
  );
}

function Missing({ words = "Not recorded" }: { words?: string }) {
  return <span className="text-tk-ink-3">{words}</span>;
}

function PaperOpt({ on, label }: { on: boolean; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        aria-hidden
        className="border-tk-ink rounded-mark inline-flex size-4 shrink-0 items-center justify-center border text-[0.75em] leading-none"
      >
        {on ? "✕" : ""}
      </span>
      <span className="sr-only">{on ? "ticked:" : "not ticked:"}</span>
      {label}
    </span>
  );
}

const fieldOf = (key: string) => FIELDS.find((f) => f.key === key)!;

/** All of a client's slips, newest first, or the empty card said in words. */
export function HtsSlips({
  client,
  facility,
  entries,
  reveal,
  where,
}: {
  client: HtsClient;
  facility: HtsFacility;
  entries: readonly Entry[];
  reveal: Reveal;
  where: string;
}) {
  if (!entries.length)
    return (
      <EmptyState
        icon={<FileTextIcon {...ICON} className="size-4" />}
        title="No visits on this card yet"
        body="A slip appears here when a visit is saved on the Fill view."
      />
    );
  return (
    <div className="flex flex-col gap-3">
      {[...entries].reverse().map((e) => (
        <HtsSlip
          key={e.id}
          client={client}
          facility={facility}
          entry={e}
          shown={reveal.isShown(e.id)}
          onShow={() => reveal.ask(e, where)}
          onHide={() => reveal.hide(e, where)}
        />
      ))}
    </div>
  );
}

/* ─── The paper card ─────────────────────────────────────────────────────────────────────────────────── */

const CELL = "border-tk-line flex min-h-[2.4em] flex-col gap-0.5 border-b px-1.5 py-1";

function PaperHead({ children, aside }: { children: ReactNode; aside?: string }) {
  return (
    <h3 className="text-tk-ink m-0 mt-[0.9em] flex flex-wrap items-baseline justify-between gap-x-2 border-b border-current pb-0.5 text-[1.05em] font-semibold">
      {children}
      {aside ? <span className="text-tk-ink-3 text-[0.8em] font-normal">{aside}</span> : null}
    </h3>
  );
}

function PaperCell({
  label,
  note,
  children,
}: {
  label: string;
  note?: string;
  children?: ReactNode;
}) {
  return (
    <div className={CELL}>
      <span className="text-tk-ink-3 text-[0.82em]">
        {label}
        {note ? ` · ${note}` : null}
      </span>
      <span className="text-tk-ink min-h-[1.2em]">{children}</span>
    </div>
  );
}

function PaperValue({
  f,
  v,
  blank,
  hide,
}: {
  f: FieldDef;
  v: Values;
  blank: boolean;
  hide: boolean;
}) {
  if (!blank && hide && f.sensitive && answered(v, f))
    return <span className="text-tk-ink-3 italic">Hidden on screen</span>;
  if (f.options) {
    const chosen = blank ? [] : f.kind === "multi" ? list(v, f.key) : [str(v, f.key)];
    return (
      <span className="flex flex-wrap gap-x-3 gap-y-0.5">
        {f.options.map((o) => (
          <PaperOpt key={o.value} on={chosen.includes(o.value)} label={o.label} />
        ))}
      </span>
    );
  }
  if (blank)
    return f.kind === "date" ? <span className="text-tk-ink-3">____ / ____ / ______</span> : null;
  const x = str(v, f.key);
  if (!x) return null;
  if (f.kind === "date") return <span className={NUM}>{fmtDate(x)}</span>;
  return (
    <span className={NUM}>
      {x}
      {f.unit ? ` ${f.unit}` : null}
    </span>
  );
}

/**
 * The card on paper: the client's identity, then every section with all its answers printed as boxes (paper
 * cannot hide a field, so each conditional one carries its rule), then the client's slip below a cut line.
 * Blank, it is the card a counsellor fills by hand during downtime. `hide` masks the sensitive answers on screen.
 */
export function HtsPaper({
  client,
  facility,
  entry,
  hide,
}: {
  client: HtsClient;
  facility: HtsFacility;
  entry: Entry | null;
  hide: boolean;
}) {
  const blank = !entry;
  const v: Values = entry?.values ?? {};
  const result = str(v, "finalResult");
  const id = (label: string, value: string) => (
    <PaperCell label={label}>{blank ? null : value}</PaperCell>
  );
  return (
    <article className="text-tk-ink flex flex-col">
      <header className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-current pb-1">
        <div className="flex flex-col">
          <span className="text-[1.3em] font-semibold">
            HIV counselling and testing (HTS) client card
          </span>
          <span className="text-tk-ink-2 text-[0.85em]">
            Tether sample, not an official Ministry of Health form · not CSO-signed
          </span>
        </div>
        <div className={cx("flex flex-col items-end text-[0.9em]", NUM)}>
          <span>Serial no. {blank ? "________" : str(v, "serialNo")}</span>
          <span>
            Client no./year {blank ? "________" : str(v, "clientNoYear") || "not recorded"}
          </span>
        </div>
      </header>

      <PaperHead aside={srcWord("moh2010")}>Client</PaperHead>
      <div className="grid grid-cols-3">
        {id("Name of health unit", facility.healthUnit)}
        {id("HSD", facility.hsd)}
        {id("District", facility.district)}
        {id("Client's name", client.name)}
        {id("Sex", client.sex)}
        <PaperCell label="Age">
          {blank ? null : str(v, "age") ? `${str(v, "age")} years` : null}
        </PaperCell>
        {id("Village", client.address.village)}
        {id("Parish", client.address.parish)}
        {id("Sub county", client.address.subCounty)}
        {id("LC1", client.address.lc1)}
        <PaperCell label="Date">
          {blank ? (
            <span className="text-tk-ink-3">____ / ____ / ______</span>
          ) : (
            fmtDate(str(v, "date"))
          )}
        </PaperCell>
      </div>

      {SECTIONS.filter((s) => s.id !== "client" && s.id !== "slip").map((s) => (
        <section key={s.id} className="flex flex-col">
          <PaperHead aside={srcWord(s.src)}>{s.title}</PaperHead>
          <div className="grid grid-cols-2">
            {FIELDS.filter((f) => f.section === s.id).map((f) => (
              <div key={f.key} className={cx((f.options?.length ?? 0) > 4 && "col-span-2")}>
                <PaperCell label={f.label} note={f.showWords}>
                  <PaperValue f={f} v={v} blank={blank} hide={hide} />
                </PaperCell>
              </div>
            ))}
          </div>
        </section>
      ))}

      <section className="flex flex-col">
        <p className="text-tk-ink-3 m-0 mt-[1.2em] border-t border-dashed border-current pt-0.5 text-center text-[0.8em]">
          Cut along this line · the client keeps the slip below
        </p>
        <PaperHead aside={srcWord("moh2010")}>Client’s slip</PaperHead>
        <div className="grid grid-cols-3">
          <PaperCell label="Date">
            {blank ? (
              <span className="text-tk-ink-3">____ / ____ / ______</span>
            ) : (
              fmtDate(str(v, "date"))
            )}
          </PaperCell>
          {id("Client's name", client.name)}
          <PaperCell label="Sex · Age">
            {blank
              ? null
              : `${client.sex} · ${str(v, "age") ? `${str(v, "age")} years` : "age not recorded"}`}
          </PaperCell>
          {id("District name", facility.district)}
          {id("Health facility", facility.healthUnit)}
          {id("Serial no.", str(v, "serialNo"))}
        </div>
        <PaperCell label="Test results">
          {!blank && hide && result ? (
            <span className="text-tk-ink-3 italic">Hidden on screen</span>
          ) : (
            <span className="flex flex-wrap gap-x-4">
              {SLIP_RESULT.map((o) => (
                <PaperOpt key={o.value} on={!blank && result === o.value} label={o.label} />
              ))}
            </span>
          )}
        </PaperCell>
        <PaperCell label="Comments">
          {blank ? <span className="block h-[3.6em]" /> : str(v, "comments")}
        </PaperCell>
        <div className="grid grid-cols-2">
          {id("Counsellor's name", str(v, "counsellor"))}
          <PaperCell label="Date">
            {blank ? (
              <span className="text-tk-ink-3">____ / ____ / ______</span>
            ) : (
              fmtDate(str(v, "date"))
            )}
          </PaperCell>
        </div>
      </section>

      <footer className="text-tk-ink-3 mt-[1em] flex flex-col gap-0.5 text-[0.75em]">
        <span>
          Sources. Read:{" "}
          {SOURCES.filter((s) => s.status === "read")
            .map((s) => s.url)
            .join(" · ")}
          . Named, not read:{" "}
          {SOURCES.filter((s) => s.status === "named")
            .map((s) => s.url)
            .join(" · ")}
          .
        </span>
        <span>
          Layout is Tether’s: the paper of the 2019 revision was not found. Sample for a demo, not
          CSO-signed; the people and places are invented.
        </span>
      </footer>
    </article>
  );
}

/* ─── Saved entries ──────────────────────────────────────────────────────────────────────────────────── */

function resultLine(e: Entry, shown: boolean): ReactNode {
  if (!shown) return <Hidden small />;
  const f = fieldOf("finalResult");
  return (
    <span className="text-ui text-tk-ink">
      Final result: <span className="font-semibold">{word(f, e.values) || "not recorded"}</span>
    </span>
  );
}

function History({ entries, reveal }: { entries: readonly Entry[]; reveal: Reveal }) {
  return (
    <Panel
      title="Saved entries"
      count={entries.length}
      icon={<FileTextIcon {...ICON} className="size-4" />}
    >
      {entries.length ? (
        <Lines label="Saved entries">
          {[...entries].reverse().map((e) => {
            const shown = reveal.isShown(e.id);
            const v = e.values;
            return (
              <Line
                key={e.id}
                title={entryWord(e)}
                note={[word(fieldOf("approach"), v), `saved ${e.savedAt} by ${e.savedBy}`]
                  .filter(Boolean)
                  .join(" · ")}
                tags={resultLine(e, shown)}
                action={
                  shown ? (
                    <Button
                      size="s"
                      tone="ghost"
                      icon={<EyeOffIcon {...ICON} className="size-3.5" />}
                      onClick={() => reveal.hide(e, "Fill, saved entries")}
                    >
                      Hide
                    </Button>
                  ) : (
                    <Button
                      size="s"
                      icon={<EyeIcon {...ICON} className="size-3.5" />}
                      onClick={() => reveal.ask(e, "Fill, saved entries")}
                    >
                      Show result
                    </Button>
                  )
                }
              />
            );
          })}
        </Lines>
      ) : (
        <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No entries saved on this card yet.</p>
      )}
      <p className="text-cap text-tk-ink-3 m-0 px-3 py-2">
        Saved entries cannot be changed: a correction is a new entry. {SENSITIVE_KEYS.length} fields
        that show or imply the result stay hidden here.
      </p>
    </Panel>
  );
}

/* ─── The workbench page ─────────────────────────────────────────────────────────────────────────────── */

type View = "fill" | "card" | "print";
const STAFF = "Sample counsellor";

const startDraft = (): Values => ({
  ...emptyValues(),
  age: String(ageOn(SAMPLE_CLIENT.born, DEMO_TODAY)),
});

/**
 * The client's identity across the top of every view (rule K1): FAMILY, Given · sex · date of birth (age) · ID ·
 * address. Not the kit's PatientBar: this card records no allergies or weight, and the bar would mark their absence
 * in amber, a health colour, on a card where it is not a clinical gap.
 */
export function HtsClientBar({ client }: { client: HtsClient }) {
  return (
    <header className="rounded-card border-tk-line bg-tk-surface flex flex-wrap items-center gap-x-3 gap-y-1 border px-3 py-2">
      <span className="flex min-w-0 flex-col">
        <span className="text-body text-tk-ink flex flex-wrap items-center gap-x-2 font-semibold">
          {client.name}
          <Tag state="done">Sample patient</Tag>
        </span>
        <span className={cx("text-cap text-tk-ink-3 flex flex-wrap gap-x-2", NUM)}>
          <span>{client.sex}</span>
          <span>
            born {fmtDate(client.born)} ({ageOn(client.born, DEMO_TODAY)} years)
          </span>
          <span className="inline-flex items-center gap-1">
            ID <Code>{client.id}</Code>
          </span>
          <span>
            {client.address.village}, {client.address.parish}, {client.address.subCounty}
          </span>
        </span>
      </span>
      <span className="text-cap text-tk-ink-3 ml-auto">
        Allergies and weight are not on this card
      </span>
    </header>
  );
}

export function HtsWorkbench({ say }: { say: (text: string) => void }) {
  const [view, setView] = useState<View>("fill");
  const [entries, setEntries] = useState<Entry[]>(() => [...SAMPLE_ENTRIES]);
  const [draft, setDraft] = useState<Values>(startDraft);
  const [tried, setTried] = useState(false);
  const [paper, setPaper] = useState<"blank" | "filled">("blank");
  const [printId, setPrintId] = useState<string>(SAMPLE_ENTRIES.at(-1)!.id);
  const reveal = useReveal(STAFF);

  const tidy = clean(FIELDS, draft);
  const problems: Problem[] = validate(FIELDS, tidy, DEMO_TODAY, htsChecks);
  const save = () => {
    if (problems.length) {
      setTried(true);
      window.scrollTo(0, 0);
      return;
    }
    const n = entries.length + 1;
    setEntries((x) => [
      ...x,
      { id: `e${n}-${Date.now()}`, savedAt: clock(), savedBy: STAFF, values: tidy },
    ]);
    setDraft(startDraft());
    setTried(false);
    say("Entry saved to the card (sample, kept in this page only).");
  };

  const printEntry = entries.find((e) => e.id === printId) ?? entries.at(-1) ?? null;
  const filled = paper === "filled" ? printEntry : null;
  const hide = !!filled && !reveal.isShown(filled.id);
  const head = filled
    ? `${SAMPLE_CLIENT.name} · ${SAMPLE_CLIENT.id} · ${entryWord(filled)} · sample`
    : "HTS client card · blank · sample";

  return (
    <div className="flex flex-col gap-4">
      <HtsClientBar client={SAMPLE_CLIENT} />
      <Views<View>
        label="Card views"
        value={view}
        onChange={setView}
        tabs={[
          { value: "fill", label: "Fill" },
          { value: "card", label: "Card", count: entries.length },
          { value: "print", label: "Print" },
        ]}
        end={<Tag state="doing">Sample, not CSO-signed</Tag>}
      />

      {view === "fill" ? (
        <div className="grid grid-cols-1 items-start gap-4 @5xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex min-w-0 flex-col gap-4">
            <Notice>
              Fields from the {srcWord("acp018")} and the {srcWord("moh2010")}; each section says
              which. Fields appear as the answers call for them, by the source’s own rules. The
              final result is what the tester records: nothing here works it out from the kits.
            </Notice>
            {tried && problems.length ? (
              <Banner
                title={`${problems.length} ${problems.length === 1 ? "thing" : "things"} to fix before saving`}
              >
                <ul className="text-cap text-tk-ink-2 m-0 flex flex-col gap-0.5 pl-4">
                  {problems.map((p) => (
                    <li key={`${p.key}-${p.text}`}>
                      {(fieldOf(p.key)?.label ?? p.key) + ": " + p.text}
                      <span className="text-tk-ink-3">
                        {p.by === "source" ? " (required on the source)" : " (record check)"}
                      </span>
                    </li>
                  ))}
                </ul>
              </Banner>
            ) : null}
            <CardForm
              sections={SECTIONS}
              fields={FIELDS}
              values={draft}
              onChange={setDraft}
              problems={tried ? problems : []}
              srcWord={srcWord}
              lead={{
                client: (
                  <p className="text-ui text-tk-ink m-0">
                    {SAMPLE_CLIENT.name} · {SAMPLE_CLIENT.sex} · {SAMPLE_CLIENT.address.village},{" "}
                    {SAMPLE_CLIENT.address.parish}, {SAMPLE_CLIENT.address.subCounty} ·{" "}
                    {SAMPLE_FACILITY.healthUnit}, {SAMPLE_FACILITY.hsd}, {SAMPLE_FACILITY.district}
                  </p>
                ),
              }}
            />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                tone="ghost"
                onClick={() => {
                  setDraft(startDraft());
                  setTried(false);
                }}
              >
                Clear the form
              </Button>
              <Button tone="primary" onClick={save}>
                Save entry
              </Button>
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <History entries={entries} reveal={reveal} />
            <RevealLog items={reveal.log} />
          </div>
        </div>
      ) : view === "card" ? (
        <div className="grid grid-cols-1 items-start gap-4 @5xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex min-w-0 flex-col gap-3">
            <Notice>
              The client holds the client’s slip from the {srcWord("moh2010")}, one for each visit.
              It shows no more than that slip: no kit readings, no partner or couple answers, no
              linkage. On screen the result stays hidden until it is shown with a reason.
            </Notice>
            <HtsSlips
              client={SAMPLE_CLIENT}
              facility={SAMPLE_FACILITY}
              entries={entries}
              reveal={reveal}
              where="Card"
            />
          </div>
          <RevealLog items={reveal.log} />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <Segments<"blank" | "filled">
              label="Which card"
              value={paper}
              onChange={setPaper}
              options={[
                { value: "blank", label: "Blank card" },
                { value: "filled", label: "Filled from an entry" },
              ]}
            />
            {paper === "filled" ? (
              <label className="text-cap text-tk-ink-2 flex min-w-56 flex-col gap-1 font-medium">
                Entry
                <Select value={printEntry?.id ?? ""} onChange={(e) => setPrintId(e.target.value)}>
                  {[...entries].reverse().map((e) => (
                    <option key={e.id} value={e.id}>
                      {entryWord(e)}
                    </option>
                  ))}
                </Select>
              </label>
            ) : null}
            <span className="ml-auto flex flex-wrap items-center gap-2">
              {hide && filled ? (
                <Button
                  icon={<EyeIcon {...ICON} className="size-4" />}
                  onClick={() => reveal.ask(filled, "Print")}
                >
                  Show result
                </Button>
              ) : null}
              <Button
                tone="primary"
                icon={<PrinterIcon {...ICON} className="size-4" />}
                disabledReason={
                  paper === "filled" && !filled
                    ? "Save an entry first"
                    : hide
                      ? "Show the result first: the printed card carries it"
                      : undefined
                }
                onClick={() => window.print()}
              >
                Print the card
              </Button>
            </span>
          </div>
          <Notice>
            A4, at its true size. Tether’s layout of the card’s fields; the 2019 paper was not
            found. Paper cannot hide a field, so each conditional one prints its rule beside its
            label.
          </Notice>
          <PrintPreview paper="A4" head={head}>
            <HtsPaper
              client={SAMPLE_CLIENT}
              facility={SAMPLE_FACILITY}
              entry={filled}
              hide={hide}
            />
          </PrintPreview>
          {hide ? null : (
            <PrintCopy paper="A4" head={head}>
              <HtsPaper
                client={SAMPLE_CLIENT}
                facility={SAMPLE_FACILITY}
                entry={filled}
                hide={false}
              />
            </PrintCopy>
          )}
          <RevealLog items={reveal.log} />
        </div>
      )}
      {reveal.dialog}
    </div>
  );
}

/* ─── Live states for the library ───────────────────────────────────────────────────────────────────── */

/** The client's slips over a fixed set of entries, with their own reveal and log: for the library's live states. */
export function HtsSlipsDemo({ entries }: { entries: readonly Entry[] }) {
  const reveal = useReveal("Library viewer (sample)");
  return (
    <div className="flex flex-col gap-3">
      <HtsSlips
        client={SAMPLE_CLIENT}
        facility={SAMPLE_FACILITY}
        entries={entries}
        reveal={reveal}
        where="Library"
      />
      {reveal.log.length ? <RevealLog items={reveal.log} /> : null}
      {reveal.dialog}
    </div>
  );
}

/** The paper card in its print preview, blank or filled with the result masked. */
export function HtsPaperDemo({ entry }: { entry: Entry | null }) {
  return (
    <PrintPreview
      paper="A4"
      head={
        entry
          ? `${SAMPLE_CLIENT.name} · ${entryWord(entry)} · sample`
          : "HTS client card · blank · sample"
      }
    >
      <HtsPaper client={SAMPLE_CLIENT} facility={SAMPLE_FACILITY} entry={entry} hide />
    </PrintPreview>
  );
}

/** The fill form with a sample entry's answers and its problems shown, read from the library. */
export function HtsFormDemo({ values }: { values: Values }) {
  const [v, setV] = useState<Values>(values);
  const problems = validate(FIELDS, clean(FIELDS, v), DEMO_TODAY, htsChecks);
  return (
    <CardForm
      sections={SECTIONS}
      fields={FIELDS}
      values={v}
      onChange={setV}
      problems={problems}
      srcWord={srcWord}
    />
  );
}
