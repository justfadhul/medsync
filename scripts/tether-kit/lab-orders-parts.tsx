/**
 * Parts the ward-orders page and its dialogs share: the specimen label drawn as a mock (what WHO LQMS 5-3 asks a
 * label to carry: first and last name, a unique number, the test, the time and date of collection and the
 * collector's initials, with the lab number and its barcode), a request's patient cell, and the tests with their
 * tube and container from the catalogue proposal.
 */
import type { WardOrder } from "./lab-orders-data";
import type { ReactNode } from "react";

import { Code, cx, FOCUS, NUM } from "@/components/tether-kit";
import { PTS, test } from "./lab-data";
import { containerOf, initials, labelName } from "./lab-orders-data";

/** Bars from the number's characters: a drawing of a barcode, not a scannable one. */
function bars(text: string): { x: number; w: number }[] {
  const out: { x: number; w: number }[] = [];
  let x = 0;
  const push = (w: number, gap: number) => {
    out.push({ x, w });
    x += w + gap;
  };
  push(2, 1);
  push(1, 1);
  for (const ch of text) {
    const c = ch.charCodeAt(0);
    for (let i = 0; i < 3; i++) push(((c >> i) & 1) + 1, ((c >> (i + 3)) & 1) + 1);
  }
  push(2, 1);
  push(1, 0);
  return out;
}

/** The specimen label as printed: a mock with the LB number, its barcode and two identifiers. */
export function LabelMock({
  lb,
  pt,
  testId,
  ward,
  collected,
}: {
  lb: string;
  pt: string;
  testId: string;
  ward: string;
  collected?: { at: string; by: string };
}) {
  const p = PTS[pt]!;
  const b = bars(lb);
  const w = b.length ? b[b.length - 1]!.x + b[b.length - 1]!.w : 1;
  return (
    <figure
      aria-label={`Label ${lb} for ${p.name}, ${p.no}`}
      className="border-tk-line-strong bg-tk-surface rounded-ctl m-0 flex w-full max-w-80 flex-col gap-1 border px-3 py-2"
    >
      <span className="flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="text-ui text-tk-ink font-semibold">{labelName(p.name)}</span>
        <span className={cx("text-cap text-tk-ink-2", NUM)}>
          {p.sex === "Female" ? "F" : "M"} · {p.age}
        </span>
      </span>
      <span className={cx("text-cap text-tk-ink", NUM)}>{p.no}</span>
      <svg
        aria-hidden
        viewBox={`0 0 ${w} 20`}
        preserveAspectRatio="none"
        className="text-tk-ink h-9 w-full"
      >
        {b.map((r, i) => (
          <rect key={i} x={r.x} y={0} width={r.w} height={20} fill="currentColor" />
        ))}
      </svg>
      <span className={cx("text-ui text-tk-ink font-mono font-semibold tracking-wide", NUM)}>
        {lb}
      </span>
      <span className="text-cap text-tk-ink">{test(testId).name}</span>
      <span className={cx("text-cap text-tk-ink-2", NUM)}>
        {ward} · 11 Dec ·{" "}
        {collected ? (
          <>
            {collected.at} · {initials(collected.by)}
          </>
        ) : (
          "time ____ · initials ____"
        )}
      </span>
      <figcaption className="sr-only">Barcode drawing for {lb}</figcaption>
    </figure>
  );
}

/** A row's title that opens it: the table's cards on a phone have no row click of their own. */
export function OpenText({ onOpen, children }: { onOpen: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      className={cx(
        "text-ui text-tk-ink rounded-mark text-left font-semibold underline-offset-2 hover:underline",
        FOCUS,
      )}
    >
      {children}
    </button>
  );
}

/** A request's patient: the name, then the second identifier (or that it was not given). */
export function OrderPt({ o, onOpen }: { o: WardOrder; onOpen?: () => void }) {
  const p = PTS[o.pt]!;
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      {onOpen ? (
        <OpenText onOpen={onOpen}>{p.name}</OpenText>
      ) : (
        <span className="text-ui text-tk-ink font-semibold">{p.name}</span>
      )}
      <span className="text-cap text-tk-ink-3">
        {o.noId ? "Patient number not given" : p.no} · {p.age} · {p.sex}
      </span>
    </span>
  );
}

/** Each test with its specimen and its tube or container, from the catalogue proposal. */
export function TubeList({ o, lbs }: { o: WardOrder; lbs?: boolean }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      {o.tests.map((t) => {
        const c = containerOf(t);
        return (
          <li key={t} className="flex min-w-0 flex-col">
            <span className="text-ui text-tk-ink">
              {test(t).name}
              {lbs && o.lbs?.[t] ? (
                <>
                  {" "}
                  · <Code>{o.lbs[t]}</Code>
                </>
              ) : null}
            </span>
            <span className="text-cap text-tk-ink-3">
              {c.tube} · {c.specimen}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
