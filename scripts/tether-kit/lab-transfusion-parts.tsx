/**
 * Small parts of the Blood transfusion page: the group as plain letters (never coloured), the request's stage and
 * urgency as neutral tags, and the clinical and stock words (Discrepancy, Incompatible, a reaction, expiry) as
 * StatusTag with icon and word.
 */
import type { LabState } from "./lab-data";
import type { TxRequest, TxState, TxUnit } from "./lab-transfusion-data";
import type { BloodGroup, Compat } from "./lab-transfusion-rules";

import { cx, NUM, StatusTag, Tag } from "@/components/tether-kit";
import { log, NOW } from "./lab-data";
import { groupOf, stageOf, TX_STAGE_WORD, URGENCY_WORD, validity } from "./lab-transfusion-data";
import { groupShort, groupWord } from "./lab-transfusion-rules";

/** A group in a cell: letters in ink, the full words for screen readers. */
export function GroupText({ g, full }: { g: BloodGroup | null | undefined; full?: boolean }) {
  if (!g) return <span className="text-tk-ink-3">Not grouped</span>;
  return (
    <span className={cx("text-tk-ink font-semibold", NUM)} aria-label={groupWord(g)}>
      {full ? groupWord(g) : groupShort(g)}
    </span>
  );
}

export function StageTag({ tx, r }: { tx: TxState; r: TxRequest }) {
  const st = stageOf(tx, r);
  return (
    <Tag
      state={
        st === "ready"
          ? "live"
          : st === "issued" || st === "crossmatched"
            ? "doing"
            : st === "transfused" || st === "returned" || st === "rejected"
              ? "done"
              : "todo"
      }
    >
      {TX_STAGE_WORD[st]}
    </Tag>
  );
}

export function UrgencyTag({ r }: { r: TxRequest }) {
  return r.urgency === "routine" ? (
    <span className="text-cap text-tk-ink-3">Routine</span>
  ) : (
    <Tag state="doing">{URGENCY_WORD[r.urgency]}</Tag>
  );
}

/** What is wrong with the patient's sample, group or units: clinical words with an icon; the rest neutral. */
export function ReqFlags({ s, r }: { s: LabState; r: TxRequest }) {
  const tx = s.tx;
  const g = groupOf(tx, r);
  const st = stageOf(tx, r);
  const bad = r.allocations.filter((a) => a.xm?.result === "incompatible").length;
  const rx = tx.reactions.filter((x) => x.req === r.id);
  const open = st !== "transfused" && st !== "returned" && st !== "rejected";
  const items = [
    g.problem ? (
      <StatusTag key="d" tone="caution">
        Discrepancy
      </StatusTag>
    ) : null,
    bad ? (
      <StatusTag key="i" tone="critical">
        {bad === 1 ? "Incompatible unit" : `${bad} incompatible units`}
      </StatusTag>
    ) : null,
    ...rx.map((x) => (
      <StatusTag key={x.id} tone={x.severity >= 2 ? "critical" : "caution"}>
        Reaction
      </StatusTag>
    )),
    open && g.grouped && !g.problem && g.needsCheck && !g.confirmed && r.kind === "xm" ? (
      <Tag key="c">Group check needed</Tag>
    ) : null,
    r.emergency ? <Tag key="e">Uncrossmatched</Tag> : null,
    open && r.samples.some((x) => !x.rejected) && !validity(r).ok ? (
      <Tag key="v">Sample too old</Tag>
    ) : null,
  ].filter(Boolean);
  return items.length ? <span className="flex flex-wrap gap-1">{items}</span> : null;
}

/** Expiry as stock state: expired or near expiry take amber with a word. */
export function ExpiryFlag({ tx, u }: { tx: TxState; u: TxUnit }) {
  if (u.state === "discarded" || u.state === "sent_back" || u.state === "transfused") return null;
  if (u.exp < 0) return <StatusTag tone="caution">Expired</StatusTag>;
  if (u.exp === 0) return <StatusTag tone="caution">Expires today</StatusTag>;
  if (u.exp <= tx.nearDays)
    return (
      <StatusTag tone="caution">
        Expires in {u.exp} day{u.exp === 1 ? "" : "s"}
      </StatusTag>
    );
  return null;
}

/** A compatibility verdict: blocked is the patient's safety (red), a needed reason amber; matches are words. */
export function CompatWord({ c }: { c: Compat }) {
  return c.verdict === "blocked" ? (
    <StatusTag tone="critical">Incompatible</StatusTag>
  ) : c.verdict === "reason" ? (
    <StatusTag tone="caution">Needs a reason</StatusTag>
  ) : c.verdict === "identical" ? (
    <span className="text-cap text-tk-ink-2">Identical</span>
  ) : (
    <span className="text-cap text-tk-ink-2">Compatible, not identical</span>
  );
}

/** Write to the request's own history and to the lab's audit trail at once. */
export function txLog(
  d: LabState,
  who: string,
  r: TxRequest | null,
  action: string,
  details: string,
) {
  if (r) r.log.push({ at: NOW.time, who, what: details ? `${action}: ${details}` : action });
  log(d, who, "Transfusion", action, r ? `${r.id} · ${details}` : details);
}
