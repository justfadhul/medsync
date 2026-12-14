/**
 * Reading an isolate's susceptibility panel. Each antibiotic takes its method (disk diffusion in mm or an MIC in
 * mg/L) and the raw value; the category is computed only from the CLSI M100 Ed36 row copied in lab-micro-data.ts,
 * with the table and row shown. With no category from the table, the technologist chooses S, I, SDD or R by hand
 * and gives a reason.
 * What is released to the clinician follows the sample cascade rule until it is changed here.
 */
import type { AstRow, Culture, Method, RowView, Sir } from "./lab-micro-data";
import { useState } from "react";

import { Checkbox, cx, Field, Input, NUM, Segments } from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, TextField } from "./desk-frame";
import { DialogCols, Side } from "./desk-parts";
import { log, NOW, useLab } from "./lab-data";
import {
  ABS,
  BP_STANDARD,
  bpFor,
  ctxOf,
  DISK_METHOD,
  INTRINSIC,
  org,
  readPanel,
  SIR_WORD,
  SIRS,
  UNIT,
} from "./lab-micro-data";
import { CultureSide, SirCell } from "./lab-micro-parts";
import { byLine, Recorded } from "./lab-parts";

const valid = (raw: string) => !raw.trim() || /^\d+(\.\d+)?$/.test(raw.trim());

export function AstDialog({ c, onClose, no }: { c: Culture; onClose: () => void; no: number }) {
  const { mut, say, me } = useLab();
  const iso = c.isolates.find((i) => i.no === no)!;
  const [rows, setRows] = useState<AstRow[]>(() => structuredClone(iso.ast));
  const views = readPanel(c, { ...iso, ast: rows });
  const set = (i: number, patch: Partial<AstRow>) =>
    setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const bad = views.find((v) => !valid(v.row.raw));
  const handless = views.find(
    (v) => v.row.raw.trim() && v.read.none && (!v.row.hand?.cat || !v.row.hand.why.trim()),
  );
  const read = views.filter((v) => v.row.raw.trim()).length;
  const released = views.filter((v) => v.release);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Read AST · isolate ${no}, ${org(iso.org).name}`}
      description={`Interpreted with ${BP_STANDARD}. Leave a row empty if it was not tested.`}
      submit="Save the reading"
      missing={
        bad
          ? `${ABS[bad.row.ab].name}: type a number`
          : handless
            ? `${ABS[handless.row.ab].name}: no category from the table, choose one and give a reason`
            : !read
              ? "Enter at least one result"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.micro.cultures.find((y) => y.id === c.id)!.isolates.find((y) => y.no === no)!;
          x.ast = rows.map((r) => ({ ...r, raw: r.raw.trim() }));
          x.astAt = { d: 0, t: NOW.time };
          x.astBy = me;
          log(
            d,
            me,
            "Bench",
            "Susceptibility read",
            `${c.id} · isolate ${no} · ${read} antibiotics · ${released.length} released`,
          );
        });
        say("Susceptibility saved.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <CultureSide c={c} />
            <Recorded
              head={`${read} of ${rows.length} antibiotics read`}
              lines={[
                released.length
                  ? `Reported to the clinician: ${released.map((v) => ABS[v.row.ab].name).join(", ")}`
                  : "Nothing reported yet",
                `Withheld: ${views.filter((v) => !v.release && v.row.raw.trim()).length}`,
                byLine(me),
              ]}
              after="Released by the sample cascade rule (not signed): broader agents only when the narrower ones are resistant."
            />
            <Side label="Disk diffusion">
              <span className="text-cap text-tk-ink-2">{DISK_METHOD}</span>
            </Side>
            <Side label="Categories">
              <span className="text-cap text-tk-ink-2">
                {SIRS.map((k) => `${k} ${SIR_WORD[k].toLowerCase()}`).join(" · ")} (CLSI).
              </span>
              <span className="text-cap text-tk-ink-3">
                {INTRINSIC.length
                  ? `Intrinsic resistance: ${INTRINSIC.length} rows loaded.`
                  : "Intrinsic resistance (M100 Appendix B): not loaded, not verified."}
              </span>
            </Side>
          </>
        }
      >
        <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
          {views.map((v, i) => (
            <AstLine
              key={v.row.ab}
              c={c}
              orgId={iso.org}
              v={v}
              onChange={(patch) => set(i, patch)}
            />
          ))}
        </ul>
      </DialogCols>
    </FormDialog>
  );
}

function AstLine({
  c,
  orgId,
  v,
  onChange,
}: {
  c: Culture;
  orgId: Parameters<typeof bpFor>[0];
  v: RowView;
  onChange: (p: Partial<AstRow>) => void;
}) {
  const b = bpFor(orgId, v.row.ab, ctxOf(c.type));
  const name = ABS[v.row.ab].name;
  const methods: { value: Method; label: string }[] = [
    { value: "disk", label: "Disk, mm" },
    { value: "mic", label: "MIC, mg/L" },
  ];
  const r = v.read;
  const micNote = v.row.method === "mic" ? r.note : undefined;
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-ui text-tk-ink font-semibold">{name}</span>
        <span className="text-cap text-tk-ink-3 min-w-0">{r.basis}</span>
      </div>
      <div className="grid items-end gap-3 @xl:grid-cols-[auto_minmax(0,9rem)_minmax(0,1fr)]">
        <Segments
          label={`${name} method`}
          value={v.row.method}
          onChange={(m) => onChange({ method: m, hand: undefined })}
          options={methods}
        />
        <Field label={v.row.method === "disk" ? "Zone" : "MIC"}>
          {(ids) => (
            <Input
              {...ids}
              inputMode="decimal"
              unit={UNIT[v.row.method]}
              value={v.row.raw}
              placeholder="Not tested"
              onChange={(e) => onChange({ raw: e.target.value })}
            />
          )}
        </Field>
        <div className="flex min-w-0 flex-col gap-0.5">
          {v.row.raw.trim() ? (
            <SirCell v={v} />
          ) : (
            <span className="text-cap text-tk-ink-3">
              {r.none ? "No breakpoint set" : "Not tested"}
            </span>
          )}
        </div>
      </div>
      {micNote || (v.row.raw.trim() && r.why) ? (
        <ul className="text-cap text-tk-ink-2 m-0 flex list-none flex-col gap-0.5 p-0">
          {v.row.raw.trim() && r.why ? <li>{r.why}: choose by hand.</li> : null}
          {micNote ? <li>{micNote}</li> : null}
        </ul>
      ) : null}
      {v.row.raw.trim() && r.none ? (
        <div className="grid gap-3 @xl:grid-cols-[auto_minmax(0,1fr)]">
          <ChipPick<Sir>
            label="Choose by hand"
            value={v.row.hand?.cat ?? ""}
            onChange={(cat) => onChange({ hand: { cat, why: v.row.hand?.why ?? "" } })}
            options={SIRS.map((k) => ({ value: k, label: k }))}
          />
          <TextField
            label="Reason"
            value={v.row.hand?.why ?? ""}
            onChange={(why) => onChange({ hand: { cat: v.row.hand?.cat, why } })}
            placeholder="Who decided and on what basis"
          />
        </div>
      ) : null}
      {v.row.raw.trim() ? (
        <span className={cx("flex flex-wrap items-center gap-2", NUM)}>
          <Checkbox
            label="Report to the clinician"
            checked={v.release}
            onChange={(e) => onChange({ release: e.target.checked })}
          />
          {b && v.row.release === undefined ? (
            <span className="text-cap text-tk-ink-3">By the cascade rule</span>
          ) : null}
        </span>
      ) : null}
    </li>
  );
}
