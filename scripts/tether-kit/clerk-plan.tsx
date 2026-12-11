/**
 * Step 10 of the clerking prototype: Plan by problem, as the real desk has it (ADR 0184,
 * components/clerking/plan). Four questions in order: where and how closely; what happens for each
 * problem; what the patient already takes; what must be true before signing. Tests wait in one
 * basket and nothing is sent until it is placed. The engines are the real ones (lib/clerking/plan):
 * problem cards, the NEWS2 observation rule, the checklist, the fingerprint and the note lines.
 *
 * Left out on purpose: prescribing (no dose is ever suggested here) and the suggested care list,
 * which is unsigned.
 */
import type { Derived, Draft } from "./clerk-data";
import type { PlanDraft } from "@/lib/clerking/plan/draft";
import type { ProblemCard } from "@/lib/clerking/plan/problems";
import type { OrderPriority } from "@/lib/emr/orders";
import type { ReactNode } from "react";
import { CheckIcon, CircleAlertIcon, CircleIcon, PlusIcon, XIcon } from "lucide-react";

import {
  Button,
  Chip,
  Combobox,
  cx,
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
import { ORDER_PRIORITIES, ORDER_PRIORITY_WORD } from "@/lib/emr/orders";
import { MEDICINES, TEST_NAME } from "./clerk-data";

interface Props {
  d: Draft;
  x: Derived;
  set: (fn: (d: Draft) => Draft) => void;
  go: (s: "impression") => void;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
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

function Block({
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
    <section className="border-tk-line flex flex-col gap-2 border-t pt-3 first:border-t-0 first:pt-0">
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="text-ui text-tk-ink m-0 font-semibold">{title}</h3>
        {aside ? <span className="text-cap text-tk-ink-3">{aside}</span> : null}
        {tools ? <span className="ml-auto">{tools}</span> : null}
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
  value: V | undefined;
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

/** A labelled line of the plan: the question on the left, its answer beside it. */
function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-tk-line grid gap-x-4 gap-y-1.5 border-t py-2.5 first:border-t-0 first:pt-0 last:pb-0 @xl:grid-cols-[9rem_minmax(0,1fr)]">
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

const SLOT_WORD = (c: ProblemCard) =>
  c.slot === "leading"
    ? "Leading diagnosis"
    : c.marker
      ? `Differential ${c.marker}`
      : "Also this visit";

function Problem({ card, n, d, x, set }: Props & { card: ProblemCard; n: number }) {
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
  const own = new Set(card.tests.map((t) => t.key));
  const extra = d.tests
    .filter((t) => !own.has(t) && d.testFor[t]?.includes(card.logicalId))
    .map((t) => ({ key: t, display: TEST_NAME[t] ?? t, testId: t }));
  const tests = [...card.tests, ...extra];
  const inPlan = tests.filter((t) => d.tests.includes(t.key)).length;
  const a = problemAddressed(card, plan.draft, plan.record);
  const needsReason = card.mustNotMiss && !a.test && !a.treatment;
  const add = (t: string, byHand: boolean) =>
    set((o) => ({
      ...o,
      tests: o.tests.includes(t) ? o.tests : [...o.tests, t],
      testFor: byHand
        ? { ...o.testFor, [t]: [...new Set([...(o.testFor[t] ?? []), card.logicalId])] }
        : o.testFor,
    }));
  const remove = (t: string) =>
    set((o) => {
      const testFor = { ...o.testFor };
      delete testFor[t];
      return { ...o, tests: o.tests.filter((z) => z !== t), testFor };
    });
  return (
    <li className="border-tk-line flex flex-col gap-2.5 border-t py-3 first:border-t-0 first:pt-0 last:pb-0">
      <header className="flex flex-wrap items-start gap-x-3 gap-y-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-cap text-tk-ink-3 font-medium tracking-wide uppercase">
            {`${n}. ${SLOT_WORD(card)}`}
          </span>
          <h4 className="text-ui text-tk-ink m-0 font-semibold">{card.display}</h4>
        </div>
        <span className="flex flex-wrap items-center gap-2">
          {card.mustNotMiss ? (
            <Tag icon={<IC.isolation {...ICON} className="size-3" />}>Must not miss</Tag>
          ) : null}
          {card.timeCritical ? (
            <span className="text-cap text-tk-ink-3 inline-flex items-center gap-1">
              <IC.time {...ICON} className="size-3" />
              Time-critical
            </span>
          ) : null}
          <Tag state={a.test ? "doing" : "todo"}>{a.test ? "Has a test" : "Nothing planned"}</Tag>
        </span>
      </header>

      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-cap text-tk-ink-2 font-medium">Tests that would help decide</span>
          {tests.length ? (
            <span className={cx("text-cap text-tk-ink-3", NUM)}>
              {`${inPlan} of ${tests.length} in the plan`}
            </span>
          ) : null}
        </div>
        {tests.length ? (
          <ul className="m-0 flex list-none flex-col p-0">
            {tests.map((t) => {
              const order = d.orders[t.key];
              const chosen = d.tests.includes(t.key);
              return (
                <li
                  key={t.key}
                  className="border-tk-line flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t py-1.5 first:border-t-0"
                >
                  <span className="text-ui text-tk-ink">{t.display}</span>
                  {order ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <Tag state="done" icon={<CheckIcon {...ICON} className="size-3" />}>
                        {`Ordered ${order.at}`}
                      </Tag>
                      <span className="text-cap text-tk-ink-3">
                        {`${ORDER_PRIORITY_WORD[order.priority]} · sample, sent nowhere`}
                      </span>
                    </span>
                  ) : chosen ? (
                    <span className="flex items-center gap-2">
                      <Tag state="doing">In the basket</Tag>
                      <Button size="s" tone="ghost" onClick={() => remove(t.key)}>
                        Remove
                      </Button>
                    </span>
                  ) : t.testId ? (
                    <Button
                      size="s"
                      icon={<PlusIcon {...ICON} className="size-3.5" />}
                      onClick={() => add(t.key, false)}
                    >
                      Add
                    </Button>
                  ) : (
                    <span className="text-cap text-tk-ink-3">Not on this hospital’s test menu</span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-cap text-tk-ink-3 m-0">
            No signed profile lists a deciding test for this diagnosis.
          </p>
        )}
        <div className="pt-1 @xl:max-w-sm">
          <Combobox
            aria-label={`Add another test for ${card.display}`}
            options={TEST_OPTIONS.filter((o) => !tests.some((t) => t.key === o.value))}
            value={null}
            onChange={(v) => {
              if (v) add(v, true);
            }}
            placeholder="Add another test from the menu"
            empty="No test by that name on the menu"
          />
        </div>
      </div>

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
    </li>
  );
}

export function PlanStep(props: Props) {
  const { d, x, set, go } = props;
  const plan = x.plan;
  const p = d.plan;
  const setPlan = (fn: (p: PlanDraft) => PlanDraft) => set((o) => ({ ...o, plan: fn(o.plan) }));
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
  const basket = plan.draft.basket?.orders ?? [];
  const forWhom = (ids: readonly string[]) =>
    plan.cards
      .filter((c) => ids.includes(c.versionId))
      .map((c) => c.display)
      .join(", ") || "a problem no longer on the visit";
  const place = () =>
    set((o) => {
      const at = hhmm();
      const orders = { ...o.orders };
      for (const t of o.tests)
        if (!orders[t]) orders[t] = { priority: o.priority[t] ?? "routine", at };
      return { ...o, orders };
    });
  const placeWord = `Place ${basket.length} ${basket.length === 1 ? "order" : "orders"}`;
  const talked = discharge ? [...TALKED_THROUGH, ...TALKED_THROUGH_DISCHARGE] : TALKED_THROUGH;
  const status = plan.status;
  const fluid = plan.willOpen.some((c) => c.kind === "fluid_balance");

  return (
    <div className="@container flex flex-col gap-3">
      <Block title="Where, and how closely">
        <Line label="Disposition">
          <Pick
            label="Disposition"
            options={DISPOSITIONS.map((id) => ({ id, label: DISPOSITION_WORD[id] }))}
            value={p.disposition?.kind}
            onPick={(kind) => setPlan((o) => ({ ...o, disposition: { kind } }))}
          />
          {p.disposition?.kind === "admit" ? (
            <Field label="Ward" hint="No ward list is set up in this preview: type the ward.">
              {(f) => (
                <Input
                  {...f}
                  className="@xl:max-w-sm"
                  value={p.disposition?.ward ?? ""}
                  maxLength={120}
                  onChange={(e) =>
                    setPlan((o) => ({
                      ...o,
                      disposition: { kind: "admit", ward: e.target.value },
                    }))
                  }
                />
              )}
            </Field>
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
            <Caution>{`NEWS2 ${n!.total} at the last set: discharging is a caution.`}</Caution>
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
            options={SENIOR_REVIEW.map((id) => ({ id, label: cap(SENIOR_REVIEW_WORD[id]) }))}
            value={p.seniorReview}
            onPick={(seniorReview) => setPlan((o) => ({ ...o, seniorReview }))}
          />
        </Line>
      </Block>

      <Block
        title="By problem"
        aside={
          plan.cards.length
            ? `${plan.cards.length} from Impression, in its order`
            : "None on the visit yet"
        }
      >
        {plan.cards.length ? (
          <ul className="m-0 flex list-none flex-col p-0">
            {plan.cards.map((c, i) => (
              <Problem key={c.logicalId} {...props} card={c} n={i + 1} />
            ))}
          </ul>
        ) : (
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
      </Block>

      {basket.length ? (
        <Block
          title="Basket"
          aside="Nothing is sent until it is placed"
          tools={
            <Button size="s" tone="primary" onClick={place}>
              {placeWord}
            </Button>
          }
        >
          <ul className="rounded-card bg-tk-sunk m-0 flex list-none flex-col px-3 py-1">
            {basket.map((o) => (
              <li
                key={o.clientKey}
                className="border-tk-line flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t py-2 first:border-t-0"
              >
                <span className="flex min-w-40 flex-1 flex-col">
                  <span className="text-ui text-tk-ink font-semibold">{o.display}</span>
                  <span className="text-cap text-tk-ink-3">{`For ${forWhom(o.reasonConditionIds)}`}</span>
                </span>
                <Pick
                  label={`Priority for ${o.display}`}
                  options={ORDER_PRIORITIES.map((id) => ({ id, label: ORDER_PRIORITY_WORD[id] }))}
                  value={o.priority as OrderPriority}
                  onPick={(v) =>
                    set((z) => ({ ...z, priority: { ...z.priority, [o.testKey]: v } }))
                  }
                />
                <IconButton
                  label={`Remove ${o.display} from the basket`}
                  size="s"
                  onClick={() =>
                    set((z) => ({ ...z, tests: z.tests.filter((t) => t !== o.testKey) }))
                  }
                >
                  <XIcon {...ICON} className="size-3.5" />
                </IconButton>
              </li>
            ))}
          </ul>
          <div className="pt-2">
            <Notice>Sample: placing here sends nothing to a lab. The lab is not linked.</Notice>
          </div>
        </Block>
      ) : null}

      <Block
        title="Medicines on admission"
        aside="What the patient already takes, from the history"
      >
        {MEDICINES.length ? (
          <ul className="m-0 flex list-none flex-col p-0">
            {MEDICINES.map((m) => (
              <li
                key={m.name}
                className="border-tk-line flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t py-1.5 first:border-t-0"
              >
                <span className="text-ui text-tk-ink">{m.name}</span>
                <span className="flex flex-wrap items-center gap-2">
                  {d.meds[m.name] ? null : (
                    <span className="text-cap text-tk-ink-3">Not decided</span>
                  )}
                  <Pick
                    label={`Decision for ${m.name}`}
                    options={MED_ANSWERS}
                    value={d.meds[m.name]}
                    onPick={(v) => set((o) => ({ ...o, meds: { ...o.meds, [m.name]: v } }))}
                  />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-cap text-tk-ink-3 m-0">No medicine recorded in the history.</p>
        )}
        <div className="pt-2">
          <Notice>
            Prescribing is not part of this preview. MedSync never chooses a medicine, and no dose
            is suggested here.
          </Notice>
        </div>
      </Block>

      <Block title="Monitoring charts" aside="Opened by the plan">
        {plan.willOpen.length ? (
          <ul
            aria-label="Charts that open with the plan"
            className="m-0 flex list-none flex-col p-0"
          >
            {plan.willOpen.map((c) => (
              <li
                key={c.kind}
                className="border-tk-line flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1 border-t py-1.5 first:border-t-0"
              >
                <span className="text-ui text-tk-ink">{CHART_NAME[c.kind]}</span>
                <Tag>{c.frequency ? CHART_FREQUENCY_WORD[c.frequency] : "As scheduled"}</Tag>
                <span className="text-cap text-tk-ink-3">{`Opened by: ${c.label}`}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-cap text-tk-ink-3 m-0">
            No chart will open yet. Choosing how often observations are done opens the first.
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
      </Block>

      <Block title="Talked through" aside="Draft wording, not CSO-signed">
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
        {discharge ? (
          <div className="pt-3">
            <Line label="Follow-up">
              <Pick
                label="Follow-up"
                options={Object.entries(FOLLOW_UP_WHEN).map(([id, label]) => ({ id, label }))}
                value={p.followUp?.when}
                onPick={(when) => setPlan((o) => ({ ...o, followUp: { ...o.followUp, when } }))}
              />
              <Field label="Where" optional>
                {(f) => (
                  <Input
                    {...f}
                    className="@xl:max-w-sm"
                    value={p.followUp?.where ?? ""}
                    maxLength={200}
                    onChange={(e) =>
                      setPlan((o) => ({ ...o, followUp: { ...o.followUp, where: e.target.value } }))
                    }
                  />
                )}
              </Field>
              <div>
                <Chip
                  selected={!!p.followUp?.comeBackAdvice}
                  onClick={() =>
                    setPlan((o) => ({
                      ...o,
                      followUp: { ...o.followUp, comeBackAdvice: !o.followUp?.comeBackAdvice },
                    }))
                  }
                >
                  When-to-come-back advice given
                </Chip>
              </div>
            </Line>
          </div>
        ) : null}
      </Block>

      <Block
        title="Before you sign"
        aside={
          <Tag state={status.kind === "todo" ? "todo" : status.kind === "ready" ? "doing" : "done"}>
            {statusWord(status)}
          </Tag>
        }
        tools={
          status.kind === "done" ? (
            <span className="text-cap text-tk-ink-3">{`Marked done at ${status.at}`}</span>
          ) : (
            <Button
              size="s"
              tone="primary"
              disabledReason={status.kind === "todo" ? statusWord(status) : undefined}
              onClick={() =>
                setPlan((o) => ({
                  ...o,
                  done: { by: "you", at: hhmm(), hash: plan.fingerprint },
                }))
              }
            >
              Mark plan done
            </Button>
          )
        }
      >
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {plan.checklist.map((i) => (
            <li key={i.id} className="flex items-start gap-2">
              {i.done ? (
                <CheckIcon {...ICON} className="text-tk-accent mt-0.5 size-3.5 shrink-0" />
              ) : (
                <CircleIcon {...ICON} className="text-tk-ink-3 mt-0.5 size-3.5 shrink-0" />
              )}
              <span className="flex min-w-0 flex-col">
                <span className={cx("text-ui", i.done ? "text-tk-ink-2" : "text-tk-ink")}>
                  {i.label}
                  <span className="sr-only">{i.done ? ": done" : ": to do"}</span>
                </span>
                {i.detail ? <span className="text-cap text-tk-ink-3">{i.detail}</span> : null}
              </span>
            </li>
          ))}
        </ul>
        <div className="pt-3">
          <Notice>
            Suggested care waits for the Clinical Safety Officer: the care list is unsigned, so none
            is shown. A change after the plan is marked done reopens it.
          </Notice>
        </div>
      </Block>
    </div>
  );
}
