/**
 * The test ordering tool of the clerking prototype's plan step: a centred dialog, laid out as the
 * prescribing tool is. On the left the problem the tests are for, the tests its signed profile
 * lists, and the hospital's whole test menu to search; on the right the order being built, each
 * test with its priority and how often. Nothing is sent: the tests go to the plan's basket.
 *
 * MedSync ticks nothing: the clinician chooses every test. A test the profile lists that is not on
 * the hospital's menu is stated, never offered.
 */
import type { Draft, TestDesk } from "./clerk-data";
import type { ProblemCard } from "@/lib/clerking/plan/problems";
import type { OrderFrequency, OrderPriority } from "@/lib/emr/orders";
import { useState } from "react";
import { CheckIcon, SearchIcon, XIcon } from "lucide-react";

import {
  Button,
  Chip,
  cx,
  Dialog,
  EASE,
  FOCUS,
  ICON,
  IconButton,
  Input,
  Tag,
} from "@/components/tether-kit";
import {
  ORDER_FREQUENCIES,
  ORDER_FREQUENCY_WORD,
  ORDER_PRIORITIES,
  ORDER_PRIORITY_WORD,
} from "@/lib/emr/orders";
import { TEST_NAME, testDesk } from "./clerk-data";

export interface OrderLine {
  key: string;
  priority: OrderPriority;
  frequency: OrderFrequency;
}

const MENU = Object.entries(TEST_NAME)
  .map(([key, display]) => ({ key, display }))
  .sort((a, b) => a.display.localeCompare(b.display));

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

export function OrderTestsDialog({
  cards,
  desk,
  from,
  d,
  reasons,
  onClose,
  onAdd,
}: {
  cards: readonly ProblemCard[];
  /** The laboratory's tests, or radiology and the ECG: one desk to an order. */
  desk: TestDesk;
  /** The problem it opens on (logical id). */
  from: string;
  d: Draft;
  /** The problems a test in the plan is for, as condition version ids. */
  reasons: (testKey: string) => readonly string[];
  onClose: () => void;
  onAdd: (problemLogicalId: string, lines: OrderLine[]) => void;
}) {
  const [problemId, setProblemId] = useState(from);
  const [query, setQuery] = useState("");
  const [lines, setLines] = useState<OrderLine[]>([]);
  const card = cards.find((c) => c.logicalId === problemId) ?? cards[0]!;

  const listed = card.tests.filter((t) => t.testId && testDesk(t.key) === desk);
  const offMenu = desk === "lab" ? card.tests.filter((t) => !t.testId) : [];
  const listedKeys = new Set(listed.map((t) => t.key));
  const q = query.trim().toLowerCase();
  const menu = MENU.filter((t) => testDesk(t.key) === desk && !listedKeys.has(t.key)).filter(
    (t) => !q || t.display.toLowerCase().includes(q),
  );
  const shownListed = listed.filter((t) => !q || t.display.toLowerCase().includes(q));

  const toggle = (key: string) =>
    setLines((l) =>
      l.some((x) => x.key === key)
        ? l.filter((x) => x.key !== key)
        : [...l, { key, priority: "routine", frequency: "once" }],
    );
  const patch = (key: string, p: Partial<OrderLine>) =>
    setLines((l) => l.map((x) => (x.key === key ? { ...x, ...p } : x)));

  /** Where a test already stands in the plan, and whether it can still be chosen here. */
  const standing = (key: string): { words: string; off: boolean } | null => {
    const order = d.orders[key];
    if (order) return { words: `Ordered ${order.at}`, off: true };
    if (!d.tests.includes(key)) return null;
    const mine = reasons(key).includes(card.versionId);
    const others = cards
      .filter((c) => c.versionId !== card.versionId && reasons(key).includes(c.versionId))
      .map((c) => c.display)
      .join(", ");
    return mine
      ? { words: "In the basket for this problem", off: true }
      : { words: `In the basket for ${others}: choosing it links this problem too`, off: false };
  };

  const row = (t: { key: string; display: string; specimen?: string | null }) => {
    const on = lines.some((x) => x.key === t.key);
    const st = standing(t.key);
    return (
      <li key={t.key}>
        <button
          type="button"
          aria-pressed={on}
          aria-disabled={st?.off ? true : undefined}
          onClick={() => !st?.off && toggle(t.key)}
          className={cx(
            "rounded-ctl text-ui flex min-h-8 w-full items-start gap-2 px-2 py-1.5 text-left",
            "pointer-coarse:min-h-11",
            on ? "bg-tk-accent-tint text-tk-ink font-medium" : "text-tk-ink hover:bg-tk-hover",
            st?.off && "cursor-not-allowed opacity-60 hover:bg-transparent",
            EASE,
            FOCUS,
          )}
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span>{t.display}</span>
            {st || t.specimen ? (
              <span className="text-cap text-tk-ink-3 font-normal">
                {[t.specimen, st?.words].filter(Boolean).join(" · ")}
              </span>
            ) : null}
          </span>
          {on ? <CheckIcon {...ICON} className="text-tk-accent mt-0.5 size-3.5 shrink-0" /> : null}
        </button>
      </li>
    );
  };

  const none = lines.length ? undefined : "Choose at least one test";
  return (
    <Dialog
      open
      onClose={onClose}
      size="wide"
      title={desk === "lab" ? "Order lab tests" : "Order imaging and ECG"}
      description={`For ${card.display}`}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button tone="primary" disabledReason={none} onClick={() => onAdd(card.logicalId, lines)}>
            {lines.length ? `Add ${plural(lines.length, "test")} to basket` : "Add to basket"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-label="Tests" className="flex min-w-0 flex-col gap-3">
          {cards.length > 1 ? (
            <div className="flex flex-col gap-1">
              <span className="text-ui text-tk-ink-2 font-medium">For</span>
              <div role="group" aria-label="For" className="flex flex-wrap gap-1.5">
                {cards.map((c) => (
                  <Chip
                    key={c.logicalId}
                    selected={c.logicalId === card.logicalId}
                    onClick={() => setProblemId(c.logicalId)}
                  >
                    {c.display}
                  </Chip>
                ))}
              </div>
            </div>
          ) : null}
          <div className="relative">
            <SearchIcon
              {...ICON}
              className="text-tk-ink-3 pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2"
            />
            <Input
              aria-label="Search the menu"
              placeholder={desk === "lab" ? "Search the lab menu" : "Search imaging and ECG"}
              className="pl-8"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-ui text-tk-ink m-0 font-semibold">{`Listed for ${card.display}`}</h3>
              <Tag>Signed profile</Tag>
            </div>
            {shownListed.length ? (
              <ul className="m-0 flex list-none flex-col p-0">{shownListed.map(row)}</ul>
            ) : (
              <p className="text-cap text-tk-ink-3 m-0">
                {listed.length
                  ? "None of its listed tests matches the search."
                  : desk === "lab"
                    ? "Its signed profile lists no lab test on this hospital’s menu."
                    : "Its signed profile lists no imaging or ECG on this hospital’s menu."}
              </p>
            )}
            {offMenu.length ? (
              <p className="text-cap text-tk-ink-3 m-0">
                {`Also listed, not on this hospital’s test menu: ${offMenu
                  .map((t) => t.display)
                  .join(", ")}.`}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="text-ui text-tk-ink m-0 font-semibold">
              {desk === "lab" ? "Lab menu" : "Imaging and ECG menu"}
            </h3>
            {menu.length ? (
              <ul className="m-0 flex list-none flex-col p-0">{menu.map(row)}</ul>
            ) : (
              <p className="text-cap text-tk-ink-3 m-0">No test by that name on the menu.</p>
            )}
          </div>
        </section>

        <section
          aria-label="The order"
          className="bg-tk-sunk rounded-card flex min-w-0 flex-col gap-2 self-start px-3 py-3 md:sticky md:top-0"
        >
          <div className="flex flex-wrap items-baseline gap-2">
            <h3 className="text-ui text-tk-ink m-0 font-semibold">The order</h3>
            <span className="text-cap text-tk-ink-3" aria-live="polite">
              {lines.length
                ? `${plural(lines.length, "test")} for ${card.display}`
                : "Nothing chosen yet"}
            </span>
          </div>
          {lines.length ? (
            <ul className="m-0 flex list-none flex-col p-0">
              {lines.map((l) => {
                const name = TEST_NAME[l.key] ?? l.key;
                return (
                  <li
                    key={l.key}
                    className="border-tk-line flex flex-col gap-1.5 border-t py-2 first:border-t-0"
                  >
                    <div className="flex items-start gap-2">
                      <span className="text-ui text-tk-ink min-w-0 flex-1 font-medium">{name}</span>
                      <IconButton
                        label={`Take ${name} off the order`}
                        size="s"
                        onClick={() => toggle(l.key)}
                      >
                        <XIcon {...ICON} className="size-3.5" />
                      </IconButton>
                    </div>
                    <div
                      role="group"
                      aria-label={`Priority for ${name}`}
                      className="flex flex-wrap gap-1.5"
                    >
                      {ORDER_PRIORITIES.map((id) => (
                        <Chip
                          key={id}
                          selected={l.priority === id}
                          onClick={() => patch(l.key, { priority: id })}
                        >
                          {ORDER_PRIORITY_WORD[id]}
                        </Chip>
                      ))}
                    </div>
                    {l.priority === "routine" ? (
                      <div
                        role="group"
                        aria-label={`How often for ${name}`}
                        className="flex flex-wrap gap-1.5"
                      >
                        {ORDER_FREQUENCIES.map((id) => (
                          <Chip
                            key={id}
                            selected={l.frequency === id}
                            onClick={() => patch(l.key, { frequency: id })}
                          >
                            {ORDER_FREQUENCY_WORD[id]}
                          </Chip>
                        ))}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-ui text-tk-ink-2 m-0">Choose tests from the list.</p>
          )}
          <p className="text-cap text-tk-ink-3 m-0">
            Sample: nothing is sent. The tests wait in the basket until placed.
          </p>
        </section>
      </div>
    </Dialog>
  );
}
