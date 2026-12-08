/**
 * The kit page's sample data. Nothing here is invented clinical data (rule K4): every row comes from a product
 * fixture and every score or flag from a product engine. Bed states are the one sample set made here, and the
 * page labels them as samples.
 */
import type {
  BedCell,
  BedLook,
  FlagItem,
  Health,
  ObsRow,
  TriageLevel,
  Vital,
  WorkState,
} from "@/components/tether-kit";
import type { FloorStep } from "@/lib/clinic-floor/model";
import type { BedState } from "@/supabase/functions/_shared/ward-layout";

import { monitoringFixture } from "@/app/styleguide/monitoring/_lib/fixture";
import { hm, levelTxt, mins, toVisit, whoOf } from "@/components/clinic-floor/shared";
import { compose } from "@/lib/clerking/compose";
import { evaluateFlags, toBadges } from "@/lib/clerking/flags";
import { linkedAnswers } from "@/lib/clerking/linkage";
import { CLERKING_CATALOGUE, CLERKING_SIGNOFF } from "@/lib/clerking/load";
import { busyMorning } from "@/lib/clinic-floor/fixture";
import { floorMetrics, projectFloor } from "@/lib/clinic-floor/model";
import { scoreNews2 } from "@/lib/triage/scoring/news2";
import { baysAndRooms } from "@/lib/wards/presets";
import { BED_STATES, stateCounts } from "@/supabase/functions/_shared/ward-layout";
import {
  allergies,
  header,
  medicines,
  patient,
  patientThree3,
  THREE3_VITALS,
} from "@/tests/clerking/three3";

/* ─── Reception and triage: the clinic floor's busy morning ─────────────────────────────────────────── */

const STEP: Record<FloorStep, { words: string; state: WorkState }> = {
  triage: { words: "For triage", state: "todo" },
  line: { words: "In the line", state: "todo" },
  called: { words: "Called", state: "doing" },
  with: { words: "With a doctor", state: "live" },
  tests: { words: "At tests", state: "doing" },
  done: { words: "Done", state: "done" },
};

export interface QueueRow {
  id: string;
  name: string;
  who: string;
  code: string;
  clinic: string;
  clinicIndex: number;
  reason: string;
  own: boolean;
  level: TriageLevel | null;
  levelText: string;
  step: FloorStep;
  stepWords: string;
  stepState: WorkState;
  waitedMs: number;
  waited: string;
  arrived: string;
}

export function floorData() {
  const d = busyMorning("nurse");
  const now = Date.parse(d.nowIso);
  const rows = projectFloor(d.people.map(toVisit), d.events);
  const byId = new Map(d.people.map((p) => [p.id, p]));
  const metrics = floorMetrics(rows, d.events, now);
  // Most urgent engine level first; not triaged sits with L4 (D-CF-02); then by arrival.
  const rank = (r: (typeof rows)[number]) => (r.step === "done" ? 9 : (r.level ?? 4));
  const queue: QueueRow[] = [...rows]
    .sort((a, b) => rank(a) - rank(b) || a.arrivedAt - b.arrivedAt)
    .flatMap((r) => {
      const p = byId.get(r.intakeId);
      if (!p) return [];
      const ci = d.clinics.findIndex((c) => c.id === p.clinic);
      return [
        {
          id: p.id,
          name: p.name,
          who: whoOf(p),
          code: p.code,
          clinic: d.clinics[ci]?.short ?? p.clinic,
          clinicIndex: Math.max(0, ci),
          reason: p.reason,
          own: p.own,
          level: r.level,
          levelText: levelTxt(r.level),
          step: r.step,
          stepWords: STEP[r.step].words,
          stepState: STEP[r.step].state,
          waitedMs: now - r.since,
          waited: mins(now - r.since),
          arrived: hm(p.arrivedAt),
        },
      ];
    });
  const live = queue.filter((q) => q.step !== "done");
  const clinics = d.clinics.map((c, i) => {
    const mine = live.filter((q) => q.clinicIndex === i);
    const longest = mine.reduce((m, q) => Math.max(m, q.waitedMs), 0);
    return {
      id: c.id,
      index: i,
      name: c.name,
      room: c.room,
      hours: c.hours,
      doctors: c.doctors.map((x) => x.name),
      open: mine.length,
      longestMs: longest,
      longest: mine.length ? mins(longest) : null,
    };
  });
  const steps = (Object.keys(STEP) as FloorStep[]).map((s) => ({
    key: s,
    label: STEP[s].words,
    value: metrics.count[s],
  }));
  return {
    clock: hm(now),
    queue,
    clinics,
    steps,
    longestMs: Math.max(0, ...live.map((q) => q.waitedMs)),
    longest: mins(Math.max(0, ...live.map((q) => q.waitedMs))),
  };
}

/* ─── Nurse and ward: the monitoring fixture's night ────────────────────────────────────────────────── */

const clock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Africa/Kampala",
});

export function obsData() {
  const payload = monitoringFixture("full");
  const card = payload.charts.find((c) => c.kind === "observations");
  if (!card || card.kind !== "observations")
    throw new Error("the monitoring fixture has no observations chart");
  const b = card.body;
  const stamps = [
    ...new Set([
      ...b.strips.flatMap((s) => s.points.map((p) => p.at)),
      ...b.news2.map((p) => p.at),
    ]),
  ].sort();
  const times = stamps.map((t) => clock.format(new Date(t)));
  /** The tone of a NEWS2 total, from the chart's own signed bands: the emergency band red, 5 and above amber. */
  const bandTone = (total: number): Health | undefined => {
    const band = b.bands.find((x) => total >= x.from && (x.to == null || total <= x.to));
    return band?.emergency ? "critical" : band && band.from >= 5 ? "caution" : undefined;
  };
  const score = stamps.map((t) => b.news2.find((p) => p.at === t)?.total ?? null);
  const rows: ObsRow[] = [
    ...b.strips.map((s) => ({
      key: s.key,
      label: s.label,
      unit: s.unit,
      values: stamps.map((t) => s.points.find((p) => p.at === t)?.value ?? null),
    })),
    {
      key: "news2",
      label: "NEWS2",
      strong: true,
      values: score,
      tones: score.map((v) => (v == null ? undefined : bandTone(v))),
    },
  ];
  const tiles: Vital[] = b.strips.map((s) => {
    const last = s.points[s.points.length - 1];
    return {
      key: s.key,
      label: s.label,
      unit: s.unit,
      value: last ? String(last.value) : null,
      at: last ? clock.format(new Date(last.at)) : undefined,
      trend: s.points.map((p) => p.value),
    };
  });
  const latest = b.news2[b.news2.length - 1];
  return {
    name: card.name,
    frequency: card.frequency,
    openedBy: card.openedByLabel,
    times,
    rows,
    tiles,
    news2: latest
      ? {
          total: latest.total,
          at: clock.format(new Date(latest.at)),
          tone: bandTone(latest.total),
          trend: b.news2.map((p) => p.total),
        }
      : null,
    incomplete: b.incompleteSets,
    bands: b.bands.map((x) => ({
      label: x.label,
      short: x.to == null ? `${x.from}+` : x.from === x.to ? `${x.from}` : `${x.from}–${x.to}`,
      range:
        x.to == null
          ? `${x.from} and above`
          : x.from === x.to
            ? `${x.from}`
            : `${x.from} to ${x.to}`,
      tone: x.emergency ? ("critical" as const) : x.from >= 5 ? ("caution" as const) : undefined,
    })),
    bandSource: b.bandSource,
    weight: payload.weight,
    now: clock.format(new Date(payload.now)),
  };
}

const LOOK: Record<BedState, BedLook> = {
  occupied: "solid",
  arriving: "tint",
  free: "outline",
  cleaning: "dashed",
  reserved: "dashed",
  out: "muted",
};
/** Sample states, laid over the product's own bays-and-rooms template in a fixed pattern. */
const SAMPLE: BedState[] = [
  "occupied",
  "occupied",
  "free",
  "occupied",
  "cleaning",
  "occupied",
  "arriving",
  "free",
  "occupied",
  "reserved",
  "occupied",
  "out",
];

export function wardData() {
  const layout = baysAndRooms({ w: 30, h: 20 });
  const beds = layout.beds.map((bed, i) => ({ ...bed, state: SAMPLE[i % SAMPLE.length]! }));
  const counts = stateCounts(beds);
  const cells: BedCell[] = beds.map((bed) => {
    const meta = BED_STATES.find((s) => s.code === bed.state)!;
    return {
      id: bed.key,
      label: bed.label,
      short: meta.short,
      look: LOOK[bed.state],
      state: meta.label,
    };
  });
  return {
    cells,
    total: beds.length,
    occupied: counts.occupied,
    free: counts.free,
    segments: BED_STATES.map((s) => ({ key: s.code, label: s.label, value: counts[s.code] })),
  };
}

/* ─── Doctor's desk: Patient Three-3 through the clerking engines ───────────────────────────────────── */

const VITAL_WORDS: Record<string, [string, string?]> = {
  respiratory_rate: ["Respiratory rate", "/min"],
  spo2: ["SpO₂", "%"],
  supplemental_oxygen: ["Air or oxygen"],
  systolic_bp: ["Systolic BP", "mmHg"],
  pulse: ["Pulse", "/min"],
  consciousness: ["Consciousness"],
  temperature: ["Temperature", "°C"],
};

export function deskData() {
  const cat = CLERKING_CATALOGUE;
  const history = patientThree3();
  const linked = linkedAnswers(cat, history.complaints);
  const news2 = scoreNews2(THREE3_VITALS);
  const badges = toBadges(
    evaluateFlags(cat, {
      history,
      linked,
      patient: { ageYears: patient.ageYears, sex: patient.sex },
      settings: { outbreakMode: false },
      medicines: medicines.map((m) => ({ name: m.name, adherence: m.adherence })),
      allergies: {
        status: allergies.status,
        items: allergies.items.map((a) => ({ name: a.name, reactions: a.reactions })),
      },
      news2,
      signoff: CLERKING_SIGNOFF,
    }),
    true,
  );
  const blocks = compose({
    cat,
    header,
    history,
    linked,
    patient,
    medicines,
    allergies,
    sectionText: {},
    edited: {},
    audience: "clinical",
  });
  const vitals: Vital[] = news2.parameters.map((p) => {
    const w = VITAL_WORDS[p.parameter] ?? [p.parameter];
    return {
      key: p.parameter,
      label: w[0],
      unit: w[1],
      value: p.present && p.value != null ? String(p.value) : null,
      points: p.points,
    };
  });
  const flags: FlagItem[] = badges.map((b) => ({
    key: b.label,
    level: b.level,
    label: b.label,
    reasons: b.reasons.map((r) => r.reason),
  }));
  return {
    patient,
    who: `${patient.ageYears} y · Male`,
    news2: {
      total: news2.total,
      provisional: news2.provisional,
      single3: news2.hasSingleParameterThree,
    },
    vitals,
    flags,
    blocks: blocks.map((b) => ({ key: b.key, head: b.head, text: b.text })),
    allergies: allergies.items.map((a) => a.name),
    medicines: medicines.map((m) => m.name),
    complaints: history.complaints.length,
  };
}

/** The tone of a NEWS2 total from the monitoring chart's own signed bands (the same rule obsData uses). */
export function news2Tone(total: number): Health | undefined {
  const card = monitoringFixture("full").charts.find((c) => c.kind === "observations");
  if (!card || card.kind !== "observations") return undefined;
  const band = card.body.bands.find((x) => total >= x.from && (x.to == null || total <= x.to));
  return band?.emergency ? "critical" : band && band.from >= 5 ? "caution" : undefined;
}
export { scoreNews2 };
export const NEWS2_WORDS = VITAL_WORDS;
