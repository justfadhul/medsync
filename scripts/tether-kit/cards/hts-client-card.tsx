/**
 * The HIV Counselling and Testing (HTS) client card, three ways: the fill form staff enter a visit on, the client's
 * slips the client holds (no more than the paper slip carries), and the printed card on A4, blank or filled. The
 * layout is Tether's own (owner, 14 Dec 2026), not the Ministry's paper layout; every field and answer is the
 * sources'. The result, and every field that shows or implies it, is hidden on screen until someone opens it with a
 * reason; each opening and each re-hide is logged. The result is drawn in ink: it is not an emergency, and no colour
 * is given to it. Data and rules: `hts-client-data.ts`. Not yet CSO-signed.
 */
import type { Entry, Problem, Values } from "./card-model";
import type { Reveal } from "./card-ui";
import type { HtsClient, HtsFacility } from "./hts-client-data";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  CalendarCheckIcon,
  EyeIcon,
  FileTextIcon,
  HistoryIcon,
  IdCardIcon,
  LockIcon,
  PrinterIcon,
  ReceiptTextIcon,
  UserRoundIcon,
} from "lucide-react";

import { Banner, Button, cx, EmptyState, ICON, Notice, NUM, Select } from "@/components/tether-kit";
import { PrintPreview } from "../lab-print";
import { PrintCopy } from "../lab-request-print";
import { CardForm, FillAside, SectionProgress } from "./card-form";
import { clean, fmtDate, str, validate, word } from "./card-model";
import {
  Attr,
  BTN_SEC_S,
  clock,
  Corner,
  CutSlip,
  EntryDialog,
  Hidden,
  HideAgain,
  IdentityHeader,
  LandscapeCard,
  NotRecorded,
  PAPER_STYLE,
  Revealed,
  RevealLog,
  SavedTimeline,
  SegControl as Segments,
  SheetHead,
  SheetSection,
  SheetValue,
  SignOff,
  useReveal,
  CardTabs as Views,
  WriteLine,
} from "./card-ui";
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

/** A source's short name, for asides and the sheet's footnote. */
export const SRC_WORD: Record<string, string> = {
  moh2010: "2010 MoH card (Annex VI)",
  acp018: "HMIS ACP 018 (UgandaEMR)",
};
const srcWord = (id: string) => SRC_WORD[id] ?? id;

/* ─── Reveal ───────────────────────────────────────────────────────────────────────────────────────── */

/** Why someone opens a result. The real list is the CSO's to sign. */
export const REVEAL_REASONS = [
  { value: "giving", label: "Giving the result to the client" },
  { value: "linking", label: "Linking the client to care or prevention" },
  { value: "checking", label: "Checking the entry against the register" },
  { value: "printing", label: "Printing the filled card" },
] as const;

const entryWord = (e: Entry) =>
  `${fmtDate(str(e.values, "date"))} · serial ${str(e.values, "serialNo") || "not recorded"}`;

/** The HTS reveal: per visit, keyed by the entry. */
export function useHtsReveal(by: string) {
  return useReveal({
    by,
    title: "Show the HIV result",
    verb: "Show the result",
    subject: SAMPLE_CLIENT.name,
    reasons: REVEAL_REASONS,
  });
}

const LOG_EMPTY =
  "No result has been opened. Each time one is shown or hidden again, it is written here.";

const fieldOf = (key: string) => FIELDS.find((f) => f.key === key)!;
const resultWord = (e: Entry) => word(fieldOf("finalResult"), e.values);

/* ─── The client's slip: what the client holds ───────────────────────────────────────────────────────── */

/**
 * One visit's client's slip, landscape and card-shaped (owner, 14 Dec 2026). It carries the 2010 slip's fields and
 * nothing more: date, name, sex, age, district, health facility, serial no., the test result, comments, the
 * counsellor's name and the date. Who on the left, where and when in the middle, the result on the right; `result`
 * is its slot (the screen's hidden state and its button, or the word on paper). With no entry it is the blank slip.
 */
export function HtsSlipFace({
  client,
  facility,
  entry,
  result,
  hatched,
  paper,
}: {
  client: HtsClient;
  facility: HtsFacility;
  entry: Entry | null;
  result: ReactNode;
  /** The result is hidden: its bar is hatched. */
  hatched?: boolean;
  paper?: boolean;
}) {
  const v: Values = entry?.values ?? {};
  const w = (x: ReactNode) => (entry ? x : <WriteLine />);
  return (
    <LandscapeCard
      paper={paper}
      label={entry ? `Client’s slip, ${entryWord(entry)}` : "Client’s slip, blank"}
      kicker={`${facility.healthUnit} · HIV testing services`}
      title="Client’s slip"
      emblem={<ReceiptTextIcon {...ICON} className="size-[1.1em]" />}
      corner={
        <>
          <Corner label="Date">{entry ? fmtDate(str(v, "date")) : "__ / __ / __"}</Corner>
          <Corner label="Serial no." stamp>
            {entry ? str(v, "serialNo") || "Not recorded" : "_____"}
          </Corner>
        </>
      }
      cells={[
        { label: "Client’s name", value: w(client.name), span: 2, strong: true },
        {
          label: "Sex · age",
          value: w(
            <>
              {client.sex === "Female" ? "F" : client.sex === "Male" ? "M" : client.sex} ·{" "}
              {str(v, "age") ? `${str(v, "age")} yrs` : <NotRecorded words="age not recorded" />}
            </>,
          ),
        },
        {
          label: "Client no./year",
          value: w(str(v, "clientNoYear") || <NotRecorded words="None" />),
          mono: true,
        },
        { label: "District", value: w(facility.district) },
        { label: "Health facility", value: w(facility.healthUnit), span: 3 },
        {
          label: "Comments",
          value: !entry ? (
            <WriteLine />
          ) : !str(v, "comments") ? (
            <NotRecorded words="No comments" />
          ) : hatched ? (
            <span className="text-tk-ink-2 inline-flex items-center gap-[0.35em]">
              <LockIcon {...ICON} className="text-tk-ink-3 size-[0.95em] shrink-0" />
              Hidden with the result
            </span>
          ) : (
            str(v, "comments")
          ),
          span: 4,
        },
      ]}
      band={{ label: "Test results", children: result, hatched }}
      foot={[
        {
          label: "Counsellor",
          value: entry ? str(v, "counsellor") || <NotRecorded /> : undefined,
        },
        { label: "Signature" },
      ]}
    />
  );
}

/** The result as the slip gives it, once shown: the word in ink, never coloured. INC has no box on the 2010 slip. */
function SlipResult({ entry }: { entry: Entry }) {
  const r = str(entry.values, "finalResult");
  if (!r) return <span className="text-tk-ink-2">No result recorded on this visit.</span>;
  return (
    <span className="flex flex-wrap items-baseline gap-x-[0.5em]">
      <span className="font-semibold">{resultWord(entry)}</span>
      {r !== "positive" && r !== "negative" ? (
        <span className="text-tk-ink-2 text-[0.85em]">
          The 2010 slip has boxes for Positive and Negative only.
        </span>
      ) : null}
    </span>
  );
}

/** One slip on screen, with its result hidden until shown. */
export function HtsSlip({
  client,
  facility,
  entry,
  reveal,
  where,
}: {
  client: HtsClient;
  facility: HtsFacility;
  entry: Entry;
  reveal: Reveal;
  where: string;
}) {
  const shown = reveal.isShown(entry.id);
  return (
    <HtsSlipFace
      client={client}
      facility={facility}
      entry={entry}
      hatched={!shown}
      result={
        shown ? (
          <>
            <Revealed>
              <SlipResult entry={entry} />
            </Revealed>
            <span className="ml-auto">
              <HideAgain
                words="Hide"
                onHide={() => reveal.hide(entry.id, entryWord(entry), where)}
              />
            </span>
          </>
        ) : (
          <>
            <span className="text-tk-ink-2 inline-flex items-center gap-[0.3em] font-semibold">
              <LockIcon {...ICON} className="size-[1em] shrink-0" />
              Hidden
            </span>
            <button
              type="button"
              className={cx(BTN_SEC_S, "ml-auto")}
              onClick={() => reveal.ask(entry.id, entryWord(entry), where)}
            >
              <EyeIcon {...ICON} className="size-3.5 shrink-0" />
              Show
            </button>
          </>
        )
      }
    />
  );
}

/** All of a client's slips as a timeline, newest first; or the empty card said in words. */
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
  const list = [...entries].reverse();
  return (
    <ol aria-label="Client's slips, newest first" className="m-0 flex list-none flex-col gap-3 p-0">
      {list.map((e, i) => (
        <li
          key={e.id}
          className={cx(
            "relative grid grid-cols-1 gap-1.5 @2xl:grid-cols-[8.25rem_minmax(0,440px)] @2xl:gap-4",
            i < list.length - 1 &&
              "@2xl:before:bg-tk-line-strong @2xl:before:absolute @2xl:before:top-[26px] @2xl:before:-bottom-3.5 @2xl:before:left-[7px] @2xl:before:w-[1.5px] @2xl:before:content-['']",
          )}
        >
          <span className="text-cap text-tk-ink-3 relative flex flex-wrap items-center gap-x-2 font-medium @2xl:flex-col @2xl:items-start @2xl:gap-0.5 @2xl:pt-2 @2xl:pl-5">
            <span
              aria-hidden
              className={cx(
                "absolute top-[13px] left-[3px] hidden size-[9px] rounded-full @2xl:block",
                i === 0
                  ? "bg-tk-ink shadow-[0_0_0_1.5px_var(--tk-ink),0_0_0_4px_var(--tk-line)]"
                  : "bg-tk-hover shadow-[0_0_0_1.5px_var(--tk-ink-4)]",
              )}
            />
            <span className={cx("text-ui text-tk-ink font-semibold", NUM)}>
              {fmtDate(str(e.values, "date"))}
            </span>
            <span>
              Serial {str(e.values, "serialNo") || "not recorded"}
              {str(e.values, "approach") ? ` · ${word(fieldOf("approach"), e.values)}` : ""}
            </span>
          </span>
          <HtsSlip client={client} facility={facility} entry={e} reveal={reveal} where={where} />
        </li>
      ))}
    </ol>
  );
}

/* ─── The printed card ───────────────────────────────────────────────────────────────────────────────── */

/**
 * The card on A4: who and where at the head, every section as a group of attributes (a conditional field carries its
 * rule, since paper cannot hide it), then the client's slip, card-sized, below a cut line. Blank, it is the card a
 * counsellor fills by hand in downtime: answers to tick and lines to write on. `hide` masks the sensitive answers.
 */
export function HtsPaper({
  client,
  facility,
  entry,
  hide,
  slip = true,
}: {
  client: HtsClient;
  facility: HtsFacility;
  entry: Entry | null;
  hide: boolean;
  /** Draw the client's slip below the cut line. The preview shows it on its own sheet, so it is never cut. */
  slip?: boolean;
}) {
  const blank = !entry;
  const v: Values = entry?.values ?? {};
  const b = (x: ReactNode) => (blank ? <WriteLine /> : x);
  return (
    <article style={PAPER_STYLE} className="text-tk-ink @container flex flex-col">
      <SheetHead
        kicker="Ministry of Health Uganda · HMIS ACP 018 · HIV testing services"
        title="HTS client card"
        number={blank ? "Serial no. ______" : `Serial no. ${str(v, "serialNo") || "Not recorded"}`}
        ids={[
          { label: "Client’s name", value: b(client.name), strong: true },
          { label: "Client no./year", value: b(str(v, "clientNoYear") || <NotRecorded />) },
          { label: "Date", value: b(fmtDate(str(v, "date"))) },
          {
            label: "Sex · age",
            value: b(
              `${client.sex} · ${str(v, "age") ? `${str(v, "age")} years` : "age not recorded"}`,
            ),
          },
          { label: "Health unit", value: facility.healthUnit },
          { label: "HSD · district", value: `${facility.hsd} · ${facility.district}` },
          {
            label: "Address",
            value: b(
              `${client.address.village}, ${client.address.parish}, ${client.address.subCounty} · LC1 ${client.address.lc1}`,
            ),
            strong: false,
          },
        ]}
      />

      {SECTIONS.filter((s) => s.id !== "client" && s.id !== "slip").map((s) => (
        <SheetSection key={s.id} title={s.title} source={srcWord(s.src)}>
          {FIELDS.filter((f) => f.section === s.id && (blank || !f.show || f.show(v))).map((f) => (
            <Attr
              key={f.key}
              label={f.label}
              note={blank ? f.showWords : undefined}
              wide={(f.options?.length ?? 0) > 4 || f.kind === "long"}
            >
              <SheetValue f={f} v={v} blank={blank} hide={hide} />
            </Attr>
          ))}
        </SheetSection>
      ))}

      <SignOff
        items={[
          { label: "Counsellor’s name", value: blank ? "" : str(v, "counsellor") },
          { label: "Signature" },
          { label: "Date", value: blank ? "" : fmtDate(str(v, "date")) },
        ]}
      />

      {slip ? <HtsPaperSlip client={client} facility={facility} entry={entry} hide={hide} /> : null}

      <footer className="text-tk-ink-3 mt-[1.2em] flex flex-col gap-0.5 text-[0.7em]">
        <span>
          Layout is Tether’s own, not the Ministry’s paper layout; fields and answers from:{" "}
          {SOURCES.filter((s) => s.status === "read")
            .map((s) => s.title.split(",")[0] + (s.id === "acp018" ? " (HMIS ACP 018)" : ""))
            .join(" · ")}
          .
        </span>
      </footer>
    </article>
  );
}

/** The client's slip below the cut line, landscape at card size (150 mm wide). */
export function HtsPaperSlip({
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
  const v: Values = entry?.values ?? {};
  return (
    <div style={PAPER_STYLE} className="text-tk-ink">
      <CutSlip
        title="Client’s slip"
        note="Cut along the dashed line. 90 × 56 mm, the size of a bank card, so it fits a wallet. Give it to the client after the result."
        faces={[
          <HtsSlipFace
            key="slip"
            paper
            hatched={hide && !!entry}
            client={client}
            facility={facility}
            entry={entry}
            result={
              !entry ? (
                <SheetValue
                  f={{
                    ...fieldOf("finalResult"),
                    options: [
                      { value: "positive", label: "Positive" },
                      { value: "negative", label: "Negative" },
                    ],
                  }}
                  v={{}}
                  blank
                />
              ) : hide && str(v, "finalResult") ? (
                <span className="text-tk-ink-3">Hidden on screen</span>
              ) : (
                <SlipResult entry={entry} />
              )
            }
          />,
        ]}
      />
    </div>
  );
}

/* ─── Saved entries ──────────────────────────────────────────────────────────────────────────────────── */

function History({ entries, reveal }: { entries: readonly Entry[]; reveal: Reveal }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const e = entries.find((x) => x.id === openId) ?? null;
  return (
    <>
      <SavedTimeline
        items={[...entries].reverse().map((x) => {
          const shown = reveal.isShown(x.id);
          return {
            id: x.id,
            title: fmtDate(str(x.values, "date")),
            tag: `serial ${str(x.values, "serialNo") || "–"}`,
            meta: `${word(fieldOf("approach"), x.values) || "Approach not recorded"} · ${x.savedBy}, ${x.savedAt}`,
            extra: shown ? (
              <span className="text-cap text-tk-ink flex flex-wrap items-center gap-2">
                <span>
                  Final result{" "}
                  <span className="font-semibold">{resultWord(x) || "not recorded"}</span>
                </span>
                <HideAgain words="Hide" onHide={() => reveal.hide(x.id, entryWord(x), "Fill")} />
              </span>
            ) : (
              <Hidden
                small
                words="Result hidden"
                onShow={() => reveal.ask(x.id, entryWord(x), "Saved visits")}
              />
            ),
            onOpen: () => setOpenId(x.id),
          };
        })}
        empty="No visits saved on this card yet."
        foot={`A saved visit is never changed: a correction is a new visit. ${SENSITIVE_KEYS.length} fields that show or imply the result stay hidden.`}
      />
      <EntryDialog
        open={!!e}
        title={e ? `Visit of ${fmtDate(str(e.values, "date"))}` : "Visit"}
        description={
          e ? `${SAMPLE_CLIENT.name} · ${entryWord(e)} · saved ${e.savedAt} by ${e.savedBy}` : ""
        }
        sections={SECTIONS}
        fields={FIELDS}
        values={e?.values ?? {}}
        hide={!!e && !reveal.isShown(e.id)}
        onShow={e ? () => reveal.ask(e.id, entryWord(e), "Saved visit") : undefined}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}

/* ─── The workbench page ─────────────────────────────────────────────────────────────────────────────── */

type View = "fill" | "card" | "print";
const STAFF = "Nakato Brenda";

const startDraft = (): Values => ({
  ...emptyValues(),
  age: String(ageOn(SAMPLE_CLIENT.born, DEMO_TODAY)),
});

/** The client at the head of every view (rule K1), with what a counsellor asks first. */
export function HtsClientBar({
  client,
  facility,
  entries,
  reveal,
}: {
  client: HtsClient;
  facility: HtsFacility;
  entries: readonly Entry[];
  reveal: Reveal;
}) {
  const last = entries.at(-1);
  return (
    <IdentityHeader
      name={client.name}
      facts={[
        client.sex,
        `${ageOn(client.born, DEMO_TODAY)} years · born ${fmtDate(client.born)}`,
        <span key="id" className="font-tk-mono">
          {client.id}
        </span>,
        `${client.address.village}, ${client.address.parish}, ${client.address.subCounty}`,
      ]}
      place={{
        title: facility.healthUnit,
        note: `HIV testing services · ${facility.hsd}, ${facility.district}`,
      }}
      badge={{ icon: <IdCardIcon {...ICON} className="size-3" />, label: "Client card" }}
      trail={{
        label: "Visits on this card, oldest first",
        points: entries.map((e) => ({
          date: str(e.values, "date"),
          kind: "visit",
          label: "Visit",
        })),
      }}
      tiles={[
        {
          label: "Visits on this card",
          value: entries.length,
          icon: <HistoryIcon {...ICON} className="size-3.5" />,
        },
        {
          icon: <CalendarCheckIcon {...ICON} className="size-3.5" />,
          label: "Last tested",
          value: last ? fmtDate(str(last.values, "date")) : "Not tested here",
          note: last ? `Serial ${str(last.values, "serialNo") || "not recorded"}` : undefined,
        },
        {
          icon: <LockIcon {...ICON} className="size-3.5" />,
          label: "Last result",
          value: !last ? (
            "None"
          ) : reveal.isShown(last.id) ? (
            <Revealed>{resultWord(last) || "Not recorded"}</Revealed>
          ) : (
            <Hidden words="Hidden" onShow={() => reveal.ask(last.id, entryWord(last), "Header")} />
          ),
        },
        {
          icon: <UserRoundIcon {...ICON} className="size-3.5" />,
          label: "Counsellor",
          value: last ? str(last.values, "counsellor") || "Not recorded" : "None yet",
          note: last ? `Saved ${last.savedAt}` : undefined,
        },
      ]}
    />
  );
}

export function HtsWorkbench({ say }: { say: (text: string) => void }) {
  const [view, setView] = useState<View>("fill");
  const [entries, setEntries] = useState<Entry[]>(() => [...SAMPLE_ENTRIES]);
  const [draft, setDraft] = useState<Values>(startDraft);
  const [tried, setTried] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [paper, setPaper] = useState<"blank" | "filled">("blank");
  const [printId, setPrintId] = useState<string>(SAMPLE_ENTRIES.at(-1)!.id);
  const reveal = useHtsReveal(STAFF);

  const tidy = clean(FIELDS, draft);
  const problems: Problem[] = validate(FIELDS, tidy, DEMO_TODAY, htsChecks);
  const fresh = () => {
    setDraft(startDraft());
    setTried(false);
    setFormKey((k) => k + 1);
  };
  const save = () => {
    if (problems.length) {
      setTried(true);
      return;
    }
    const n = entries.length + 1;
    setEntries((x) => [
      ...x,
      { id: `e${n}-${Date.now()}`, savedAt: clock(), savedBy: STAFF, values: tidy },
    ]);
    fresh();
    say("Visit saved to the card.");
  };

  const printEntry = entries.find((e) => e.id === printId) ?? entries.at(-1) ?? null;
  const filled = paper === "filled" ? printEntry : null;
  const hide = !!filled && !reveal.isShown(filled.id);
  const head = filled
    ? `${SAMPLE_CLIENT.name} · ${SAMPLE_CLIENT.id} · ${entryWord(filled)}`
    : "HTS client card · blank";

  return (
    <div className="flex flex-col gap-5">
      <HtsClientBar
        client={SAMPLE_CLIENT}
        facility={SAMPLE_FACILITY}
        entries={entries}
        reveal={reveal}
      />
      <Views<View>
        label="Card views"
        value={view}
        onChange={setView}
        tabs={[
          { value: "fill", label: "New visit" },
          { value: "card", label: "Client’s slips", count: entries.length },
          { value: "print", label: "Print" },
        ]}
        end={
          view === "fill" ? (
            <>
              <CalendarCheckIcon {...ICON} className="size-3.5" />
              Visit of {fmtDate(DEMO_TODAY)} · not saved yet
            </>
          ) : null
        }
      />

      {view === "fill" ? (
        <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex min-w-0 flex-col gap-4">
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
              key={formKey}
              today={DEMO_TODAY}
              sections={SECTIONS}
              fields={FIELDS}
              values={draft}
              onChange={setDraft}
              problems={problems}
              showAll={tried}
              srcWord={srcWord}
              intro={
                <>
                  Fields from the {srcWord("acp018")} and the {srcWord("moh2010")}. Fields appear as
                  the answers call for them, by the source’s own rules. The final result is what the
                  tester records: nothing here works it out from the kits.
                </>
              }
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
              <Button tone="ghost" onClick={fresh}>
                Clear the form
              </Button>
            </div>
          </div>
          <FillAside
            progress={
              <SectionProgress
                sections={SECTIONS}
                fields={FIELDS}
                values={tidy}
                problems={problems}
                save={{ label: "Save visit", onSave: save }}
              />
            }
          >
            <History entries={entries} reveal={reveal} />
            <RevealLog items={reveal.log} empty={LOG_EMPTY} />
          </FillAside>
        </div>
      ) : view === "card" ? (
        <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="@container flex min-w-0 flex-col gap-4">
            <Notice>
              The client keeps one slip for each visit. It shows no more than the{" "}
              {srcWord("moh2010")}’s slip: no kit readings, no partner or couple answers, no
              linkage. The result stays hidden until it is shown with a reason.
            </Notice>
            <HtsSlips
              client={SAMPLE_CLIENT}
              facility={SAMPLE_FACILITY}
              entries={entries}
              reveal={reveal}
              where="Client’s slips"
            />
          </div>
          <RevealLog items={reveal.log} empty={LOG_EMPTY} />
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
                { value: "filled", label: "Filled from a visit" },
              ]}
            />
            {paper === "filled" ? (
              <label className="text-cap text-tk-ink-2 flex min-w-56 flex-col gap-1 font-medium">
                Visit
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
                <Button onClick={() => reveal.ask(filled.id, entryWord(filled), "Print")}>
                  Show result
                </Button>
              ) : null}
              <Button
                tone="primary"
                icon={<PrinterIcon {...ICON} className="size-4" />}
                disabledReason={
                  paper === "filled" && !filled
                    ? "Save a visit first"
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
            A4. Tether’s layout of the card’s fields, with the client’s slip at card size below the
            cut line. Paper cannot hide a field, so each conditional one prints its rule beside its
            label.
          </Notice>
          <PrintPreview paper="A4" head={head}>
            <HtsPaper
              client={SAMPLE_CLIENT}
              facility={SAMPLE_FACILITY}
              entry={filled}
              hide={hide}
              slip={false}
            />
          </PrintPreview>
          <SlipPreview entry={filled} hide={hide} />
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
          <RevealLog items={reveal.log} empty={LOG_EMPTY} />
        </div>
      )}
      {reveal.dialog}
    </div>
  );
}

/* ─── Live states for the library ───────────────────────────────────────────────────────────────────── */

/** The client's slips over a fixed set of entries, with their own reveal and log. */
export function HtsSlipsDemo({ entries }: { entries: readonly Entry[] }) {
  const reveal = useHtsReveal("Library viewer");
  return (
    <div className="@container flex flex-col gap-3">
      <HtsSlips
        client={SAMPLE_CLIENT}
        facility={SAMPLE_FACILITY}
        entries={entries}
        reveal={reveal}
        where="Library"
      />
      {reveal.log.length ? <RevealLog items={reveal.log} empty={LOG_EMPTY} /> : null}
      {reveal.dialog}
    </div>
  );
}

/** The printed card in its preview, blank or filled with the result masked. */
export function HtsPaperDemo({ entry }: { entry: Entry | null }) {
  return (
    <div className="flex flex-col gap-4">
      <PrintPreview
        paper="A4"
        head={entry ? `${SAMPLE_CLIENT.name} · ${entryWord(entry)}` : "HTS client card · blank"}
      >
        <HtsPaper
          client={SAMPLE_CLIENT}
          facility={SAMPLE_FACILITY}
          entry={entry}
          hide
          slip={false}
        />
      </PrintPreview>
      <SlipPreview entry={entry} hide />
    </div>
  );
}

/**
 * The client's slip in the preview, on its own A5 sheet so the preview never cuts it in two. On paper it prints
 * below the card's cut line, kept whole on one sheet.
 */
function SlipPreview({ entry, hide }: { entry: Entry | null; hide: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-cap text-tk-ink-2 font-medium">
        The client’s slip, cut from the foot of the card
      </span>
      <PrintPreview
        paper="A5"
        head={entry ? `Client’s slip · ${entryWord(entry)}` : "Client’s slip · blank"}
      >
        <HtsPaperSlip client={SAMPLE_CLIENT} facility={SAMPLE_FACILITY} entry={entry} hide={hide} />
      </PrintPreview>
    </div>
  );
}

/** The fill form with an entry's answers and every problem shown. */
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
      showAll
      srcWord={srcWord}
    />
  );
}
