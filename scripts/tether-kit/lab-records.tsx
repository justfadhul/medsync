/**
 * Records (live: /lab/register, /lab/reports, /lab/audit). The register is in lab-register.tsx and the management
 * reports in lab-reports.tsx, both counted from lab-register-data.ts; HMIS 105 and 033b are in lab-hmis.tsx. This
 * file keeps the audit trail.
 */
import type { Audit } from "./lab-data";
import { useState } from "react";
import { ClockIcon, SearchIcon } from "lucide-react";

import { cx, Input, NUM, SavedViews, Tag } from "@/components/tether-kit";
import { CARD, FilterChip, PeekHead } from "./desk-parts";
import { useLab } from "./lab-data";

export { RegisterPage } from "./lab-register";
export { ReportsPage } from "./lab-reports";

/* ─── Audit ───────────────────────────────────────────────────────────────────────────────────────── */

const CATS: Audit["cat"][] = [
  "Bench",
  "Criticals",
  "Quality",
  "Equipment",
  "Stock",
  "Send-outs",
  "Downtime",
  "Reports",
  "Set-up",
];
const DAY_WORD = (d: number) => (d === 0 ? "Today" : d === 1 ? "Yesterday" : `${d} days ago`);

export function AuditPage() {
  const { s, me } = useLab();
  const [saved, setSaved] = useState("all");
  const [cat, setCat] = useState<Audit["cat"] | "">("");
  const [q, setQ] = useState("");
  const rows = s.audit.filter(
    (a) =>
      (saved === "all" || (saved === "mine" ? a.who === me : a.day === 0)) &&
      (!cat || a.cat === cat) &&
      (!q.trim() ||
        `${a.action} ${a.details} ${a.who}`.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const days = [...new Set(rows.map((a) => a.day))].sort((x, y) => x - y);
  return (
    <>
      <SavedViews
        label="Audit views"
        current={saved}
        onChange={setSaved}
        views={[
          { id: "all", label: "Everything", count: s.audit.length },
          { id: "today", label: "Today", count: s.audit.filter((a) => a.day === 0).length },
          { id: "mine", label: "Mine", count: s.audit.filter((a) => a.who === me).length },
        ]}
      />
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full max-w-xs">
          <Input
            aria-label="Search the audit trail"
            placeholder="Search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <span className="flex flex-wrap gap-1.5">
          {CATS.map((c) => {
            const n = s.audit.filter((a) => a.cat === c).length;
            return n ? (
              <FilterChip
                key={c}
                label={c}
                n={n}
                on={cat === c}
                onClick={() => setCat(cat === c ? "" : c)}
              />
            ) : null;
          })}
        </span>
      </div>
      {days.length ? (
        days.map((d) => (
          <section key={d} className="flex flex-col gap-1.5">
            <PeekHead>{DAY_WORD(d)}</PeekHead>
            <div className={CARD}>
              <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                {rows
                  .filter((a) => a.day === d)
                  .map((a) => (
                    <li key={a.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 px-3 py-2">
                      <span className={cx("text-cap text-tk-ink-3 w-12 pt-0.5", NUM)}>
                        <ClockIcon aria-hidden className="mr-1 inline size-3" />
                        {a.at}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-ui text-tk-ink">
                          {a.action} <span className="text-tk-ink-3">· {a.who}</span>
                        </span>
                        <span className="text-cap text-tk-ink-2 break-words">{a.details}</span>
                      </span>
                      <Tag>{a.cat}</Tag>
                    </li>
                  ))}
              </ul>
            </div>
          </section>
        ))
      ) : (
        <span className="text-ui text-tk-ink-3">
          <SearchIcon aria-hidden className="mr-1 inline size-4" />
          Nothing matches.
        </span>
      )}
    </>
  );
}
