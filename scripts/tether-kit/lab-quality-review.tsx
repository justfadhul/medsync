/**
 * Management: the management review's inputs (ISO 15189:2022 8.9.2 a to j) as a checklist, each evaluated with a
 * note and the actions it raised, with owners and due dates; and the SLIPTA star tracker over the 12 sections of
 * the WHO AFRO checklist v2:2015, with their points and the published star bands.
 */
import type { MrKey } from "./lab-quality-qm";
import type { ReactNode } from "react";

import { Button, Checkbox, cx, NUM, Tag } from "@/components/tether-kit";
import { CARD } from "./desk-parts";
import { COMP_WORD, LEAD_ONLY, log, useLab } from "./lab-data";
import { sampleBand } from "./lab-quality-parts";
import {
  daysTo,
  kitState,
  MR_INPUTS,
  MR_KEYS,
  SLIPTA_SECTIONS,
  SLIPTA_SOURCE,
  SLIPTA_STARS,
  SLIPTA_TOTAL,
  sliptaStars,
} from "./lab-quality-qm";

/** What the desk already knows for an input, to bring to the meeting. */
function useFromDesk(): Partial<Record<MrKey, string>> {
  const { s } = useLab();
  const r = s.qm.review;
  const open = s.ncs.filter((n) => n.status !== "closed");
  const scored = s.eqa.flatMap((e) => (e.samples ?? []).filter((x) => sampleBand(x)));
  const ok = scored.filter((x) => sampleBand(x) === "acceptable").length;
  const failedKits = s.qm.kitLots.filter((k) => !k.retired && kitState(s, k.id) === "failed");
  const overdueDocs = s.qm.sops.filter((d) => (daysTo(d.review) ?? 0) < 0).length;
  const all = Object.keys(COMP_WORD).length;
  const rej = s.runs.filter((x) => x.status === "failed").length;
  return {
    a: `${r.previous.open} of ${r.previous.total} actions still open from the ${r.previous.period} review`,
    c: `${open.length} nonconformities open · ${s.audits.length} sections on the internal audit plan`,
    d: `${s.ncs.filter((n) => n.source === "complaint").length} complaints recorded as nonconformities`,
    e: `${rej} QC run${rej === 1 ? "" : "s"} rejected in 20 days · ${failedKits.length} kit lot${failedKits.length === 1 ? "" : "s"} failing controls today`,
    g: `${s.partners.length} referral partners · ${s.partners.filter((p) => !p.signed).length} without a signed agreement`,
    h: scored.length
      ? `${ok} of ${scored.length} scored EQA samples acceptable`
      : "No EQA sample scored yet",
    i: `${s.devices.length} bedside devices · ${s.operators.filter((o) => o.status === "lapsed").length} operator lapsed`,
    j: `${s.competency.filter((c) => c.done.length < all).length} of ${s.competency.length} staff not fully assessed`,
    b: `${overdueDocs} controlled document${overdueDocs === 1 ? "" : "s"} past review`,
  };
}

function ReviewCard() {
  const { s, mut, me, say, setAsk } = useLab();
  const r = s.qm.review;
  const desk = useFromDesk();
  const done = MR_KEYS.filter((k) => r.evaluated[k]).length;
  return (
    <section aria-label="Management review" className={cx(CARD, "flex min-w-0 flex-col")}>
      <div className="border-tk-line flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b px-4 py-2.5">
        <h3 className="text-ui text-tk-ink m-0 font-semibold">Management review, {r.period}</h3>
        <span className="text-cap text-tk-ink-3">
          Meets {r.meets} · chair {r.chair} ·{" "}
          <span className={NUM}>
            {done} of {MR_KEYS.length}
          </span>{" "}
          inputs evaluated
        </span>
      </div>
      <ol className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
        {MR_KEYS.map((k) => {
          const ev = r.evaluated[k];
          const acts = r.actions.filter((a) => a.input === k);
          return (
            <li key={k} className="flex flex-col gap-1.5 px-4 py-3">
              <span className="flex flex-wrap items-start gap-x-3 gap-y-1.5">
                <span className={cx("text-ui text-tk-ink w-5 shrink-0 font-semibold", NUM)}>
                  {k})
                </span>
                <span className="flex min-w-0 flex-[1_1_16rem] flex-col gap-0.5">
                  <span className="text-ui text-tk-ink">{MR_INPUTS[k]}</span>
                  {desk[k] ? (
                    <span className="text-cap text-tk-ink-3">From the desk: {desk[k]}</span>
                  ) : null}
                  {ev ? (
                    <span className="text-cap text-tk-ink-2">
                      {ev.note} · {ev.by}, {ev.at}
                    </span>
                  ) : null}
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  {ev ? <Tag state="done">Evaluated</Tag> : <Tag state="todo">To evaluate</Tag>}
                  <Button size="s" onClick={() => setAsk({ kind: "mrinput", key: k })}>
                    {ev ? "Add an action" : "Evaluate"}
                  </Button>
                </span>
              </span>
              {acts.length ? (
                <span className="flex flex-col gap-1 pl-8">
                  {acts.map((a) => (
                    <Checkbox
                      key={a.id}
                      label={a.what}
                      note={`${a.owner} · by ${a.due}`}
                      checked={a.done}
                      onChange={() => {
                        mut((d) => {
                          const x = d.qm.review.actions.find((y) => y.id === a.id)!;
                          x.done = !x.done;
                          log(
                            d,
                            me,
                            "Quality",
                            x.done ? "Finished a review action" : "Reopened a review action",
                            a.what,
                          );
                        });
                        say(a.done ? "Action reopened." : "Action done.");
                      }}
                    />
                  ))}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
      <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-4 py-2">
        Inputs from ISO 15189:2022 8.9.2. Notes, owners and dates invented for the demo.
      </p>
    </section>
  );
}

function Stars({ n }: { n: number }) {
  return (
    <span className="text-tk-ink inline-flex items-center gap-1">
      <span aria-hidden className="tracking-wider">
        {"★".repeat(n)}
        <span className="text-tk-ink-4">{"☆".repeat(5 - n)}</span>
      </span>
      <span>
        {n} star{n === 1 ? "" : "s"}
      </span>
    </span>
  );
}

function SliptaCard() {
  const { s, lead, setAsk } = useLab();
  const a = s.qm.slipta;
  const st = sliptaStars(a);
  const pct = Math.round((st.total / SLIPTA_TOTAL) * 100);
  let head: ReactNode;
  if (st.stars !== null)
    head = (
      <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-title text-tk-ink font-semibold">
          <Stars n={st.stars} />
        </span>
        <span className={cx("text-ui text-tk-ink-2", NUM)}>
          {st.total} of {SLIPTA_TOTAL} points · {pct} %
        </span>
        {st.next ? (
          <span className="text-cap text-tk-ink-3">
            {st.next.from - st.total} points to {st.next.stars} stars
          </span>
        ) : null}
      </span>
    );
  else
    head = (
      <span className="text-ui text-tk-ink-2">
        {st.scored} of {SLIPTA_SECTIONS.length} sections scored · stars once all are
      </span>
    );
  return (
    <section aria-label="SLIPTA star level" className={cx(CARD, "flex min-w-0 flex-col")}>
      <div className="border-tk-line flex flex-col gap-1.5 border-b px-4 py-2.5">
        <span className="flex flex-wrap items-center gap-2">
          <h3 className="text-ui text-tk-ink m-0 font-semibold">SLIPTA star level</h3>
          <span className="text-cap text-tk-ink-3">
            {a.kind === "internal" ? "Self-audit" : "Official audit"} · {a.at} · {a.by}
          </span>
          <span className="ml-auto">
            <Button
              size="s"
              disabledReason={lead ? undefined : LEAD_ONLY}
              onClick={() => setAsk({ kind: "slipta" })}
            >
              Record a section score
            </Button>
          </span>
        </span>
        {head}
        <span
          aria-hidden
          className="bg-tk-sunk rounded-ctl relative mt-1 block h-2 overflow-hidden"
        >
          <span
            className="bg-tk-ink-2 block h-full"
            style={{ width: `${(st.total / SLIPTA_TOTAL) * 100}%` }}
          />
          {SLIPTA_STARS.slice(1).map((b) => (
            <span
              key={b.stars}
              className="bg-tk-surface absolute top-0 h-full w-0.5"
              style={{ left: `${(b.from / SLIPTA_TOTAL) * 100}%` }}
            />
          ))}
        </span>
        <span className="text-cap text-tk-ink-3 flex flex-wrap gap-x-3">
          {SLIPTA_STARS.map((b) => (
            <span key={b.stars} className={NUM}>
              {b.stars}★ from {b.from} ({b.pct})
            </span>
          ))}
        </span>
      </div>
      <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
        {SLIPTA_SECTIONS.map((x) => {
          const v = a.scores[x.n];
          return (
            <li key={x.n}>
              <button
                type="button"
                onClick={() => setAsk({ kind: "slipta", section: x.n })}
                disabled={!lead}
                title={lead ? undefined : LEAD_ONLY}
                className="enabled:hover:bg-tk-hover ease-tk grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-2 text-left transition-colors duration-100 motion-reduce:transition-none @3xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_6rem]"
              >
                <span className="text-ui text-tk-ink min-w-0">
                  <span className={cx("text-tk-ink-3 mr-1.5", NUM)}>{x.n}</span>
                  {x.name}
                </span>
                <span className={cx("text-ui text-tk-ink-2 text-right @3xl:order-3", NUM)}>
                  {v === undefined ? "Not scored" : `${v} of ${x.points}`}
                </span>
                <span
                  aria-hidden
                  className="bg-tk-sunk rounded-ctl col-span-2 block h-1.5 overflow-hidden @3xl:order-2 @3xl:col-span-1"
                >
                  <span
                    className="bg-tk-ink-3 block h-full"
                    style={{ width: `${((v ?? 0) / x.points) * 100}%` }}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-4 py-2">
        {SLIPTA_SOURCE}. Scores are invented for the demo.
      </p>
    </section>
  );
}

export function MgmtView() {
  return (
    <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <ReviewCard />
      <SliptaCard />
    </div>
  );
}
