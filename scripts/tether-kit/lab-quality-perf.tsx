/**
 * Analytical performance per quantitative test, computed from the desk's own data, each figure with its formula:
 * imprecision (CV) from the accepted QC runs of each level, bias from the scored EQA samples, the sigma metric where
 * a published allowable total error exists, and measurement uncertainty from the CV. TEa comes only from CLIA
 * (42 CFR 493.931, in force 2024); a test it does not list keeps its TEa, and so its sigma, unset.
 */
import type { QcPlan } from "./lab-data";
import { useState } from "react";

import { cx, NUM, SearchField, Tag } from "@/components/tether-kit";
import { Empty } from "./desk-fields";
import { PeekHead } from "./desk-parts";
import { analyser, runsInOrder, test, useLab } from "./lab-data";
import { QTable } from "./lab-quality-parts";
import { meanSd, MU_MIN, TEA, TEA_SOURCE, teaAt } from "./lab-quality-qm";

const f1 = (v: number) => (Math.round(v * 10) / 10).toFixed(1);
const sgn = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${f1(Math.abs(v))}`;

function usePerf(plan: QcPlan) {
  const { s } = useLab();
  const t = test(plan.test);
  const runs = runsInOrder(s.runs, plan.id).filter((r) => r.status !== "failed");
  const samples = s.eqa
    .flatMap((e) => (e.samples ?? []).map((x) => ({ ...x, round: `${e.scheme}, ${e.round}` })))
    .filter((x) => x.test === plan.test && x.ours !== undefined && x.assigned);
  const each = samples.map((x) => ({
    id: x.id,
    round: x.round,
    ours: x.ours!,
    assigned: x.assigned!,
    pct: ((x.ours! - x.assigned!) / x.assigned!) * 100,
  }));
  const bias = each.length ? each.reduce((n, x) => n + x.pct, 0) / each.length : null;
  const levels = plan.levels.map((l, i) => {
    const vals = runs
      .filter((r) => (r.lots?.[i] ?? l.lot) === l.lot && r.z[i] !== undefined)
      .map((r) => r.values?.[i] ?? l.mean + r.z[i]! * l.sd);
    const st = meanSd(vals);
    const tea = st ? teaAt(plan.test, st.mean) : null;
    const sigma =
      st && st.cv > 0 && tea !== null && bias !== null ? (tea - Math.abs(bias)) / st.cv : null;
    return { lot: l.lot, st, tea, sigma, u: st ? 2 * st.cv : null };
  });
  return { t, bias, each, levels };
}

function PerfPeek({ plan }: { plan: QcPlan }) {
  const { t, bias, each, levels } = usePerf(plan);
  const tea = TEA[plan.test];
  return (
    <>
      <div className="grid min-w-0 gap-4 @3xl:grid-cols-2">
        {levels.map((l, i) => (
          <div key={i} className="flex min-w-0 flex-col gap-1.5">
            <PeekHead>
              Level {i + 1} · lot {l.lot}
            </PeekHead>
            {l.st ? (
              <dl className="m-0 flex flex-col gap-1.5">
                <Formula
                  k="CV"
                  f="SD ÷ mean × 100"
                  w={`${l.st.sd.toFixed(t.dp + 1)} ÷ ${l.st.mean.toFixed(t.dp + 1)} × 100`}
                  v={`${f1(l.st.cv)} %`}
                  note={`${l.st.n} accepted QC values, this lot`}
                />
                <Formula
                  k="Sigma"
                  f="(TEa − |bias|) ÷ CV"
                  w={
                    l.tea !== null && bias !== null
                      ? `(${f1(l.tea)} − ${f1(Math.abs(bias))}) ÷ ${f1(l.st.cv)}`
                      : null
                  }
                  v={l.sigma !== null ? f1(l.sigma) : "Not set"}
                  note={
                    l.tea === null
                      ? "No TEa: not in the CLIA list"
                      : bias === null
                        ? "No bias: no scored EQA sample"
                        : `TEa ${f1(l.tea)} % at this level`
                  }
                />
                <Formula
                  k="Uncertainty"
                  f="U = CV × 2"
                  w={`${f1(l.st.cv)} × 2`}
                  v={`± ${f1(l.u!)} %`}
                  note={
                    l.st.n < MU_MIN
                      ? `Interim: ${l.st.n} of ${MU_MIN} values needed`
                      : `${l.st.n} values, about 95 % coverage`
                  }
                />
              </dl>
            ) : (
              <span className="text-cap text-tk-ink-3">Fewer than 2 accepted values.</span>
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        <PeekHead>Bias against EQA: (ours − assigned) ÷ assigned × 100, averaged</PeekHead>
        {each.length ? (
          <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
            {each.map((x) => (
              <li key={x.id} className={cx("text-cap text-tk-ink-2", NUM)}>
                {x.id} · {x.round}: ({x.ours.toFixed(t.dp)} − {x.assigned.toFixed(t.dp)}) ÷{" "}
                {x.assigned.toFixed(t.dp)} × 100 ={" "}
                <span className="text-tk-ink font-medium">{sgn(x.pct)} %</span>
              </li>
            ))}
            <li className={cx("text-ui text-tk-ink font-medium", NUM)}>
              Bias {sgn(bias!)} % from {each.length} sample{each.length === 1 ? "" : "s"}
            </li>
          </ul>
        ) : (
          <span className="text-cap text-tk-ink-3">
            No scored EQA sample with an assigned value, and no peer-group data. Bias not set.
          </span>
        )}
      </div>
      <span className="text-cap text-tk-ink-3">
        {tea
          ? `TEa: ${tea.rule}. ${TEA_SOURCE}.`
          : `TEa not set: ${t.name} is not in the ${TEA_SOURCE}.`}{" "}
        Sigma: Westgard (2024). Uncertainty: SLIPTA v2:2015 on ISO 15189 5.5.1.4, from at least{" "}
        {MU_MIN} QC values. Sample, not CSO-signed.
      </span>
    </>
  );
}

function Formula({
  k,
  f,
  w,
  v,
  note,
}: {
  k: string;
  f: string;
  w: string | null;
  v: string;
  note: string;
}) {
  return (
    <div className="border-tk-line bg-tk-surface rounded-ctl flex flex-col gap-0.5 border px-3 py-2">
      <dt className="text-cap text-tk-ink-3 flex flex-wrap justify-between gap-x-2">
        <span>{k}</span>
        <span>{f}</span>
      </dt>
      <dd className="m-0 flex flex-wrap items-baseline justify-between gap-x-2">
        <span className={cx("text-cap text-tk-ink-2", NUM)}>{w ?? "Cannot be computed"}</span>
        <span className={cx("text-head text-tk-ink font-semibold", NUM)}>{v}</span>
      </dd>
      <dd className="text-cap text-tk-ink-3 m-0">{note}</dd>
    </div>
  );
}

function Levels({ plan, pick }: { plan: QcPlan; pick: "cv" | "sigma" | "u" }) {
  const { levels } = usePerf(plan);
  return (
    <span className="flex flex-col gap-0.5">
      {levels.map((l, i) => (
        <span key={i} className={cx("text-cap text-tk-ink-2", NUM)}>
          L{i + 1}{" "}
          <span className="text-tk-ink font-medium">
            {!l.st
              ? "No data"
              : pick === "cv"
                ? `${f1(l.st.cv)} %`
                : pick === "u"
                  ? `± ${f1(l.u!)} %`
                  : l.sigma !== null
                    ? f1(l.sigma)
                    : "Not set"}
          </span>
        </span>
      ))}
    </span>
  );
}

function Lead({ plan }: { plan: QcPlan }) {
  const { t, bias, levels } = usePerf(plan);
  const sig = levels.map((l) => l.sigma).filter((x): x is number => x !== null);
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="text-ui text-tk-ink font-semibold">{t.name}</span>
      <span className="text-cap text-tk-ink-3">
        {analyser(plan.analyser).name} · {t.unit}
      </span>
      <span className={cx("text-cap text-tk-ink-2", NUM)}>
        Bias {bias !== null ? `${sgn(bias)} %` : "not set"} · sigma{" "}
        {sig.length ? sig.map(f1).join(" / ") : "not set"}
      </span>
      <span className="flex flex-wrap gap-1">
        {TEA[plan.test] ? <Tag>TEa from CLIA</Tag> : <Tag>TEa not set</Tag>}
        {levels.some((l) => l.st && l.st.n < MU_MIN) ? <Tag>Fewer than 30 values</Tag> : null}
      </span>
    </span>
  );
}

export function PerfView({ openId, set }: { openId?: string; set: (v: string) => void }) {
  const { s } = useLab();
  const [q, setQ] = useState("");
  const rows = s.plans.filter(
    (p) => !q.trim() || test(p.test).name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <QTable<QcPlan>
        label="Analytical performance per test"
        rows={rows}
        rowKey={(p) => p.id}
        open={openId ?? null}
        onOpen={(k) => set(k ? `perf|${k}` : "perf")}
        peek={(p) => <PerfPeek plan={p} />}
        sortBy={{ key: "t", dir: 1 }}
        count={`${rows.length} of ${s.plans.length} tests with a QC plan`}
        empty={<Empty title="No test matches" why="Clear the search." />}
        toolbar={
          <SearchField
            label="Search tests"
            placeholder="Test name"
            value={q}
            onChange={setQ}
            className="w-64 max-w-full"
            results={`${rows.length} tests`}
          />
        }
        cols={[
          {
            key: "t",
            head: "Test",
            sort: (a, b) => test(a.test).name.localeCompare(test(b.test).name),
            cell: (p) => <Lead plan={p} />,
          },
          { key: "cv", head: "CV", wide: true, cell: (p) => <Levels plan={p} pick="cv" /> },
          {
            key: "sig",
            head: "Sigma",
            wide: true,
            cell: (p) => <Levels plan={p} pick="sigma" />,
          },
          {
            key: "u",
            head: "Uncertainty (U)",
            wide: true,
            cell: (p) => <Levels plan={p} pick="u" />,
          },
        ]}
      />
      <span className="text-cap text-tk-ink-3">
        CV from accepted QC runs; bias from scored EQA samples; QC and EQA values are invented for
        the demo. TEa from {TEA_SOURCE}; not set where the list has no limit.
      </span>
    </>
  );
}
