/**
 * Quality today, and a QC plan started by name (the lab canvas's "Quality: today, with honest empty states" and
 * "Start a QC plan by name, not id"). Today shows what to run, what is held, what is down and what is short, with
 * 0 as a real zero, "No data" where nothing was recorded and "Not set" where a person still has to set something.
 * The plan dialog picks the analyser and the test by name and unit, and saves a draft that runs only once the
 * lead and the CSO sign it. The maker's control targets are typed from the insert; none is shown by the desk.
 */
import type { AnalyserId, LabState, QcPlan } from "./lab-data";
import { useState } from "react";
import { CalendarClockIcon, PauseCircleIcon, ShieldAlertIcon, WrenchIcon } from "lucide-react";

import { Button, cx, NUM, Sparkline, Tag } from "@/components/tether-kit";
import { ChipPick, Empty, LockedUnit } from "./desk-fields";
import { FormDialog, TextField } from "./desk-frame";
import { CARD, DialogCols, Figures, PeekHead, Related, Side } from "./desk-parts";
import {
  analyser,
  analyserDown,
  ANALYSERS,
  LEAD_ONLY,
  log,
  qcHeld,
  qcStatus,
  stockOf,
  test,
  TESTS,
  useLab,
} from "./lab-data";
import { byLine, QcTag, Recorded } from "./lab-parts";
import { lotFlag, qualityLots } from "./lab-quality-qm";

/** Months of stock against the minimum, from the stock page's own levels (EMHS Manual 2023, table 9). */
const months = (s: LabState, item: string) => {
  const lv = stockOf(s, s.items.find((i) => i.id === item)!);
  return { now: lv.months ?? 0, min: lv.amc ? lv.minM : 0 };
};

export function QualityToday({ onView }: { onView: (v: string) => void }) {
  const { s, go, setAsk, lead } = useLab();
  const toRun = s.plans.filter((p) => qcStatus(s, p.id) === "not_run_in_window");
  const held = s.specs.filter(
    (x) => (x.stage === "verify" || x.stage === "release") && qcHeld(s, x.test) && !x.qcOverride,
  );
  const down = s.equipment.filter((e) => e.state === "down");
  const low = s.items
    .map((i) => ({ i, ...months(s, i.id) }))
    .filter((x) => x.now < x.min)
    .sort((a, b) => a.now - b.now);
  const ncs = s.ncs.filter((n) => n.status !== "closed");
  const runs = (id: string) =>
    s.runs
      .filter((r) => r.plan === id)
      .sort((a, b) => b.day - a.day || a.at.localeCompare(b.at))
      .slice(-10)
      .map((r) => r.z[0] ?? 0);
  const failed = s.plans.find((p) => qcStatus(s, p.id) === "failed");
  const expiring = qualityLots(s, (id) => test(id).name).filter((x) =>
    lotFlag(x.days, s.qm.expiryDays),
  );
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "QC still to run today",
            value: toRun.length,
            note: toRun.length
              ? toRun.map((p) => test(p.test).name).join(", ")
              : "Every plan has run today",
            icon: CalendarClockIcon,
            open: () => onView("iqc"),
          },
          {
            label: "Results held by QC",
            value: held.length,
            note: held.length
              ? `${[...new Set(held.map((x) => test(x.test).name))].join(", ")}`
              : "Nothing held today",
            icon: PauseCircleIcon,
            open: () => go("bench", "release"),
          },
          {
            label: "Lots expiring soon",
            value: s.qm.expiryDays === null ? "Not set" : expiring.length,
            note:
              s.qm.expiryDays === null
                ? lead
                  ? "Set the warning window under Kits and lots"
                  : "The lab lead sets the window"
                : expiring.length
                  ? expiring.map((x) => x.lot).join(", ")
                  : `None within ${s.qm.expiryDays} days`,
            icon: ShieldAlertIcon,
            open: () => onView("kits"),
          },
          {
            label: "Equipment down",
            value: down.length,
            note: down.length ? down.map((e) => e.name).join(", ") : "Everything is in service",
            icon: WrenchIcon,
            open: () => go("equipment"),
          },
        ]}
      />
      <section aria-label="QC today, by test and analyser" className={CARD}>
        <div className="border-tk-line flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b px-4 py-2.5">
          <h2 className="text-ui text-tk-ink m-0 font-semibold">QC today, by test and analyser</h2>
          <span className="text-cap text-tk-ink-3">
            Last 10 runs in SD from the target, level 1
          </span>
        </div>
        {s.plans.length ? (
          <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
            {s.plans.map((p) => {
              const st = qcStatus(s, p.id);
              const r = s.runs
                .filter((x) => x.plan === p.id && x.day === 0)
                .sort((a, b) => b.at.localeCompare(a.at))[0];
              return (
                <li
                  key={p.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-2 @3xl:grid-cols-[minmax(0,2fr)_5rem_7rem_minmax(0,1.4fr)]"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="text-ui text-tk-ink font-medium">{test(p.test).name}</span>
                    <span className="text-cap text-tk-ink-3">
                      {analyser(p.analyser).name} · {p.levels.length} level
                      {p.levels.length === 1 ? "" : "s"}
                    </span>
                  </span>
                  <span className={cx("text-cap text-tk-ink-2 hidden @3xl:inline", NUM)}>
                    {r ? r.at : "No run today"}
                  </span>
                  <span className="hidden @3xl:inline">
                    <Sparkline
                      label={`${test(p.test).name}, last 10 runs`}
                      points={runs(p.id)}
                      width={96}
                    />
                  </span>
                  <span className="flex flex-wrap items-center justify-end gap-1.5 @3xl:justify-start">
                    <QcTag st={st} />
                    {st === "not_run_in_window" ? (
                      <span className="text-cap text-tk-ink-3">Due before patients</span>
                    ) : r?.rule ? (
                      <span className="text-cap text-tk-ink-3">{r.rule}</span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty
            title="No QC plan yet"
            why="QC runs can still be logged. The laboratory lead starts a plan for each test."
            action={
              <Button size="s" onClick={() => setAsk({ kind: "qcplan" })}>
                Start a plan
              </Button>
            }
          />
        )}
        {failed ? (
          <p className="text-cap text-tk-ink-2 border-tk-line m-0 flex flex-wrap items-center gap-2 border-t px-4 py-2">
            {test(failed.test).name} failed QC: the look-back lists every result released since the
            last good run.
            <Button size="s" tone="ghost" onClick={() => onView("nc")}>
              Open look-back
            </Button>
          </p>
        ) : null}
      </section>
      <div className="grid items-start gap-4 @3xl:grid-cols-2">
        <section aria-label="Stock below minimum" className={cx(CARD, "flex flex-col gap-3 p-4")}>
          <span className="flex items-baseline justify-between gap-2">
            <PeekHead>Stock below minimum</PeekHead>
            <Button size="s" tone="ghost" onClick={() => go("stock")}>
              Stock
            </Button>
          </span>
          {low.length ? (
            low.map(({ i, now, min }) => (
              <div key={i.id} className="flex flex-col gap-1">
                <span className="text-ui text-tk-ink flex justify-between gap-2">
                  {i.name}
                  <span className={cx("text-tk-ink-2", NUM)}>{now.toFixed(1)} mo</span>
                </span>
                <span
                  aria-hidden
                  className="bg-tk-sunk rounded-ctl relative block h-1.5 overflow-hidden"
                >
                  <span
                    className="bg-tk-ink-3 block h-full"
                    style={{ width: `${Math.min(100, (now / 3) * 100)}%` }}
                  />
                  <span
                    className="bg-tk-ink absolute top-0 h-full w-0.5"
                    style={{ left: `${Math.min(100, (min / 3) * 100)}%` }}
                  />
                </span>
              </div>
            ))
          ) : (
            <Empty
              title="Nothing is below its minimum"
              why="An item shows here when its stock falls under the minimum the lead set."
            />
          )}
          <span className="text-cap text-tk-ink-3">
            Months of stock at the average use (sample). Mark: the minimum the lead set. Scale 0 to
            3 months.
          </span>
        </section>
        <section
          aria-label="Nonconformities needing you"
          className={cx(CARD, "flex flex-col gap-2 p-4")}
        >
          <span className="flex items-baseline justify-between gap-2">
            <PeekHead>Nonconformities needing you</PeekHead>
            <Button size="s" tone="ghost" onClick={() => onView("nc")}>
              All {ncs.length}
            </Button>
          </span>
          <Related
            rows={ncs.slice(0, 4).map((n) => ({
              key: n.id,
              title: n.title,
              note: n.lookback?.length
                ? `Look-back: ${n.lookback.filter((l) => l.decision).length} of ${n.lookback.length} decided`
                : `${n.id} · found ${n.found}`,
            }))}
            empty="No nonconformity is open. One opens from a failed QC run, a complaint or a broken tube."
          />
        </section>
      </div>
    </>
  );
}

/* ─── A QC plan, by name ──────────────────────────────────────────────────────────────────────────── */

type Source = "maker" | "lab";
type When = "day" | "shift" | "custom";
const WHEN_WORD: Record<When, string> = {
  day: "Each day of testing, before patients",
  shift: "Each shift",
  custom: "Custom",
};

export function QcPlanDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const [an, setAn] = useState<AnalyserId | "">("");
  const [tid, setTid] = useState("");
  const [levels, setLevels] = useState<"1" | "2" | "3">("2");
  const [material, setMaterial] = useState("");
  const [source, setSource] = useState<Source>("maker");
  const [when, setWhen] = useState<When>("day");
  const [targets, setTargets] = useState<{ mean: string; sd: string }[]>([
    { mean: "", sd: "" },
    { mean: "", sd: "" },
    { mean: "", sd: "" },
  ]);
  const inService = ANALYSERS.filter((a) => a.id !== "man" && !analyserDown(s, a.id));
  const t = tid ? TESTS.find((x) => x.id === tid) : undefined;
  const n = Number(levels);
  const typed = targets.slice(0, n).every((x) => Number(x.mean) > 0 && Number(x.sd) > 0);
  const onThis = s.plans.filter((p) => p.analyser === an);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="New QC plan"
      description="Saved as a draft. It runs once you and the CSO sign."
      submit="Save draft"
      missing={
        !lead
          ? LEAD_ONLY
          : !an
            ? "Choose the analyser"
            : !t
              ? "Choose the test by name"
              : s.plans.some((p) => p.test === t.id && p.analyser === an)
                ? `${t.name} already has a plan on this analyser`
                : material.trim().length < 3
                  ? "Name the control material and lot"
                  : !typed
                    ? `Type ${n === 1 ? "the level's" : n === 2 ? "both levels'" : "every level's"} mean and SD to save`
                    : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          const plan: QcPlan = {
            id: `qp-${d.seq}`,
            test: t!.id,
            analyser: an as AnalyserId,
            levels: targets.slice(0, n).map((x) => ({
              lot: material.trim(),
              mean: Number(x.mean),
              sd: Number(x.sd),
            })),
            when: WHEN_WORD[when],
            rejects: ["1-3s", "2-2s", "R-4s"],
            warns: ["1-2s"],
            signed: false,
            provisional: source === "maker",
          };
          d.plans.push(plan);
          d.signs.unshift({
            id: `sg${d.seq}`,
            group: "Quality plans",
            title: `QC plan · ${t!.name}, ${analyser(an).name}`,
            author: me,
            second: "CSO",
            effect: `${n} level${n === 1 ? "" : "s"}, ${source === "maker" ? "maker's range, provisional" : "this lab's runs"}, ${WHEN_WORD[when].toLowerCase()}`,
          });
          log(d, me, "Quality", "Drafted a QC plan", `${t!.name} · ${analyser(an).name}`);
        });
        say("QC plan saved as a draft. It waits for a second signature in Set-up.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="The policy and the plans on this analyser"
        aside={
          <>
            <Side label="QC policy">
              <span className="flex flex-wrap items-center gap-2">
                <Tag>Not signed</Tag>
                <span className="text-cap text-tk-ink-2">
                  Runs are logged, results are not held yet
                </span>
              </span>
              <span className="text-cap text-tk-ink-3">
                Holds start only when the policy is signed: how many accepted runs, over how many
                days, before this lab&rsquo;s own target replaces the maker&rsquo;s.
              </span>
            </Side>
            <Side label={an ? `Plans on ${analyser(an).name}` : "Plans on this analyser"}>
              <Related
                rows={onThis.map((p) => ({
                  key: p.id,
                  title: test(p.test).name,
                  note: `${p.levels.length} levels · ${p.provisional ? "provisional" : "lab target"} · ${p.signed ? "Signed" : "To sign"}`,
                }))}
                empty={
                  an ? "No plan on this analyser yet." : "Choose an analyser to see its plans."
                }
              />
            </Side>
            <Recorded
              head={t ? `QC plan · ${t.name}` : "QC plan"}
              lines={[
                an && analyser(an).name,
                `${n} level${n === 1 ? "" : "s"} · ${WHEN_WORD[when]}`,
                source === "maker"
                  ? "Target: maker's range, provisional"
                  : "Target: this lab's runs",
                "Draft until the lead and the CSO sign",
                byLine(me),
              ]}
            />
          </>
        }
      >
        <ChipPick
          label="Analyser"
          value={an}
          onChange={(v) => {
            setAn(v);
            setTid("");
          }}
          options={inService.map((a) => ({ value: a.id, label: a.name }))}
          note="Only analysers in service are listed."
        />
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">Test</span>
          {an ? (
            <ul
              role="radiogroup"
              aria-label="Test"
              className="divide-tk-line border-tk-line rounded-ctl m-0 flex list-none flex-col divide-y border p-0"
            >
              {TESTS.filter((x) => x.section !== "ref").map((x) => {
                const here = x.on === an;
                return (
                  <li key={x.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={tid === x.id}
                      aria-disabled={here ? undefined : true}
                      title={here ? undefined : `Not run on ${analyser(an).name}`}
                      onClick={() => here && setTid(x.id)}
                      className={cx(
                        "flex w-full items-baseline gap-2 px-3 py-1.5 text-left",
                        tid === x.id ? "bg-tk-accent-tint" : here ? "hover:bg-tk-hover" : "",
                      )}
                    >
                      <span className={cx("text-ui", here ? "text-tk-ink" : "text-tk-ink-3")}>
                        {x.name}
                      </span>
                      <span className="text-cap text-tk-ink-3">
                        {x.parts ? `${x.parts.length} results` : x.unit} ·{" "}
                        {here ? `run on ${analyser(an).name}` : `not run on ${analyser(an).name}`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <span className="text-cap text-tk-ink-3">
              Choose the analyser first. Tests are listed by name and unit.
            </span>
          )}
        </div>
        <ChipPick
          label="Control levels"
          value={levels}
          onChange={setLevels}
          options={[
            { value: "1", label: "1 level" },
            { value: "2", label: "2 levels" },
            { value: "3", label: "3 levels" },
          ]}
          note="At least two for a quantitative test, unless your risk plan says otherwise."
        />
        <TextField
          label="Control material and lot"
          value={material}
          onChange={setMaterial}
          placeholder="Name · lot · use by"
        />
        <ChipPick
          label="Where the target comes from"
          value={source}
          onChange={setSource}
          options={[
            { value: "maker", label: "Maker's range, provisional" },
            { value: "lab", label: "This lab's runs" },
          ]}
          note="Becomes this lab's own once there are enough accepted runs over enough days."
        />
        <ChipPick
          label="When to run"
          value={when}
          onChange={setWhen}
          options={(Object.keys(WHEN_WORD) as When[]).map((k) => ({
            value: k,
            label: WHEN_WORD[k],
          }))}
        />
        {t ? (
          <div className="flex flex-col gap-1.5">
            <span className="text-cap text-tk-ink-2 font-medium">
              Maker&rsquo;s targets, from the insert in the control box
            </span>
            {targets.slice(0, n).map((x, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <span className="text-ui text-tk-ink w-16">Level {i + 1}</span>
                <LockedUnit
                  label={`Level ${i + 1} mean`}
                  unit={t.unit}
                  value={x.mean}
                  onChange={(v) =>
                    setTargets(
                      targets.map((y, j) =>
                        j === i ? { ...y, mean: v.replace(/[^\d.]/g, "") } : y,
                      ),
                    )
                  }
                  className="w-36"
                />
                <LockedUnit
                  label={`Level ${i + 1} SD`}
                  unit={t.unit}
                  value={x.sd}
                  onChange={(v) =>
                    setTargets(
                      targets.map((y, j) => (j === i ? { ...y, sd: v.replace(/[^\d.]/g, "") } : y)),
                    )
                  }
                  className="w-36"
                />
              </div>
            ))}
            <span className="text-cap text-tk-ink-3">
              Mean, then SD. Typed as printed; the desk suggests none.
            </span>
          </div>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}
