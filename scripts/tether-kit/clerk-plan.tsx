/**
 * Step 10 of the clerking prototype: Plan by problem, as the real desk has it (ADR 0184,
 * components/clerking/plan). The plan's parts sit in a list on the left (where and how closely, one
 * entry per problem, the admission medicines, charts and what was talked through, the basket); the
 * chosen part is worked on beside it. A bar under the step keeps the basket, what is still to do
 * and "Mark plan done" in reach. Tests and prescriptions wait in one basket and nothing is sent
 * until it is placed.
 *
 * The engines are the real ones (lib/clerking/plan, lib/prescribing): problem cards, the NEWS2
 * observation rule, the checklist, the fingerprint, the note lines, the general formulary and the
 * words a prescription reads as. Nothing about a medicine is pre-set: the clinician chooses it and
 * types every value. The suggested care list is unsigned, so none is shown.
 */
import type { Derived, Draft } from "./clerk-data";
import type { BedCell } from "@/components/tether-kit";
import type { ChecklistId } from "@/lib/clerking/plan/checklist";
import type { PlanBasketRx, PlanDraft } from "@/lib/clerking/plan/draft";
import type { ProblemCard } from "@/lib/clerking/plan/problems";
import type { OrderFrequency, OrderPriority } from "@/lib/emr/orders";
import type { FluidPurpose } from "@/lib/prescribing/plan-rx";
import type {
  DoseUnit,
  FormularyRoute,
  RxCourse,
  RxFrequency,
} from "@/lib/prescribing/reference/formulary-types";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  CheckIcon,
  CircleAlertIcon,
  CircleIcon,
  LinkIcon,
  ListChecksIcon,
  PillIcon,
  PlusIcon,
  ShoppingBasketIcon,
  XIcon,
} from "lucide-react";

import {
  BedStrip,
  Button,
  Chip,
  Combobox,
  cx,
  Dialog,
  EmptyState,
  Field,
  IC,
  ICON,
  IconButton,
  Input,
  Notice,
  NUM,
  Tag,
  Textarea,
} from "@/components/tether-kit";
import { words } from "@/lib/clerking/impression/board";
import { problemAddressed, REASON_WORDS, statusWord } from "@/lib/clerking/plan/checklist";
import {
  DISPOSITION_WORD,
  FOLLOW_UP_WHEN,
  SENIOR_REVIEW_WORD,
  TALKED_THROUGH,
  TALKED_THROUGH_DISCHARGE,
} from "@/lib/clerking/plan/compose";
import { DISPOSITIONS, OBS_FREQUENCIES, SENIOR_REVIEW } from "@/lib/clerking/plan/draft";
import {
  dischargeCaution,
  lessOftenThanRequired,
  OBS_WORD,
  urgentBandLine,
} from "@/lib/clerking/plan/observations";
import { CHART_FREQUENCY_WORD, CHART_NAME } from "@/lib/emr/charts/rules";
import {
  ORDER_FREQUENCIES,
  ORDER_FREQUENCY_WORD,
  ORDER_PRIORITIES,
  ORDER_PRIORITY_WORD,
} from "@/lib/emr/orders";
import {
  classById,
  drugById,
  DRUGS,
  drugsInClass,
  isFluid,
  REFERENCE_TAG_WORD,
  referenceTag,
} from "@/lib/prescribing/formulary";
import {
  COURSE_WORD,
  FLUID_PURPOSES,
  FREQUENCY_WORD,
  PURPOSE_WORD,
  ROUTE_WORD,
  willRead,
} from "@/lib/prescribing/plan-rx";
import {
  DOSE_UNITS,
  RX_COURSES,
  RX_FREQUENCIES,
} from "@/lib/prescribing/reference/formulary-types";
import { ALLERGIES, MEDICINES, TEST_NAME } from "./clerk-data";

interface Props {
  d: Draft;
  x: Derived;
  set: (fn: (d: Draft) => Draft) => void;
  go: (s: "impression") => void;
}

type Part = "where" | "meds" | "more" | "basket" | `p:${string}`;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const hhmm = () => {
  const n = new Date();
  return `${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`;
};

const TEST_OPTIONS = Object.entries(TEST_NAME)
  .map(([value, label]) => ({ value, label }))
  .sort((a, b) => a.label.localeCompare(b.label));

const MED_ANSWERS = [
  { id: "continued" as const, label: "Continue" },
  { id: "held" as const, label: "Hold" },
  { id: "stopped" as const, label: "Stop" },
];

const ROW =
  "border-tk-line flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t py-2 first:border-t-0";

/* ─── Small parts ─────────────────────────────────────────────────── */

/** A titled group inside a panel: a quiet heading, what it is about beside it, tools to the right. */
function Group({
  title,
  aside,
  tools,
  children,
}: {
  title: string;
  aside?: ReactNode;
  tools?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border-tk-line flex flex-col gap-1.5 border-t pt-3 first:border-t-0 first:pt-0">
      <header className="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1">
        <h4 className="text-ui text-tk-ink m-0 font-semibold">{title}</h4>
        {aside ? <span className="text-cap text-tk-ink-3">{aside}</span> : null}
        {tools ? <span className="ml-auto flex flex-wrap items-center gap-2">{tools}</span> : null}
      </header>
      <div>{children}</div>
    </section>
  );
}

/** One choice from a few, as chips: nothing is chosen until the clinician chooses. */
function Pick<V extends string>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: readonly { id: V; label: string }[];
  value: V | undefined | null;
  onPick: (v: V) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <Chip key={o.id} selected={value === o.id} onClick={() => onPick(o.id)}>
          {o.label}
        </Chip>
      ))}
    </div>
  );
}

/** A labelled line: the question on the left, its answer beside it. */
function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-tk-line grid gap-x-4 gap-y-1.5 border-t py-2.5 first:border-t-0 first:pt-0 last:pb-0 @xl:grid-cols-[8.5rem_minmax(0,1fr)]">
      <span className="text-cap text-tk-ink-2 font-medium @xl:pt-1.5">{label}</span>
      <div className="flex min-w-0 flex-col gap-2">{children}</div>
    </div>
  );
}

/** A caution in words with its mark: ink, never a state colour, since it is about the plan. */
function Caution({ children }: { children: ReactNode }) {
  return (
    <p className="text-cap text-tk-ink m-0 flex items-start gap-1 font-medium">
      <CircleAlertIcon {...ICON} className="mt-0.5 size-3 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function Mark({ done }: { done: boolean }) {
  return done ? (
    <CheckIcon {...ICON} className="text-tk-accent mt-0.5 size-3.5 shrink-0" />
  ) : (
    <CircleIcon {...ICON} className="text-tk-ink-3 mt-0.5 size-3.5 shrink-0" />
  );
}

/** One entry in the plan's list: what it is, where it stands, and whether it is done. */
function Entry({
  active,
  done,
  eyebrow,
  title,
  note,
  onClick,
}: {
  active: boolean;
  done: boolean;
  eyebrow?: string;
  title: string;
  note: string;
  onClick: () => void;
}) {
  return (
    <li className="shrink-0 @3xl:shrink">
      <button
        type="button"
        aria-current={active ? "true" : undefined}
        onClick={onClick}
        className={cx(
          "rounded-ctl ease-tk flex w-56 items-start gap-2 border px-2 py-1.5 text-left transition-colors duration-100 motion-reduce:transition-none @3xl:w-full",
          "focus-visible:outline-tk-focus focus-visible:outline-2 focus-visible:outline-offset-1",
          active
            ? "border-tk-accent-line bg-tk-accent-tint"
            : "hover:bg-tk-sunk border-transparent",
        )}
      >
        <Mark done={done} />
        <span className="flex min-w-0 flex-col">
          {eyebrow ? (
            <span className="text-cap text-tk-ink-3 font-medium tracking-wide uppercase">
              {eyebrow}
            </span>
          ) : null}
          <span className="text-ui text-tk-ink font-semibold">{title}</span>
          <span className="text-cap text-tk-ink-2">
            {note}
            <span className="sr-only">{done ? ". Done" : ". To do"}</span>
          </span>
        </span>
      </button>
    </li>
  );
}

const slotWord = (c: ProblemCard) =>
  c.slot === "leading"
    ? "Leading diagnosis"
    : c.marker
      ? `Differential ${c.marker}`
      : "Also this visit";

/* ─── A problem ───────────────────────────────────────────────────── */

interface RxTarget {
  /** The problem it is for; absent when opened from Medicines, where the dialog asks. */
  card?: ProblemCard;
  classId?: string;
  fluids?: boolean;
}

function ProblemPanel({
  card,
  d,
  x,
  set,
  onPrescribe,
}: Props & { card: ProblemCard; onPrescribe: (t: RxTarget) => void }) {
  const plan = x.plan;
  const mine = d.plan.problems?.[card.logicalId] ?? {};
  const setMine = (patch: Partial<typeof mine>) =>
    set((o) => ({
      ...o,
      plan: {
        ...o.plan,
        problems: {
          ...o.plan.problems,
          [card.logicalId]: { ...o.plan.problems?.[card.logicalId], ...patch },
        },
      },
    }));
  const nameOf = (versionIds: readonly string[]) =>
    plan.cards
      .filter((c) => versionIds.includes(c.versionId))
      .map((c) => c.display)
      .join(", ");
  /** The problems a test is for, as logical ids: what was chosen, or every problem listing it. */
  const forIds = (o: Draft, t: string) =>
    o.testFor[t]?.length
      ? o.testFor[t]!
      : plan.cards.filter((c) => c.tests.some((z) => z.key === t)).map((c) => c.logicalId);
  const own = new Set(card.tests.map((t) => t.key));
  const extra = d.tests
    .filter((t) => !own.has(t) && plan.reasons(t).includes(card.versionId))
    .map((t) => ({ key: t, display: TEST_NAME[t] ?? t, testId: t as string | null }));
  const listed = [...card.tests.filter((t) => t.testId), ...extra];
  const offMenu = card.tests.filter((t) => !t.testId);
  const mineNow = (t: string) => d.tests.includes(t) && plan.reasons(t).includes(card.versionId);
  const inPlan = listed.filter((t) => mineNow(t.key)).length;
  const free = listed.filter((t) => !d.tests.includes(t.key));
  const a = problemAddressed(card, plan.draft, plan.record);
  const needsReason = card.mustNotMiss && !a.test && !a.treatment;

  const add = (keys: readonly string[]) =>
    set((o) => {
      const tests = [...o.tests];
      const testFor = { ...o.testFor };
      for (const t of keys) {
        const chosen = tests.includes(t);
        if (!chosen) tests.push(t);
        testFor[t] = [...new Set([...(chosen ? forIds(o, t) : []), card.logicalId])];
      }
      return { ...o, tests, testFor };
    });
  const remove = (t: string) =>
    set((o) => {
      const left = forIds(o, t).filter((id) => id !== card.logicalId);
      const testFor = { ...o.testFor };
      if (left.length) return { ...o, testFor: { ...testFor, [t]: left } };
      delete testFor[t];
      return { ...o, tests: o.tests.filter((z) => z !== t), testFor };
    });

  const inBasket = d.rx.filter((r) => r.conditionId === card.versionId);
  const placed = d.rxPlaced.filter((r) => r.conditionId === card.versionId);

  return (
    <div className="flex flex-col gap-3">
      <header className="flex flex-wrap items-start gap-x-3 gap-y-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-cap text-tk-ink-3 font-medium tracking-wide uppercase">
            {slotWord(card)}
          </span>
          <h3 className="text-title text-tk-ink m-0 font-semibold">{card.display}</h3>
        </div>
        <span className="flex flex-wrap items-center gap-2 pt-0.5">
          {card.mustNotMiss ? (
            <Tag icon={<IC.isolation {...ICON} className="size-3" />}>Must not miss</Tag>
          ) : null}
          {card.timeCritical ? (
            <span className="text-cap text-tk-ink-3 inline-flex items-center gap-1">
              <IC.time {...ICON} className="size-3" />
              Time-critical
            </span>
          ) : null}
        </span>
      </header>

      <Group
        title="Tests"
        aside={
          listed.length ? (
            <span className={NUM}>{`${inPlan} of ${listed.length} in the plan`}</span>
          ) : (
            "None chosen"
          )
        }
        tools={
          free.length > 1 ? (
            <Button
              size="s"
              icon={<PlusIcon {...ICON} className="size-3.5" />}
              onClick={() => add(free.map((t) => t.key))}
            >
              {`Add all ${free.length}`}
            </Button>
          ) : null
        }
      >
        {listed.length ? (
          <ul className="m-0 flex list-none flex-col p-0">
            {listed.map((t) => {
              const order = d.orders[t.key];
              const chosen = d.tests.includes(t.key);
              const here = mineNow(t.key);
              const others = nameOf(plan.reasons(t.key).filter((id) => id !== card.versionId));
              const also = plan.cards
                .filter((c) => c.versionId !== card.versionId)
                .filter((c) => c.tests.some((z) => z.key === t.key))
                .map((c) => c.display)
                .join(", ");
              const priority = d.priority[t.key] ?? "routine";
              return (
                <li key={t.key} className={cx(ROW, "min-h-11")}>
                  <span className="flex min-w-48 flex-1 flex-col">
                    <span className="text-ui text-tk-ink">{t.display}</span>
                    <span className="text-cap text-tk-ink-3">
                      {chosen && !here
                        ? `${order ? "Ordered" : "In the basket"} for ${others}`
                        : here && others
                          ? `Also for ${others}`
                          : also
                            ? `Would also help decide ${also}`
                            : own.has(t.key)
                              ? "Listed by this diagnosis’s signed profile"
                              : "Added from the test menu"}
                    </span>
                  </span>
                  {chosen && !here ? (
                    <Button
                      size="s"
                      icon={<LinkIcon {...ICON} className="size-3.5" />}
                      onClick={() => add([t.key])}
                    >
                      Link to this
                    </Button>
                  ) : order ? (
                    <span className="flex flex-col items-start gap-1 @xl:items-end">
                      <Tag state="done" icon={<CheckIcon {...ICON} className="size-3" />}>
                        {`Ordered ${order.at}`}
                      </Tag>
                      <span className="text-cap text-tk-ink-3">
                        {`${ORDER_PRIORITY_WORD[order.priority]}${
                          order.frequency
                            ? `, ${ORDER_FREQUENCY_WORD[order.frequency].toLowerCase()}`
                            : ""
                        } · sample not taken yet · no result yet`}
                      </span>
                    </span>
                  ) : here ? (
                    <span className="flex items-center gap-2">
                      <Tag state="doing">In the basket</Tag>
                      <Button size="s" tone="ghost" onClick={() => remove(t.key)}>
                        Remove
                      </Button>
                    </span>
                  ) : (
                    <Button
                      size="s"
                      icon={<PlusIcon {...ICON} className="size-3.5" />}
                      onClick={() => add([t.key])}
                    >
                      Add
                    </Button>
                  )}
                  {here && !order ? (
                    <div className="flex basis-full flex-wrap items-center gap-x-4 gap-y-1.5 pb-1">
                      <Pick
                        label={`Priority for ${t.display}`}
                        options={ORDER_PRIORITIES.map((id) => ({
                          id,
                          label: ORDER_PRIORITY_WORD[id],
                        }))}
                        value={priority}
                        onPick={(v: OrderPriority) =>
                          set((o) => ({ ...o, priority: { ...o.priority, [t.key]: v } }))
                        }
                      />
                      {priority === "routine" ? (
                        <Pick
                          label={`How often for ${t.display}`}
                          options={ORDER_FREQUENCIES.map((id) => ({
                            id,
                            label: ORDER_FREQUENCY_WORD[id],
                          }))}
                          value={d.freq[t.key] ?? "once"}
                          onPick={(v: OrderFrequency) =>
                            set((o) => ({ ...o, freq: { ...o.freq, [t.key]: v } }))
                          }
                        />
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-cap text-tk-ink-3 m-0">
            No signed profile lists a deciding test on this hospital’s menu for this diagnosis.
          </p>
        )}
        {offMenu.length ? (
          <p className="text-cap text-tk-ink-3 m-0 pt-1.5">
            {`Its profile also lists, not on this hospital’s test menu: ${offMenu
              .map((t) => t.display)
              .join(", ")}.`}
          </p>
        ) : null}
        <div className="pt-2 @xl:max-w-sm">
          <Combobox
            aria-label={`Add another test for ${card.display}`}
            options={TEST_OPTIONS.filter((o) => !listed.some((t) => t.key === o.value))}
            value={null}
            onChange={(v) => {
              if (v) add([v]);
            }}
            placeholder="Add another test from the menu"
            empty="No test by that name on the menu"
          />
        </div>
      </Group>

      <Group
        title="Treatment"
        aside={
          inBasket.length + placed.filter((r) => !r.cancelled).length
            ? plural(inBasket.length + placed.filter((r) => !r.cancelled).length, "prescription")
            : "Nothing prescribed"
        }
        tools={
          <>
            <Button size="s" onClick={() => onPrescribe({ card, fluids: true })}>
              IV fluids
            </Button>
            <Button
              size="s"
              icon={<PillIcon {...ICON} className="size-3.5" />}
              onClick={() => onPrescribe({ card })}
            >
              Prescribe
            </Button>
          </>
        }
      >
        {inBasket.length + placed.length ? (
          <ul className="m-0 flex list-none flex-col p-0">
            {placed.map((r) => (
              <li key={r.clientKey} className={ROW}>
                <span
                  className={cx(
                    "text-ui min-w-48 flex-1",
                    r.cancelled ? "text-tk-ink-3 line-through" : "text-tk-ink",
                  )}
                >
                  {r.display}
                </span>
                {r.cancelled ? (
                  <Tag>Cancelled</Tag>
                ) : (
                  <span className="flex items-center gap-2">
                    <Tag state="done" icon={<CheckIcon {...ICON} className="size-3" />}>
                      {`Prescribed ${r.at}`}
                    </Tag>
                    <Button
                      size="s"
                      tone="ghost"
                      onClick={() =>
                        set((o) => ({
                          ...o,
                          rxPlaced: o.rxPlaced.map((z) =>
                            z.clientKey === r.clientKey ? { ...z, cancelled: true } : z,
                          ),
                        }))
                      }
                    >
                      Cancel
                    </Button>
                  </span>
                )}
              </li>
            ))}
            {inBasket.map((r) => (
              <li key={r.clientKey} className={ROW}>
                <span className="text-ui text-tk-ink min-w-48 flex-1">{r.display}</span>
                <span className="flex items-center gap-2">
                  <Tag state="doing">In the basket</Tag>
                  <Button
                    size="s"
                    tone="ghost"
                    onClick={() =>
                      set((o) => ({ ...o, rx: o.rx.filter((z) => z.clientKey !== r.clientKey) }))
                    }
                  >
                    Remove
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {card.classes.length ? (
          <div className="rounded-card bg-tk-sunk mt-1.5 flex flex-col gap-1.5 px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-cap text-tk-ink-2 font-medium">
                Classes linked to this diagnosis
              </span>
              <Tag>Draft map, not CSO-signed</Tag>
            </div>
            <div role="group" aria-label="Treatment classes" className="flex flex-wrap gap-1.5">
              {card.classes.map((id) => (
                <Chip key={id} selected={false} onClick={() => onPrescribe({ card, classId: id })}>
                  {classById(id)?.name ?? id}
                </Chip>
              ))}
            </div>
            <span className="text-cap text-tk-ink-3">
              A class opens its medicines to choose from. MedSync never chooses one.
            </span>
          </div>
        ) : inBasket.length + placed.length ? null : (
          <p className="text-cap text-tk-ink-3 m-0">
            No treatment class is mapped to this diagnosis. Prescribe from the whole formulary.
          </p>
        )}
      </Group>

      {needsReason ? (
        <Field
          label="No test and no treatment for a must-not-miss: why?"
          hint={
            words(mine.mnmReason ?? "") < REASON_WORDS
              ? "A reason of three words or more; it goes into the note."
              : undefined
          }
        >
          {(f) => (
            <Input
              {...f}
              value={mine.mnmReason ?? ""}
              maxLength={1000}
              onChange={(e) => setMine({ mnmReason: e.target.value })}
            />
          )}
        </Field>
      ) : null}

      <Field label="Plan for this problem, in your words" optional>
        {(f) => (
          <Textarea
            {...f}
            rows={2}
            value={mine.note ?? ""}
            maxLength={4000}
            onChange={(e) => setMine({ note: e.target.value })}
          />
        )}
      </Field>
    </div>
  );
}

/* ─── Prescribing: the clinician chooses and types everything ─────── */

const num = (s: string) => {
  const n = Number(s);
  return s.trim() && Number.isFinite(n) && n > 0 ? n : null;
};

function RxDialog({
  target,
  cards,
  d,
  onClose,
  onAdd,
}: {
  target: RxTarget;
  cards: readonly ProblemCard[];
  d: Draft;
  onClose: () => void;
  onAdd: (rx: PlanBasketRx) => void;
}) {
  const { classId, fluids } = target;
  const [card, setCard] = useState<ProblemCard | null>(
    target.card ?? (cards.length === 1 ? cards[0]! : null),
  );
  const [whole, setWhole] = useState(false);
  const [drugId, setDrugId] = useState<string | null>(null);
  const [dose, setDose] = useState("");
  const [unit, setUnit] = useState<DoseUnit | null>(null);
  const [route, setRoute] = useState<FormularyRoute | null>(null);
  const [frequency, setFrequency] = useState<RxFrequency | null>(null);
  const [prn, setPrn] = useState(false);
  const [course, setCourse] = useState<RxCourse | null>(null);
  const [start, setStart] = useState<"now" | "next_round">("now");
  const [note, setNote] = useState("");
  const [purpose, setPurpose] = useState<FluidPurpose | null>(null);
  const [volume, setVolume] = useState("");
  const [over, setOver] = useState("");
  const [delivery, setDelivery] = useState<"pump" | "gravity" | null>(null);
  const [drops, setDrops] = useState<20 | 60 | null>(null);
  const [warmed, setWarmed] = useState(false);

  const pool = fluids
    ? DRUGS.filter(isFluid)
    : classId && !whole
      ? drugsInClass(classId)
      : DRUGS.filter((z) => !isFluid(z));
  const drug = drugId ? drugById(drugId) : undefined;
  const fluid = !!drug && isFluid(drug);
  const pick = (id: string | null) => {
    setDrugId(id);
    const z = id ? drugById(id) : undefined;
    setRoute(z && z.routes.length === 1 ? z.routes[0]! : null);
  };

  const missing = !card
    ? ["the problem it is for"]
    : !drug
      ? ["a medicine"]
      : fluid
        ? [
            purpose ? null : "what it is for",
            num(volume) ? null : "the volume",
            num(over) ? null : "over how long",
            delivery ? null : "how it is given",
            delivery === "gravity" && !drops ? "the giving set" : null,
          ].filter((z): z is string => !!z)
        : [
            num(dose) ? null : "the dose",
            unit ? null : "the unit",
            route ? null : "the route",
            frequency ? null : "how often",
          ].filter((z): z is string => !!z);

  const rx: PlanBasketRx | null =
    drug && card && !missing.length
      ? (() => {
          const base = {
            clientKey: `rx:${drug.id}:${d.rx.length + d.rxPlaced.length + 1}`,
            drugId: drug.id,
            conditionId: card.versionId,
            regimenId: null,
            strength: null,
            method: null,
            infusionOver: null,
            diluent: null,
            prn: fluid ? false : prn,
            course: fluid ? null : course,
            start,
            note: note.trim() || null,
            answers: [],
            witness: null,
            weightAt: null,
            typedDose: null,
            drugName: drug.generic,
            problemLogicalId: card.logicalId,
          };
          const line = fluid
            ? {
                ...base,
                kind: "fluid" as const,
                doseNum: num(volume),
                unit: "mL" as const,
                route: drug.routes[0] ?? ("iv" as const),
                frequency: "stat" as const,
                fluid: {
                  purpose: purpose!,
                  volumeMl: num(volume)!,
                  overMinutes: Math.round(num(over)!),
                  delivery: delivery!,
                  dropsPerMl: delivery === "gravity" ? drops : null,
                  warmed,
                },
              }
            : {
                ...base,
                kind: "drug" as const,
                doseNum: num(dose),
                unit: unit!,
                route: route!,
                frequency: frequency!,
                fluid: null,
              };
          const display = willRead(line, drug) + (line.note ? `. ${line.note}` : "");
          return { ...line, display };
        })()
      : null;

  return (
    <Dialog
      open
      onClose={onClose}
      size="wide"
      title={fluids ? "Prescribe IV fluids" : "Prescribe a medicine"}
      description={`${card ? `For ${card.display}. ` : ""}You choose the medicine and type every value: nothing is pre-set.`}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            tone="primary"
            disabledReason={missing.length ? `Still needed: ${missing.join(", ")}` : undefined}
            onClick={() => {
              if (rx) onAdd(rx);
            }}
          >
            Add to basket
          </Button>
        </>
      }
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="flex min-w-0 flex-col gap-3">
          {target.card ? null : (
            <Line label="For which problem">
              <Pick
                label="The problem the prescription is for"
                options={cards.map((c) => ({ id: c.logicalId, label: c.display }))}
                value={card?.logicalId}
                onPick={(id) => setCard(cards.find((c) => c.logicalId === id) ?? null)}
              />
            </Line>
          )}
          <Field
            label={fluids ? "Fluid" : "Medicine"}
            hint={
              classId && !fluids && !whole
                ? `From ${classById(classId)?.name ?? "the class"} (draft map, not CSO-signed).`
                : "From the general formulary, by generic name."
            }
          >
            {() => (
              <Combobox
                aria-label={fluids ? "Fluid" : "Medicine"}
                options={pool.map((z) => ({
                  value: z.id,
                  label: z.generic,
                  hint: classById(z.class)?.name,
                }))}
                value={drugId}
                onChange={pick}
                clearLabel="Clear the medicine"
                placeholder={fluids ? "Choose a fluid" : "Search by generic name"}
                empty="Nothing by that name in the formulary"
              />
            )}
          </Field>
          {classId && !fluids ? (
            <div>
              <Chip
                selected={whole}
                onClick={() => {
                  setWhole(!whole);
                  pick(null);
                }}
              >
                Search the whole formulary
              </Chip>
            </div>
          ) : null}

          {drug && fluid ? (
            <>
              <Line label="What for">
                <Pick
                  label="What the fluid is for"
                  options={FLUID_PURPOSES.map((id) => ({ id, label: PURPOSE_WORD[id] }))}
                  value={purpose}
                  onPick={setPurpose}
                />
              </Line>
              <Line label="Volume and time">
                <div className="flex flex-wrap gap-3">
                  <Field label="Volume">
                    {(f) => (
                      <Input
                        {...f}
                        className="w-32"
                        inputMode="decimal"
                        unit="mL"
                        value={volume}
                        onChange={(e) => setVolume(e.target.value)}
                      />
                    )}
                  </Field>
                  <Field label="Over">
                    {(f) => (
                      <Input
                        {...f}
                        className="w-32"
                        inputMode="numeric"
                        unit="min"
                        value={over}
                        onChange={(e) => setOver(e.target.value)}
                      />
                    )}
                  </Field>
                </div>
              </Line>
              <Line label="How it is given">
                <Pick
                  label="How the fluid is given"
                  options={[
                    { id: "pump" as const, label: "Infusion pump" },
                    { id: "gravity" as const, label: "Gravity drip" },
                  ]}
                  value={delivery}
                  onPick={setDelivery}
                />
                {delivery === "gravity" ? (
                  <Pick
                    label="Giving set"
                    options={[
                      { id: "20" as const, label: "20-drop set" },
                      { id: "60" as const, label: "60-drop set" },
                    ]}
                    value={drops ? (String(drops) as "20" | "60") : null}
                    onPick={(v) => setDrops(v === "20" ? 20 : 60)}
                  />
                ) : null}
                <div>
                  <Chip selected={warmed} onClick={() => setWarmed(!warmed)}>
                    Warmed
                  </Chip>
                </div>
              </Line>
            </>
          ) : drug ? (
            <>
              <Line label="Dose">
                <div className="flex flex-wrap items-end gap-3">
                  <Field label="Amount">
                    {(f) => (
                      <Input
                        {...f}
                        className="w-28"
                        inputMode="decimal"
                        value={dose}
                        onChange={(e) => setDose(e.target.value)}
                      />
                    )}
                  </Field>
                  <Pick
                    label="Unit"
                    options={DOSE_UNITS.map((id) => ({ id, label: id }))}
                    value={unit}
                    onPick={setUnit}
                  />
                </div>
              </Line>
              <Line label="Route">
                <Pick
                  label="Route"
                  options={drug.routes.map((id) => ({ id, label: cap(ROUTE_WORD[id] ?? id) }))}
                  value={route}
                  onPick={setRoute}
                />
              </Line>
              <Line label="How often">
                <Pick
                  label="How often"
                  options={RX_FREQUENCIES.map((id) => ({ id, label: FREQUENCY_WORD[id] }))}
                  value={frequency}
                  onPick={setFrequency}
                />
                <div>
                  <Chip selected={prn} onClick={() => setPrn(!prn)}>
                    As needed
                  </Chip>
                </div>
              </Line>
              <Line label="For how long">
                <Pick
                  label="For how long"
                  options={RX_COURSES.map((id) => ({ id, label: COURSE_WORD[id] }))}
                  value={course}
                  onPick={(v) => setCourse(course === v ? null : v)}
                />
              </Line>
            </>
          ) : null}
          {drug ? (
            <>
              <Line label="Start">
                <Pick
                  label="Start"
                  options={[
                    { id: "now" as const, label: "Give now" },
                    { id: "next_round" as const, label: "From the next drug round" },
                  ]}
                  value={start}
                  onPick={setStart}
                />
              </Line>
              <Field label="Note to the nurse" optional>
                {(f) => (
                  <Input
                    {...f}
                    value={note}
                    maxLength={500}
                    onChange={(e) => setNote(e.target.value)}
                  />
                )}
              </Field>
            </>
          ) : null}
        </div>

        <aside
          aria-label="Before you add"
          className="rounded-card bg-tk-sunk flex flex-col gap-3 self-start p-3"
        >
          <div className="flex flex-col">
            <span className="text-cap text-tk-ink-2 font-medium">It will read</span>
            <span className="text-ui text-tk-ink">
              {rx ? rx.display : `Not complete yet: ${missing.join(", ")}.`}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-cap text-tk-ink-2 font-medium">Allergies on record</span>
            <span className="text-ui text-tk-ink">
              {ALLERGIES.items.length
                ? ALLERGIES.items.map((z) => z.name).join(", ")
                : "None recorded"}
            </span>
            <span className="text-cap text-tk-ink-3">
              {d.allergiesConfirmed ? "Confirmed at this visit" : "Not confirmed at this visit"}
            </span>
          </div>
          {drug ? (
            <div className="flex flex-col">
              <span className="text-cap text-tk-ink-2 font-medium">Dose reference</span>
              <span className="text-ui text-tk-ink">
                {REFERENCE_TAG_WORD[referenceTag(drug.dose)]}
              </span>
              <span className="text-cap text-tk-ink-3">
                No dose is offered here, whatever the reference.
              </span>
            </div>
          ) : null}
          <Notice>
            The real desk checks allergy, kidney function, weight and interactions before a medicine
            is added. Those checks do not run in this preview.
          </Notice>
        </aside>
      </div>
    </Dialog>
  );
}

/* ─── The ward board, where the hospital has one ──────────────────── */

type BedState = "occupied" | "free" | "cleaning" | "reserved";
const BED_LOOK: Record<BedState, { look: BedCell["look"]; short: string; state: string }> = {
  occupied: { look: "solid", short: "In use", state: "Occupied" },
  free: { look: "outline", short: "Free", state: "Free" },
  cleaning: { look: "dashed", short: "Clean", state: "Being cleaned" },
  reserved: { look: "tint", short: "Held", state: "Reserved" },
};
/** Sample wards and beds: invented for the preview, no real ward or patient. */
const SAMPLE_WARDS: { id: string; name: string; beds: BedState[] }[] = [
  {
    id: "sample-ward-a",
    name: "Sample ward A",
    beds: ["occupied", "occupied", "free", "occupied", "cleaning", "occupied", "free", "reserved"],
  },
  {
    id: "sample-ward-b",
    name: "Sample ward B",
    beds: ["occupied", "occupied", "occupied", "occupied", "occupied", "reserved"],
  },
  {
    id: "sample-ward-c",
    name: "Sample ward C",
    beds: ["free", "free", "occupied", "cleaning", "occupied", "free", "occupied", "occupied"],
  },
];
const freeIn = (beds: readonly BedState[]) => beds.filter((b) => b === "free").length;

/**
 * Admit: where the hospital has published a ward board, the wards with their free beds and the
 * chosen ward's beds as they stand; where it has none, the ward is typed. The plan records the
 * ward, not a bed: the ward gives the bed.
 */
function WardBoard({
  has,
  setHas,
  ward,
  onWard,
}: {
  has: boolean;
  setHas: (on: boolean) => void;
  ward: PlanDraft["disposition"];
  onWard: (name: string, id?: string) => void;
}) {
  const chosen = SAMPLE_WARDS.find((w) => w.id === ward?.wardId);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-cap text-tk-ink-2 font-medium">Ward</span>
        <span className="ml-auto flex flex-wrap items-center gap-1.5">
          <span className="text-cap text-tk-ink-3">Sample hospital:</span>
          <Pick
            label="Whether the sample hospital has a ward board"
            options={[
              { id: "yes" as const, label: "Has a ward board" },
              { id: "no" as const, label: "No ward board" },
            ]}
            value={has ? "yes" : "no"}
            onPick={(v) => {
              setHas(v === "yes");
              onWard("");
            }}
          />
        </span>
      </div>
      {has ? (
        <div className="rounded-card bg-tk-sunk flex flex-col gap-2.5 p-3">
          <div role="group" aria-label="Ward" className="flex flex-wrap gap-1.5">
            {SAMPLE_WARDS.map((w) => {
              const free = freeIn(w.beds);
              return (
                <Chip
                  key={w.id}
                  selected={chosen?.id === w.id}
                  onClick={() => onWard(w.name, w.id)}
                >
                  {`${w.name} · ${free ? `${free} free of ${w.beds.length}` : `full, ${w.beds.length} beds`}`}
                </Chip>
              );
            })}
          </div>
          {chosen ? (
            <>
              <BedStrip
                label={`Beds on ${chosen.name}`}
                beds={chosen.beds.map((b, i) => ({
                  id: `${chosen.id}:${i}`,
                  label: String(i + 1),
                  ...BED_LOOK[b],
                }))}
              />
              <p className="text-cap text-tk-ink-2 m-0">
                {(Object.keys(BED_LOOK) as BedState[])
                  .map(
                    (k) =>
                      `${chosen.beds.filter((b) => b === k).length} ${BED_LOOK[k].state.toLowerCase()}`,
                  )
                  .join(" · ")}
              </p>
              {freeIn(chosen.beds) ? null : (
                <Caution>
                  No free bed on this ward now. The plan can still name it; the ward gives the bed.
                </Caution>
              )}
            </>
          ) : (
            <p className="text-cap text-tk-ink-3 m-0">Choose a ward to see its beds.</p>
          )}
          <Notice>
            Sample wards and beds, invented for this preview. The plan records the ward; the ward
            gives the bed.
          </Notice>
        </div>
      ) : (
        <Field label="Ward name" hint="This hospital has no ward board, so the ward is typed.">
          {(f) => (
            <Input
              {...f}
              className="@xl:max-w-sm"
              value={ward?.ward ?? ""}
              maxLength={120}
              onChange={(e) => onWard(e.target.value)}
            />
          )}
        </Field>
      )}
    </div>
  );
}

/* ─── The step ────────────────────────────────────────────────────── */

export function PlanStep(props: Props) {
  const { d, x, set, go } = props;
  const plan = x.plan;
  const p = d.plan;
  const [picked, setPicked] = useState<Part>("where");
  const [rxFor, setRxFor] = useState<RxTarget | null>(null);
  const [checking, setChecking] = useState(false);
  /* Sample switch: a hospital with a published ward board, or one without. */
  const [hasBoard, setHasBoard] = useState(true);
  const setPlan = (fn: (p: PlanDraft) => PlanDraft) => set((o) => ({ ...o, plan: fn(o.plan) }));

  /* A problem taken off the board cannot stay open. */
  const part: Part =
    picked.startsWith("p:") && !plan.cards.some((c) => `p:${c.logicalId}` === picked)
      ? "where"
      : picked;
  const card = plan.cards.find((c) => `p:${c.logicalId}` === part);

  const n = x.news
    ? {
        total: x.news.total,
        singleThree: x.news.hasSingleParameterThree,
        provisional: x.news.provisional,
      }
    : null;
  const req = x.required;
  const lessOften = lessOftenThanRequired(p.observations?.frequency, req);
  const band = urgentBandLine(n);
  const discharge = p.disposition?.kind === "discharge";
  const orders = plan.draft.basket?.orders ?? [];
  const waiting = orders.length + d.rx.length;
  const forWhom = (ids: readonly string[]) =>
    plan.cards
      .filter((c) => ids.includes(c.versionId))
      .map((c) => c.display)
      .join(", ") || "a problem no longer on the visit";
  const place = () =>
    set((o) => {
      const at = hhmm();
      const placed = { ...o.orders };
      for (const t of o.tests)
        if (!placed[t]) {
          const priority = o.priority[t] ?? "routine";
          placed[t] = {
            priority,
            frequency: priority === "routine" ? (o.freq[t] ?? "once") : null,
            at,
          };
        }
      return {
        ...o,
        orders: placed,
        rx: [],
        rxPlaced: [...o.rxPlaced, ...o.rx.map((r) => ({ ...r, at }))],
      };
    });
  const placeWord = `Place ${[
    orders.length ? plural(orders.length, "test") : null,
    d.rx.length ? plural(d.rx.length, "prescription") : null,
  ]
    .filter(Boolean)
    .join(" and ")}`;
  const talked = discharge ? [...TALKED_THROUGH, ...TALKED_THROUGH_DISCHARGE] : TALKED_THROUGH;
  const status = plan.status;
  const todo = plan.checklist.filter((i) => !i.done);
  const fluid = plan.willOpen.some((c) => c.kind === "fluid_balance");
  const decided = MEDICINES.filter((m) => d.meds[m.name]).length;
  const rxAll: (PlanBasketRx & { at?: string; cancelled?: boolean })[] = [...d.rxPlaced, ...d.rx];
  const noProblem = plan.cards.length
    ? undefined
    : "Add a diagnosis in Impression first: a prescription is for a problem";
  const whereSet = [
    plan.checklist.find((i) => i.id === "disposition")?.done,
    plan.checklist.find((i) => i.id === "observations")?.done,
    !!p.seniorReview,
  ].filter(Boolean).length;
  const talkedCount = talked.filter((t) => p.talkedThrough?.[t.id]).length;

  /** Where a checklist line is answered. */
  const partOf = (id: ChecklistId): Part => {
    if (id === "medicines") return "meds";
    if (id === "basket") return "basket";
    if (id === "follow_up") return "more";
    if (id === "leading") {
      const lead = plan.cards.find((c) => c.slot === "leading");
      return lead ? `p:${lead.logicalId}` : "where";
    }
    if (id === "must_not_miss") {
      const open = plan.cards.find((c) => {
        if (!c.mustNotMiss) return false;
        const a = problemAddressed(c, plan.draft, plan.record);
        return !(
          a.test ||
          a.treatment ||
          words(p.problems?.[c.logicalId]?.mnmReason ?? "") >= REASON_WORDS
        );
      });
      return open ? `p:${open.logicalId}` : "where";
    }
    return "where";
  };

  return (
    <>
      <div className="@container">
        <div className="grid items-start gap-x-4 gap-y-3 @3xl:grid-cols-[15rem_minmax(0,1fr)]">
          <nav aria-label="Parts of the plan" className="min-w-0 @3xl:sticky @3xl:top-0">
            <ul className="m-0 flex list-none gap-1 overflow-x-auto p-0 pb-1 @3xl:flex-col @3xl:overflow-visible @3xl:pb-0">
              <Entry
                active={part === "where"}
                done={whereSet === 3}
                title="Where, and how closely"
                note={
                  p.disposition
                    ? `${DISPOSITION_WORD[p.disposition.kind]} · ${whereSet} of 3 set`
                    : `${whereSet} of 3 set`
                }
                onClick={() => setPicked("where")}
              />
              {plan.cards.map((c) => {
                const a = problemAddressed(c, plan.draft, plan.record);
                const tests = d.tests.filter((t) => plan.reasons(t).includes(c.versionId)).length;
                const rx =
                  d.rx.filter((r) => r.conditionId === c.versionId).length +
                  d.rxPlaced.filter((r) => !r.cancelled && r.conditionId === c.versionId).length;
                const reasoned = words(p.problems?.[c.logicalId]?.mnmReason ?? "") >= REASON_WORDS;
                return (
                  <Entry
                    key={c.logicalId}
                    active={part === `p:${c.logicalId}`}
                    done={a.test || a.treatment || (c.mustNotMiss && reasoned)}
                    eyebrow={`${slotWord(c)}${c.mustNotMiss ? " · must not miss" : ""}`}
                    title={c.display}
                    note={
                      tests + rx
                        ? [
                            tests ? plural(tests, "test") : null,
                            rx ? plural(rx, "prescription") : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : reasoned
                          ? "No test or treatment, with a reason"
                          : "Nothing planned yet"
                    }
                    onClick={() => setPicked(`p:${c.logicalId}`)}
                  />
                );
              })}
              <Entry
                active={part === "meds"}
                done={decided === MEDICINES.length}
                title="Medicines"
                note={
                  MEDICINES.length
                    ? `${decided} of ${MEDICINES.length} decided · ${rxAll.filter((r) => !r.cancelled).length} prescribed`
                    : "None in the history"
                }
                onClick={() => setPicked("meds")}
              />
              <Entry
                active={part === "more"}
                done={talkedCount > 0 && (!discharge || !!p.followUp?.when)}
                title="Charts and what was said"
                note={`${plural(plan.willOpen.length, "chart")} · ${talkedCount} talked through`}
                onClick={() => setPicked("more")}
              />
              <Entry
                active={part === "basket"}
                done={waiting === 0}
                title="Basket"
                note={waiting ? `${waiting} waiting to be placed` : "Empty"}
                onClick={() => setPicked("basket")}
              />
            </ul>
          </nav>

          <div className="min-w-0">
            {part === "where" ? (
              <div className="flex flex-col gap-3">
                <h3 className="text-title text-tk-ink m-0 font-semibold">Where, and how closely</h3>
                <div>
                  <Line label="Disposition">
                    <Pick
                      label="Disposition"
                      options={DISPOSITIONS.map((id) => ({ id, label: DISPOSITION_WORD[id] }))}
                      value={p.disposition?.kind}
                      onPick={(kind) => setPlan((o) => ({ ...o, disposition: { kind } }))}
                    />
                    {p.disposition?.kind === "admit" ? (
                      <WardBoard
                        has={hasBoard}
                        setHas={setHasBoard}
                        ward={p.disposition}
                        onWard={(ward, wardId) =>
                          setPlan((o) => ({
                            ...o,
                            disposition: { kind: "admit", ward, ...(wardId ? { wardId } : {}) },
                          }))
                        }
                      />
                    ) : null}
                    {p.disposition?.kind === "refer" ? (
                      <Field label="Refer to">
                        {(f) => (
                          <Input
                            {...f}
                            className="@xl:max-w-sm"
                            value={p.disposition?.referTo ?? ""}
                            maxLength={200}
                            onChange={(e) =>
                              setPlan((o) => ({
                                ...o,
                                disposition: { kind: "refer", referTo: e.target.value },
                              }))
                            }
                          />
                        )}
                      </Field>
                    ) : null}
                    {discharge && dischargeCaution(n) ? (
                      <Caution>
                        {`NEWS2 ${n!.total} at the last set: discharging is a caution.`}
                      </Caution>
                    ) : null}
                  </Line>
                  <Line label="Observations">
                    <Pick
                      label="Observations"
                      options={OBS_FREQUENCIES.map((id) => ({ id, label: OBS_WORD[id] }))}
                      value={p.observations?.frequency}
                      onPick={(frequency) =>
                        setPlan((o) => ({ ...o, observations: { ...o.observations, frequency } }))
                      }
                    />
                    <p className="text-cap text-tk-ink-3 m-0">
                      {n && req
                        ? `NEWS2 ${n.total}${n.provisional ? " (some inputs missing)" : ""}${
                            x.newsFrom === "triage" ? ", from the triage set" : ""
                          }: at least ${OBS_WORD[req.frequency].toLowerCase()}.${
                            band ? ` ${band.text} (RCP 2017).` : ""
                          }`
                        : "No NEWS2 at this visit yet."}
                    </p>
                    {lessOften ? (
                      <Field
                        label={`Less often than NEWS2 calls for (${OBS_WORD[req!.frequency].toLowerCase()}): why?`}
                        hint={
                          words(p.observations?.reason ?? "") < REASON_WORDS
                            ? "A reason of three words or more; it goes into the note."
                            : undefined
                        }
                      >
                        {(f) => (
                          <Input
                            {...f}
                            value={p.observations?.reason ?? ""}
                            maxLength={500}
                            onChange={(e) =>
                              setPlan((o) => ({
                                ...o,
                                observations: {
                                  frequency: o.observations!.frequency,
                                  reason: e.target.value,
                                },
                              }))
                            }
                          />
                        )}
                      </Field>
                    ) : null}
                  </Line>
                  <Line label="Senior review">
                    <Pick
                      label="Senior review"
                      options={SENIOR_REVIEW.map((id) => ({
                        id,
                        label: cap(SENIOR_REVIEW_WORD[id]),
                      }))}
                      value={p.seniorReview}
                      onPick={(seniorReview) => setPlan((o) => ({ ...o, seniorReview }))}
                    />
                  </Line>
                </div>
                {plan.cards.length ? null : (
                  <EmptyState
                    title="No problems yet"
                    body="Add the leading diagnosis in Impression first: the plan is made problem by problem."
                    action={
                      <Button size="s" onClick={() => go("impression")}>
                        Go to Impression
                      </Button>
                    }
                  />
                )}
              </div>
            ) : card ? (
              <ProblemPanel key={card.logicalId} {...props} card={card} onPrescribe={setRxFor} />
            ) : part === "meds" ? (
              <div className="flex flex-col gap-3">
                <h3 className="text-title text-tk-ink m-0 font-semibold">Medicines</h3>
                <h4 className="text-ui text-tk-ink m-0 font-semibold">On admission</h4>
                <p className="text-cap text-tk-ink-3 m-0">
                  What the patient already takes, from the history. Each needs a decision before
                  signing.
                </p>
                {MEDICINES.length ? (
                  <ul className="m-0 flex list-none flex-col p-0">
                    {MEDICINES.map((m) => {
                      const mine = d.meds[m.name];
                      return (
                        <li key={m.name} className={cx(ROW, "min-h-11")}>
                          <span className="flex min-w-40 flex-1 flex-col">
                            <span className="text-ui text-tk-ink font-semibold">{m.name}</span>
                            {mine ? null : (
                              <span className="text-cap text-tk-ink-3">No decision yet</span>
                            )}
                          </span>
                          <Pick
                            label={`Decision for ${m.name}`}
                            options={MED_ANSWERS}
                            value={mine?.answer}
                            onPick={(answer) =>
                              set((o) => ({
                                ...o,
                                meds: { ...o.meds, [m.name]: { ...o.meds[m.name], answer } },
                              }))
                            }
                          />
                          {mine && mine.answer !== "continued" ? (
                            <div className="basis-full pb-1">
                              <Field
                                label={`Why ${mine.answer === "held" ? "hold" : "stop"} it?`}
                                hint="It goes into the note."
                                optional
                              >
                                {(f) => (
                                  <Input
                                    {...f}
                                    className="@xl:max-w-md"
                                    value={mine.reason ?? ""}
                                    maxLength={300}
                                    onChange={(e) =>
                                      set((o) => ({
                                        ...o,
                                        meds: {
                                          ...o.meds,
                                          [m.name]: { ...o.meds[m.name]!, reason: e.target.value },
                                        },
                                      }))
                                    }
                                  />
                                )}
                              </Field>
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-ui text-tk-ink-2 m-0">No medicine recorded in the history.</p>
                )}
                <Group
                  title="Prescribed at this visit"
                  aside={
                    rxAll.length ? plural(rxAll.length, "prescription") : "Nothing prescribed yet"
                  }
                  tools={
                    <>
                      <Button
                        size="s"
                        disabledReason={noProblem}
                        onClick={() => setRxFor({ fluids: true })}
                      >
                        IV fluids
                      </Button>
                      <Button
                        size="s"
                        tone="primary"
                        icon={<PillIcon {...ICON} className="size-3.5" />}
                        disabledReason={noProblem}
                        onClick={() => setRxFor({})}
                      >
                        Prescribe
                      </Button>
                    </>
                  }
                >
                  {rxAll.length ? (
                    <ul className="m-0 flex list-none flex-col p-0">
                      {rxAll.map((r) => (
                        <li key={r.clientKey} className={ROW}>
                          <span className="flex min-w-48 flex-1 flex-col">
                            <span
                              className={cx(
                                "text-ui",
                                r.cancelled ? "text-tk-ink-3 line-through" : "text-tk-ink",
                              )}
                            >
                              {r.display}
                            </span>
                            <span className="text-cap text-tk-ink-3">
                              {`For ${forWhom(r.conditionId ? [r.conditionId] : [])}`}
                            </span>
                          </span>
                          {r.cancelled ? (
                            <Tag>Cancelled</Tag>
                          ) : r.at ? (
                            <Tag state="done" icon={<CheckIcon {...ICON} className="size-3" />}>
                              {`Prescribed ${r.at}`}
                            </Tag>
                          ) : (
                            <Tag state="doing">In the basket</Tag>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-cap text-tk-ink-3 m-0">
                      Prescribe here or under a problem: each prescription is for one problem and
                      waits in the basket until placed.
                    </p>
                  )}
                </Group>
                <Notice>
                  You choose the medicine and type every value. MedSync never chooses one and
                  pre-sets no dose.
                </Notice>
              </div>
            ) : part === "more" ? (
              <div className="flex flex-col gap-3">
                <h3 className="text-title text-tk-ink m-0 font-semibold">
                  Charts and what was said
                </h3>
                <Group title="Monitoring charts" aside="Opened by what is in the plan">
                  {plan.willOpen.length ? (
                    <ul
                      aria-label="Charts the plan opens"
                      className="m-0 flex list-none flex-col p-0"
                    >
                      {plan.willOpen.map((c) => (
                        <li key={c.kind} className={cx(ROW, "min-h-9")}>
                          <span className="text-ui text-tk-ink">{CHART_NAME[c.kind]}</span>
                          <Tag>
                            {c.frequency ? CHART_FREQUENCY_WORD[c.frequency] : "As scheduled"}
                          </Tag>
                          <span className="text-cap text-tk-ink-3">{`Opened by: ${c.label}`}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-cap text-tk-ink-3 m-0">
                      No chart will open yet. Choosing how often observations are done opens the
                      first.
                    </p>
                  )}
                  {fluid ? (
                    <div className="pt-2">
                      <Chip
                        selected={!!p.measureUrine}
                        onClick={() => setPlan((o) => ({ ...o, measureUrine: !o.measureUrine }))}
                      >
                        Measure urine output
                      </Chip>
                    </div>
                  ) : null}
                </Group>
                <Group title="Talked through" aside="Draft wording, not CSO-signed">
                  <div role="group" aria-label="Talked through" className="flex flex-wrap gap-1.5">
                    {talked.map((t) => (
                      <Chip
                        key={t.id}
                        selected={!!p.talkedThrough?.[t.id]}
                        onClick={() =>
                          setPlan((o) => ({
                            ...o,
                            talkedThrough: { ...o.talkedThrough, [t.id]: !o.talkedThrough?.[t.id] },
                          }))
                        }
                      >
                        {t.label}
                      </Chip>
                    ))}
                  </div>
                </Group>
                {discharge ? (
                  <Group title="Follow-up" aside="Asked because the patient is going home">
                    <Line label="When">
                      <Pick
                        label="Follow-up"
                        options={Object.entries(FOLLOW_UP_WHEN).map(([id, label]) => ({
                          id,
                          label,
                        }))}
                        value={p.followUp?.when}
                        onPick={(when) =>
                          setPlan((o) => ({ ...o, followUp: { ...o.followUp, when } }))
                        }
                      />
                    </Line>
                    <Line label="Where">
                      <Input
                        aria-label="Where the follow-up is"
                        className="@xl:max-w-sm"
                        value={p.followUp?.where ?? ""}
                        maxLength={200}
                        onChange={(e) =>
                          setPlan((o) => ({
                            ...o,
                            followUp: { ...o.followUp, where: e.target.value },
                          }))
                        }
                      />
                      <div>
                        <Chip
                          selected={!!p.followUp?.comeBackAdvice}
                          onClick={() =>
                            setPlan((o) => ({
                              ...o,
                              followUp: {
                                ...o.followUp,
                                comeBackAdvice: !o.followUp?.comeBackAdvice,
                              },
                            }))
                          }
                        >
                          When-to-come-back advice given
                        </Chip>
                      </div>
                    </Line>
                  </Group>
                ) : null}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <h3 className="text-title text-tk-ink m-0 font-semibold">Basket</h3>
                <p className="text-cap text-tk-ink-3 m-0">
                  Tests and prescriptions wait here. Nothing is ordered or prescribed until it is
                  placed.
                </p>
                {waiting ? (
                  <ul className="m-0 flex list-none flex-col p-0">
                    {orders.map((o) => (
                      <li key={o.clientKey} className={ROW}>
                        <span className="flex min-w-40 flex-1 flex-col">
                          <span className="text-ui text-tk-ink font-semibold">{o.display}</span>
                          <span className="text-cap text-tk-ink-3">
                            {`${ORDER_PRIORITY_WORD[o.priority]}${
                              o.frequency
                                ? `, ${ORDER_FREQUENCY_WORD[o.frequency].toLowerCase()}`
                                : ""
                            } · for ${forWhom(o.reasonConditionIds)}`}
                          </span>
                        </span>
                        <Tag>Test</Tag>
                        <IconButton
                          label={`Remove ${o.display} from the basket`}
                          size="s"
                          onClick={() =>
                            set((z) => {
                              const testFor = { ...z.testFor };
                              delete testFor[o.testKey];
                              return {
                                ...z,
                                tests: z.tests.filter((t) => t !== o.testKey),
                                testFor,
                              };
                            })
                          }
                        >
                          <XIcon {...ICON} className="size-3.5" />
                        </IconButton>
                      </li>
                    ))}
                    {d.rx.map((r) => (
                      <li key={r.clientKey} className={ROW}>
                        <span className="flex min-w-40 flex-1 flex-col">
                          <span className="text-ui text-tk-ink font-semibold">{r.display}</span>
                          <span className="text-cap text-tk-ink-3">
                            {`For ${forWhom(r.conditionId ? [r.conditionId] : [])}`}
                          </span>
                        </span>
                        <Tag>Prescription</Tag>
                        <IconButton
                          label={`Remove ${r.drugName} from the basket`}
                          size="s"
                          onClick={() =>
                            set((z) => ({
                              ...z,
                              rx: z.rx.filter((y) => y.clientKey !== r.clientKey),
                            }))
                          }
                        >
                          <XIcon {...ICON} className="size-3.5" />
                        </IconButton>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    title="The basket is empty"
                    body="Add tests and prescriptions under each problem; they wait here until placed."
                  />
                )}
                {waiting ? (
                  <div>
                    <Button tone="primary" onClick={place}>
                      {placeWord}
                    </Button>
                  </div>
                ) : null}
                <Notice>
                  Sample: placing here sends nothing to a lab or a pharmacy. Neither is linked.
                </Notice>
              </div>
            )}
          </div>
        </div>
      </div>

      <div
        role="region"
        aria-label="Plan progress"
        className="border-tk-line bg-tk-surface sticky -bottom-3 z-10 -mx-3 -mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-t px-3 py-2"
      >
        <Button
          size="s"
          icon={<ListChecksIcon {...ICON} className="size-3.5" />}
          onClick={() => setChecking(true)}
        >
          {statusWord(status)}
        </Button>
        <Button
          size="s"
          tone="ghost"
          icon={<ShoppingBasketIcon {...ICON} className="size-3.5" />}
          onClick={() => setPicked("basket")}
        >
          {waiting ? `Basket: ${waiting} waiting` : "Basket empty"}
        </Button>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          {waiting ? (
            <Button
              size="s"
              tone={status.kind === "ready" ? "secondary" : "primary"}
              onClick={place}
            >
              {placeWord}
            </Button>
          ) : null}
          {status.kind === "done" ? (
            <Tag state="done" icon={<CheckIcon {...ICON} className="size-3" />}>
              {`Plan done at ${status.at}`}
            </Tag>
          ) : (
            <Button
              size="s"
              tone={status.kind === "ready" ? "primary" : "secondary"}
              disabledReason={status.kind === "todo" ? statusWord(status) : undefined}
              onClick={() =>
                setPlan((o) => ({ ...o, done: { by: "you", at: hhmm(), hash: plan.fingerprint } }))
              }
            >
              Mark plan done
            </Button>
          )}
        </span>
      </div>

      <Dialog
        open={checking}
        onClose={() => setChecking(false)}
        title="Before you sign"
        description={
          todo.length
            ? `${statusWord(status)}. Each line opens the part of the plan that answers it.`
            : "Everything the plan needs is there. A later change reopens it."
        }
        actions={<Button onClick={() => setChecking(false)}>Close</Button>}
      >
        <ul className="m-0 flex list-none flex-col p-0">
          {plan.checklist.map((i) => (
            <li key={i.id} className={cx(ROW, "min-h-11 flex-nowrap items-start")}>
              <Mark done={i.done} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={cx("text-ui", i.done ? "text-tk-ink-2" : "text-tk-ink")}>
                  {i.label}
                  <span className="sr-only">{i.done ? ": done" : ": to do"}</span>
                </span>
                {i.detail ? <span className="text-cap text-tk-ink-3">{i.detail}</span> : null}
              </span>
              {i.done ? null : (
                <Button
                  size="s"
                  onClick={() => {
                    setPicked(partOf(i.id));
                    setChecking(false);
                  }}
                >
                  Open
                </Button>
              )}
            </li>
          ))}
        </ul>
        <div className="pt-3">
          <Notice>
            Suggested care waits for the Clinical Safety Officer: the care list is unsigned, so none
            is shown.
          </Notice>
        </div>
      </Dialog>

      {rxFor ? (
        <RxDialog
          key={`${rxFor.card?.logicalId ?? "any"}:${rxFor.classId ?? ""}:${rxFor.fluids ? "f" : "m"}`}
          target={rxFor}
          cards={plan.cards}
          d={d}
          onClose={() => setRxFor(null)}
          onAdd={(rx) => {
            set((o) => ({ ...o, rx: [...o.rx, rx] }));
            setRxFor(null);
          }}
        />
      ) : null}
    </>
  );
}
