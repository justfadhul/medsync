/**
 * Clerking on the ward doctor desk: the clerking desk as one page of the ward shell, and what happens
 * when it is signed. A clerking signed with "Admit" puts the patient on this ward and files each part
 * in the area that owns it: the note in Notes, the vital signs in Obs, the impression in the plan's
 * problems, placed tests in Results, placed prescriptions on the treatment chart.
 *
 * Only what the clerking holds is carried. Nothing is filled in for it: an incomplete set of vital
 * signs is not charted, a prescription without a typed dose carries none, and tests or prescriptions
 * still in the basket stay there.
 */
import type { SignedClerking } from "./clerk";
import type { Draft } from "./clerk-data";
import type { DoctorId, NurseId, VitalSet } from "./ward-data";
import type { ChartTab, OrderX, Page, WardState } from "./ward-store";
import { CheckIcon } from "lucide-react";

import { Button, Card, cx, ICON, Notice, NUM, Tag } from "@/components/tether-kit";
import TEST_MENU from "@/data/emr/test-catalogue.v1.json";
import { SENIOR_REVIEW_WORD } from "@/lib/clerking/plan/compose";
import { OBS_WORD } from "@/lib/clerking/plan/observations";
import { ORDER_FREQUENCY_WORD, ORDER_PRIORITY_WORD } from "@/lib/emr/orders";
import { drugById } from "@/lib/prescribing/formulary";
import { COURSE_WORD, FREQUENCY_WORD, PURPOSE_WORD, ROUTE_WORD } from "@/lib/prescribing/plan-rx";
import { ClerkDesk } from "./clerk";
import {
  adultVitals,
  ALLERGIES,
  blankDraft,
  parseNow,
  PATIENT,
  TEST_NAME,
  testDesk,
} from "./clerk-data";
import { BED_STATES, FREQUENCIES, NOW, NURSES, toMin, WARD, WARD_PLAN } from "./ward-data";
import { draftNote, shortDr, useDesk } from "./ward-store";

/** The new admission's slot on this ward. */
export const NEW_ADMISSION = "p7" as const;

/** The container as the test catalogue names it; the catalogue holds no cap colours. */
const CONTAINER_WORD: Record<string, string> = {
  edta: "EDTA",
  serum_plain: "Plain serum",
  fluoride_oxalate: "Fluoride oxalate",
  capillary_direct: "Capillary (finger-prick)",
};
const OBS_HOURS: Partial<Record<keyof typeof OBS_WORD, number>> = { hourly: 1, "4h": 4, "12h": 12 };

export const freeBed = (s: WardState): string | null =>
  WARD_PLAN.beds
    .map((b) => b.l)
    .find(
      (l) =>
        BED_STATES[l] === "free" && !s.bedsHeld.includes(l) && !s.patients.some((p) => p.bed === l),
    ) ?? null;

/** The clerking's own set, only when every part the ward's chart needs was recorded. */
function vitalsFrom(c: SignedClerking, by: DoctorId): VitalSet | null {
  const a = adultVitals(c.draft.vitals);
  const dbp = parseNow(c.draft.vitals).values.dbp;
  if (
    a.respiratoryRate == null ||
    a.spo2 == null ||
    a.oxygen == null ||
    a.systolicBp == null ||
    dbp == null ||
    a.pulse == null ||
    a.temperature == null ||
    a.consciousness == null
  )
    return null;
  return {
    d: NOW.dayKey,
    t: NOW.time,
    rr: a.respiratoryRate,
    spo2: a.spo2,
    o2: a.oxygen === "oxygen",
    sbp: a.systolicBp,
    dbp,
    hr: a.pulse,
    temp: a.temperature,
    avpu: a.consciousness,
    by,
  };
}

/**
 * File a signed clerking on the ward. `d` is the store's private copy. Stamps use the ward's pretend
 * clock, like every other action on this desk.
 */
export function admitFromClerking(
  d: WardState,
  c: SignedClerking,
  me: { id: DoctorId; intern: boolean },
) {
  const pid = NEW_ADMISSION;
  const plan = c.draft.plan;
  const now = NOW.time;
  d.clerking.signed = now;
  if (plan.disposition?.kind !== "admit") {
    d.clerking.elsewhere = plan.disposition?.kind ?? "not set";
    return;
  }
  const bed = freeBed(d);
  if (!bed) {
    d.clerking.elsewhere = "no free bed";
    return;
  }
  const cards = c.derived.plan.cards;
  const leading = cards.find((k) => k.slot === "leading");
  const dx = leading?.display ?? "Not yet recorded";
  // The nurse of the nearest occupied bed takes the new patient until the nurse in charge says otherwise.
  const n = Number(bed.slice(1));
  const near = [...d.patients].sort(
    (a, b) => Math.abs(Number(a.bed.slice(1)) - n) - Math.abs(Number(b.bed.slice(1)) - n),
  )[0];
  const nurse: NurseId = near?.nurse ?? "A";
  const vit = vitalsFrom(c, me.id);
  const filed: NonNullable<WardState["clerking"]["filed"]> = [];

  /* Plan: one problem per diagnosis on the board, each with the orders made for it. */
  const problems = cards.map((k) => ({
    id: k.logicalId,
    name: k.display,
    summary:
      k.slot === "leading"
        ? "Leading diagnosis"
        : k.slot === "differential"
          ? "Differential"
          : "Also this visit",
    orders: [] as OrderX[],
  }));
  const at = (logicalId: string | null | undefined) =>
    Math.max(
      0,
      problems.findIndex((p) => p.id === logicalId),
    );
  const order = (i: number, o: Omit<OrderX, "id" | "added">) => {
    d.seq += 1;
    problems[i]?.orders.push({ ...o, id: `clk-${d.seq}`, added: now });
  };

  const obs = plan.observations?.frequency;
  if (obs)
    order(0, {
      kind: "obs",
      text: `Observations ${OBS_WORD[obs].toLowerCase()}`,
      everyHours: OBS_HOURS[obs],
    });

  /* Tests placed from the basket: lab samples to Results, imaging and ECG to the plan. */
  const labs: WardState["patients"][number]["labs"] = [];
  let imaging = 0;
  for (const [key, o] of Object.entries(c.draft.orders)) {
    const name = TEST_NAME[key] ?? key;
    const lab = testDesk(key) === "lab";
    const listed = cards.findIndex((k) => k.tests.some((t) => t.key === key));
    const i = c.draft.testFor[key]?.length ? at(c.draft.testFor[key]![0]) : Math.max(0, listed);
    const words = [
      ORDER_PRIORITY_WORD[o.priority].toLowerCase(),
      o.frequency && o.frequency !== "once"
        ? ORDER_FREQUENCY_WORD[o.frequency].toLowerCase()
        : null,
    ]
      .filter(Boolean)
      .join(", ");
    order(i, { kind: lab ? "test" : "img", text: `${name} · ${words}` });
    if (lab) {
      const container = TEST_MENU.tests.find((t) => t.id === key)?.container;
      d.seq += 1;
      labs.push({
        id: `clk-lab-${d.seq}`,
        test: name,
        tube: container ? (CONTAINER_WORD[container] ?? container) : "Container not stated",
        problem: i,
        state: "take",
        due: o.priority === "routine" ? undefined : now,
        why: `Admission clerking · ${words}`,
      });
    } else imaging += 1;
  }

  /* Prescriptions placed from the basket: the treatment chart, the due list or the countersign queue. */
  const chart = d.charts[pid];
  const dueMeds: WardState["patients"][number]["dueMeds"] = [];
  const ivFluids: WardState["patients"][number]["ivFluids"] = [];
  const placed = c.draft.rxPlaced.filter((r) => !r.cancelled);
  for (const r of placed) {
    const route = ROUTE_WORD[r.route] ?? r.route;
    const flags = drugById(r.drugId)?.flags;
    const dose = r.doseNum != null ? `${r.doseNum} ${r.unit}` : undefined;
    const i = at(r.problemLogicalId);
    if (r.kind === "fluid" && r.fluid) {
      order(i, { kind: "fluid", text: r.display });
      ivFluids.push({
        fluid: r.drugName,
        how: `${PURPOSE_WORD[r.fluid.purpose]} · ${r.fluid.delivery}`,
        over: `${r.fluid.overMinutes} min`,
        bagMl: r.fluid.volumeMl,
        bags: [],
      });
      continue;
    }
    order(i, { kind: "med", med: r.drugName, text: r.display });
    const times = FREQUENCIES.find((f) => f.value === r.frequency)?.times ?? [];
    if (r.prn)
      chart.asNeeded.push({
        name: r.drugName,
        route,
        why: r.display,
        by: me.id,
        given: [],
        dose,
      });
    else
      chart.regular.push({
        name: r.drugName,
        route,
        frequency: FREQUENCY_WORD[r.frequency],
        times,
        start: NOW.dayKey,
        startedAt: now,
        by: me.id,
        highAlert: flags?.highAlert,
        controlled: flags?.controlled,
        dose,
        course: r.course ? COURSE_WORD[r.course] : undefined,
      });
    if (me.intern)
      d.rxWaiting.push({
        patient: pid,
        name: r.drugName,
        by: me.id,
        at: now,
        countersigned: false,
      });
    else if (!r.prn) {
      const next = times.find((t) => toMin(t) > NOW.clockMin);
      d.seq += 1;
      if (r.start === "now" || next)
        dueMeds.push({
          id: `clk-due-${d.seq}`,
          name: r.drugName,
          route,
          time: r.start === "now" || !next ? now : next,
          status: "due",
          highAlert: flags?.highAlert,
          controlled: flags?.controlled,
        });
    }
  }

  d.patients.push({
    id: pid,
    bed,
    name: PATIENT.name,
    who: `${PATIENT.sex === "male" ? "M" : "F"} · ${PATIENT.ageYears}`,
    sex: PATIENT.sex === "male" ? "M" : "F",
    age: PATIENT.ageYears,
    dx,
    nurseDx: dx,
    day: 1,
    nurse,
    lastVitalsMin: NOW.clockMin,
    vitals: vit ? [vit] : [],
    dueMeds,
    fluids: [],
    glucose: [],
    ivFluids,
    labs,
    nursingCare: [],
    notes: [],
  });
  d.plan[pid] = problems.map(({ name, summary, orders }) => ({ name, summary, orders }));
  d.encounters[pid] = {
    complaint: "In the admission clerking note",
    status: "Working",
    diagnosis: dx,
    associated: cards.filter((k) => k.slot === "also").map((k) => k.display),
    differentials: cards
      .filter((k) => k.slot === "differential")
      .map((k) => ({ name: k.display, state: "open" as const })),
  };
  d.access[pid] = {
    team: true,
    members: [
      { id: `n-${nurse}`, name: NURSES[nurse].name, role: "edit" },
      { id: `d-${me.id}`, name: d.doctors[me.id].name, role: "edit" },
    ],
  };
  d.allergies[pid] = ALLERGIES.items.length
    ? { state: "listed", items: ALLERGIES.items.map((a) => a.name) }
    : { state: "not_recorded", words: "Not recorded at clerking" };
  draftNote(
    d,
    pid,
    me.id,
    "Admission clerking",
    c.derived.blocks
      .filter((b) => b.text.trim())
      .map((b) => `${b.head}\n${b.text}`)
      .join("\n\n"),
  );
  let senior: DoctorId | null = null;
  if (plan.seniorReview) {
    senior =
      Object.values(d.doctors).find(
        (x) => x.grade === "cons" && x.week[0] !== "Off" && x.week[0] !== "Leave",
      )?.id ?? null;
    d.seq += 1;
    d.jobs.push({
      id: `j-${d.seq}`,
      patient: pid,
      text: `Senior review ${SENIOR_REVIEW_WORD[plan.seniorReview]}: new admission`,
      who: senior ?? me.id,
      from: `clerking ${now}`,
    });
  }

  d.clerking.bed = bed;
  const inBasket = c.draft.tests.filter((t) => !c.draft.orders[t]).length + c.draft.rx.length;
  const n2 = (k: number, one: string, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;
  filed.push(
    {
      area: "Ward",
      words: `Bed ${bed}, day 1, with ${NURSES[nurse].name} (the nurse of the nearest bed)`,
      page: "home",
    },
    { area: "Notes", words: "The clerking note, as signed", tab: "notes" },
    {
      area: "Obs",
      words: vit
        ? `The clerking's vital signs, charted at ${now}`
        : "No set charted: the clerking's vital signs are incomplete",
      tab: "obs",
    },
    {
      area: "Plan",
      words: `${n2(problems.length, "problem")} from the impression${obs ? `, observations ${OBS_WORD[obs].toLowerCase()}` : ""}${imaging ? `, ${n2(imaging, "imaging or ECG order")}` : ""}`,
      tab: "plan",
    },
    {
      area: "Results",
      words: labs.length
        ? `${n2(labs.length, "sample")} for the nurse to take`
        : "No lab test was placed",
      tab: "results",
    },
    {
      area: "Treatment",
      words: placed.length
        ? `${n2(placed.length, "prescription")} on the chart${me.intern ? ", waiting for a countersign" : ""}`
        : "No prescription was placed",
      tab: "treatment",
    },
  );
  if (plan.seniorReview)
    filed.push({
      area: "Jobs",
      words: `Senior review ${SENIOR_REVIEW_WORD[plan.seniorReview]}, for ${senior ? shortDr(senior) : "you (no consultant on duty)"}`,
      page: "jobs",
    });
  if (me.intern && placed.length)
    filed.push({ area: "Prescriptions", words: "Waiting for a senior to countersign", page: "rx" });
  if (inBasket)
    filed.push({
      area: "Not carried",
      words: `${n2(inBasket, "item")} still in the clerking's basket: place them before signing, or order them from the chart`,
    });
  d.clerking.filed = filed;
}

const DISPOSITION_WORD: Record<string, string> = {
  observe_eu: "observe in the emergency unit",
  refer: "refer",
  discharge: "discharge",
  "not set": "no disposition",
  "no free bed": "admit, but this ward has no free bed",
};

/** The clerking desk as a page of the ward desk. */
export function ClerkPage({
  notice,
  onSigned,
  pid,
  blank,
}: {
  /** Said above an unsigned clerking, when the desk is not on the ward side. */
  notice?: string;
  /** Told when it is signed: the disposition, and the bed when it was Admit and filed on this ward. */
  onSigned?: (kind: string | null, bed: string | null) => void;
  /** Who is being clerked, when a host desk names them (`clerkFor`); left out, the sample patient. */
  pid?: string;
  /** Open on an empty clerking: the sample history belongs to the sample patient only. */
  blank?: boolean;
}) {
  const { s, mut, me, intern, say, go, openChart } = useDesk();
  const key = pid ?? SAMPLE_KEY;
  // The ward's record of a filed clerking is shown only on the clerking it came from.
  const k: WardState["clerking"] = (s.clerking.who ?? SAMPLE_KEY) === key ? s.clerking : {};
  const open = (f: { tab?: ChartTab; page?: Page }) =>
    f.tab ? openChart(NEW_ADMISSION, f.tab) : f.page ? go(f.page) : undefined;
  return (
    <div className="flex flex-col gap-3 p-3">
      {k.filed ? (
        <Card className="flex flex-col gap-2 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-title text-tk-ink m-0">Where the clerking went</h2>
            <Tag state="done">
              <CheckIcon {...ICON} className="size-3" />
              Signed {k.signed}
            </Tag>
            <Button
              size="s"
              tone="primary"
              className="ml-auto"
              onClick={() => openChart(NEW_ADMISSION, "overview")}
            >
              Open the chart
            </Button>
          </div>
          <table className="text-ui w-full border-collapse">
            <thead className="sr-only">
              <tr>
                <th scope="col">Area</th>
                <th scope="col">What was filed</th>
                <th scope="col">Open</th>
              </tr>
            </thead>
            <tbody>
              {k.filed.map((f) => (
                <tr key={f.area} className="border-tk-line border-t">
                  <th
                    scope="row"
                    className={cx(
                      "text-tk-ink w-32 py-1.5 pr-3 text-left align-top font-semibold",
                      NUM,
                    )}
                  >
                    {f.area}
                  </th>
                  <td className="text-tk-ink-2 py-1.5 pr-3 align-top">{f.words}</td>
                  <td className="w-20 py-1 text-right align-top">
                    {f.tab || f.page ? (
                      <Button size="s" tone="ghost" onClick={() => open(f)}>
                        Open
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : k.signed ? (
        <Card className="p-3">
          <Notice>
            {`Signed ${k.signed} with the disposition "${DISPOSITION_WORD[k.elsewhere ?? "not set"] ?? k.elsewhere}": the patient does not join ${WARD.name}, so nothing was filed here.`}
          </Notice>
        </Card>
      ) : (
        <Notice>
          {notice ??
            `A new admission, not yet on ${WARD.name}. Signed with the disposition Admit, the patient takes the first free bed here and each part of the clerking is filed in its own area of the chart. One sample patient; nothing is saved.`}
        </Notice>
      )}
      <ClerkDesk
        key={key}
        embedded
        start={DRAFTS.get(key) ?? (blank ? blankDraft() : undefined)}
        onDraft={(d) => DRAFTS.set(key, d)}
        onSigned={(c) => {
          const kind = c.draft.plan.disposition?.kind ?? null;
          // This ward's sample has one spare chart: the first clerking signed with Admit takes it.
          const files = pid ? kind === "admit" && !s.clerking.signed : true;
          onSigned?.(kind, files && kind === "admit" ? freeBed(s) : null);
          if (files)
            mut((d) => {
              admitFromClerking(d, c, { id: me.id, intern });
              d.clerking.who = key;
            });
          // The panel that says where each part went is at the top of the page.
          window.scrollTo({ top: 0 });
          say(
            kind === "admit" && files
              ? `Clerking signed · ${PATIENT.name} is on ${WARD.name}`
              : kind === "admit"
                ? `Clerking signed · a bed on ${WARD.name} has been asked for ${PATIENT.name}`
                : "Clerking signed · not admitted to this ward",
          );
        }}
      />
    </div>
  );
}

const SAMPLE_KEY = "sample";
/** Drafts by patient, kept while the desk shows someone else. A prototype's memory: gone on reload. */
const DRAFTS = new Map<string, Draft>();
export const clearClerkDrafts = () => DRAFTS.clear();

export const clerkingWaiting = (s: WardState): number => (s.clerking.signed ? 0 : 1);
