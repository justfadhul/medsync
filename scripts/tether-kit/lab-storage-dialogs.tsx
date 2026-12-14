/**
 * Sample storage dialogs: store one or a batch (scan or tick, pick unit and box, next free position suggested),
 * ask for a stored sample back, check it out and in, dispose of a batch with a method and a witness, place or
 * release a legal or investigation hold, and the lead's assessment after a temperature excursion (linked to a
 * nonconformity). Every act goes to the sample's own events and to the audit trail.
 */
import type { Nc } from "./lab-data";
import type { Decision, HoldKind, Method, StPlace, Why } from "./lab-storage-data";
import { useState } from "react";

import { Button, Code, cx, Input, NUM, Select, StatusTag } from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, Inset, PickField, TextField } from "./desk-frame";
import { DialogCols, Related, Side } from "./desk-parts";
import { LEAD_ONLY, log, NOW, STAFF, TESTS, useLab } from "./lab-data";
import { byLine, opts, Recorded } from "./lab-parts";
import {
  boxOf,
  boxWord,
  capacity,
  DECISION_WORD,
  excursionsOf,
  freeFrom,
  HOLD_WORD,
  isDue,
  KEEP_WORD,
  METHOD_NOTE,
  METHOD_WORD,
  NOW_T,
  placeWord,
  posWord,
  retainOf,
  rule,
  toStore,
  whenWord,
  WHY_WORD,
} from "./lab-storage-data";

export function StorageDialogs() {
  const { ask, setAsk } = useLab();
  if (ask?.kind !== "st") return null;
  const close = () => setAsk(null);
  const key = `${ask.act}:${ask.id ?? ""}:${(ask.ids ?? []).join(",")}`;
  switch (ask.act) {
    case "store":
      return <StoreDialog key={key} ids={ask.ids} at={ask.at} onClose={close} />;
    case "retrieve":
      return <RetrieveDialog key={key} id={ask.id!} onClose={close} />;
    case "checkout":
    case "checkin":
      return <CheckDialog key={key} id={ask.id!} out={ask.act === "checkout"} onClose={close} />;
    case "dispose":
      return <DisposeDialog key={key} ids={ask.ids ?? []} onClose={close} />;
    case "hold":
      return <HoldDialog key={key} id={ask.id!} onClose={close} />;
    case "assess":
      return <AssessDialog key={key} id={ask.id!} onClose={close} />;
  }
}

/* ─── Store ──────────────────────────────────────────────────────────────────────────────────────── */

function StoreDialog({ ids, at, onClose }: { ids?: string[]; at?: StPlace; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const st = s.store;
  const cands = toStore(s);
  const [picked, setPicked] = useState<string[]>(ids ?? []);
  const [scan, setScan] = useState("");
  const [err, setErr] = useState("");
  const first = cands.find((c) => c.id === picked[0]);
  const fit = first ? st.units.find((u) => u.kind === rule(first.rule).place) : undefined;
  const [unitId, setUnitId] = useState(at?.unit ?? fit?.id ?? st.units[0]!.id);
  const unit = st.units.find((u) => u.id === unitId)!;
  const boxes = unit.racks.flatMap((r) => r.boxes);
  const [boxId, setBoxId] = useState(at?.box ?? boxes[0]!.id);
  const box = boxes.find((b) => b.id === boxId) ?? boxes[0]!;
  const free = freeFrom(st, unit.id, box.id);
  const [startRaw, setStart] = useState<string>(at ? String(at.pos) : "");
  const start = free.includes(Number(startRaw)) ? Number(startRaw) : (free[0] ?? -1);
  const slots = freeFrom(st, unit.id, box.id, Math.max(0, start)).slice(0, picked.length);
  const rows = picked.map((id, i) => ({ c: cands.find((x) => x.id === id)!, pos: slots[i] }));
  const add = (raw: string) => {
    const id = raw.trim().toUpperCase();
    if (!id) return;
    const stored = st.samples.find((x) => x.id === id && x.state !== "disposed");
    const c = cands.find((x) => x.id === id);
    const sp = s.specs.find((x) => x.id === id);
    setErr(
      picked.includes(id)
        ? `${id} is on the list already`
        : stored
          ? `${id} is stored already: ${placeWord(st, stored.place)}`
          : c
            ? ""
            : sp && sp.stage !== "released"
              ? `${id} is not released yet`
              : sp
                ? `${id} is not kept by the policy`
                : `${id} is not a released specimen or isolate`,
    );
    if (c && !picked.includes(id)) setPicked([...picked, id]);
    setScan("");
  };
  const short = picked.length > slots.length;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Store samples"
      submit={picked.length > 1 ? `Store ${picked.length}` : "Store"}
      missing={
        !picked.length
          ? "Scan or tick a sample"
          : short
            ? `Only ${slots.length} free from ${start < 0 ? "here" : posWord(box, start)} in ${boxWord(st, { unit: unit.id, box: box.id })}`
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          for (const r of rows) {
            const place: StPlace = {
              unit: unit.id,
              rack: unit.racks.find((k) => k.boxes.some((b) => b.id === box.id))!.id,
              box: box.id,
              pos: r.pos!,
            };
            d.store.samples.push({
              id: r.c.id,
              pt: r.c.pt,
              test: r.c.test,
              rule: r.c.rule,
              section: r.c.section,
              reported: r.c.reported,
              stored: NOW_T,
              storedBy: me,
              retain: retainOf(r.c.rule, r.c.reported),
              place,
              state: "stored",
              events: [{ t: NOW_T, what: `Stored at ${box.id}, ${posWord(box, r.pos!)}`, by: me }],
            });
            log(d, me, "Bench", "Stored", `${r.c.id} · ${placeWord(d.store, place)}`);
          }
        });
        say(
          rows.length === 1
            ? `${rows[0]!.c.id} stored at ${boxWord(st, { unit: unit.id, box: box.id })}, ${posWord(box, rows[0]!.pos!)}.`
            : `${rows.length} samples stored in ${boxWord(st, { unit: unit.id, box: box.id })}.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`${unit.name} · ${boxWord(st, { unit: unit.id, box: box.id })}`}
            lines={[
              ...rows.map(
                (r) =>
                  `${r.c.id} → ${r.pos === undefined ? "no free place" : posWord(box, r.pos)} · keep until ${(() => {
                    const t = retainOf(r.c.rule, r.c.reported);
                    return t === null ? "not set" : whenWord(t);
                  })()}`,
              ),
              ...rows
                .filter((r) => rule(r.c.rule).place !== unit.kind)
                .map(
                  (r) =>
                    `${r.c.id} usually goes to the ${KEEP_WORD[rule(r.c.rule).place].toLowerCase()} (the lab's own setting)`,
                ),
              !rows.length && "Nothing chosen yet",
              byLine(me),
            ]}
            after="Written to each sample's events and the audit trail"
          />
        }
      >
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">Scan or type a lab number</span>
          <span className="flex flex-wrap items-center gap-2">
            <Input
              aria-label="Lab number"
              placeholder="LB-0000"
              value={scan}
              onChange={(e) => setScan(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add(scan);
                }
              }}
              className="w-40"
            />
            <Button size="s" onClick={() => add(scan)}>
              Add
            </Button>
          </span>
          {err ? <span className="text-cap text-tk-ink font-medium">{err}</span> : null}
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">Waiting to be stored</span>
          {cands.length ? (
            <span role="group" aria-label="Waiting to be stored" className="flex flex-wrap gap-1">
              {cands.map((c) => {
                const on = picked.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setPicked(on ? picked.filter((x) => x !== c.id) : [...picked, c.id])
                    }
                    className={cx(
                      "text-cap rounded-ctl ease-tk inline-flex min-h-7 items-center gap-1 border px-2 transition-colors duration-100 motion-reduce:transition-none",
                      on
                        ? "border-tk-ink bg-tk-ink text-tk-surface"
                        : "border-tk-line text-tk-ink-2 hover:bg-tk-hover",
                    )}
                  >
                    <span className={NUM}>{c.id}</span>
                    <span className={on ? "opacity-80" : "text-tk-ink-3"}>
                      {rule(c.rule).type.split(",")[0]}
                    </span>
                  </button>
                );
              })}
            </span>
          ) : (
            <span className="text-cap text-tk-ink-3">Nothing else is waiting.</span>
          )}
        </div>
        <div className="grid gap-3 @md:grid-cols-3">
          <PickField
            label="Unit"
            value={unitId}
            onChange={(v) => {
              setUnitId(v);
              setBoxId(st.units.find((u) => u.id === v)!.racks[0]!.boxes[0]!.id);
              setStart("");
            }}
            options={st.units.map((u) => ({ value: u.id, label: u.name }))}
          />
          <PickField
            label="Rack and box"
            value={box.id}
            onChange={(v) => {
              setBoxId(v);
              setStart("");
            }}
            options={unit.racks.flatMap((r) =>
              r.boxes.map((b) => ({
                value: b.id,
                label: `${r.name} · ${b.name} · ${freeFrom(st, unit.id, b.id).length} free`,
              })),
            )}
          />
          <PickField
            label="From position"
            hint={free.length ? `Next free: ${posWord(box, free[0]!)}` : "This box is full"}
            value={start < 0 ? "" : String(start)}
            onChange={setStart}
            options={free.map((p) => ({ value: String(p), label: posWord(box, p) }))}
          />
        </div>
        <span className={cx("text-cap text-tk-ink-3", NUM)}>
          {boxWord(st, { unit: unit.id, box: box.id })}: {capacity(box) - free.length} of{" "}
          {capacity(box)} taken
        </span>
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Ask for a stored sample ────────────────────────────────────────────────────────────────────── */

function RetrieveDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, go, setAsk } = useLab();
  const x = s.store.samples.find((y) => y.id === id)!;
  const [why, setWhy] = useState<Why | "">("");
  const [testId, setTest] = useState("");
  const [who, setWho] = useState("");
  const [note, setNote] = useState("");
  const tname = TESTS.find((t) => t.id === testId)?.name;
  const needTest = why === "addon";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Ask for ${x.id}`}
      submit="Ask for it"
      missing={
        x.state !== "stored"
          ? "It is not in store"
          : !why
            ? "Say what it is for"
            : needTest && !testId
              ? "Pick the add-on test"
              : !who.trim()
                ? "Say who asked"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          const rid = `RQ-${d.seq}`;
          d.store.retrievals.unshift({
            id: rid,
            sample: x.id,
            why: why as Why,
            test: tname,
            askedBy: who.trim(),
            t: NOW_T,
            note: note.trim() || undefined,
            state: "asked",
          });
          const y = d.store.samples.find((z) => z.id === x.id)!;
          y.events.push({
            t: NOW_T,
            what: `Asked for: ${WHY_WORD[why as Why].toLowerCase()}${tname ? `, ${tname}` : ""} (${rid}), for ${who.trim()}`,
            by: me,
          });
          log(
            d,
            me,
            "Bench",
            "Asked for a stored sample",
            `${x.id} · ${WHY_WORD[why as Why]}${tname ? ` · ${tname}` : ""}`,
          );
        });
        say(`${x.id} asked for. Check it out on Find and retrieve.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`${x.id} · ${x.pt.name}`}
              lines={[
                placeWord(s.store, x.place),
                why && `For: ${WHY_WORD[why]}${tname ? `, ${tname}` : ""}`,
                who.trim() && `Asked by ${who.trim()}`,
                byLine(me),
              ]}
            />
            {why === "addon" ? (
              <Side label="Stability for an add-on">
                <span className="text-cap text-tk-ink-2">
                  Not set — ask the section lead. The catalogue gives no add-on stability for{" "}
                  {tname ?? "this test"}.
                </span>
              </Side>
            ) : null}
            {why === "referral" ? (
              <Side label="Referral">
                <span className="text-cap text-tk-ink-2">
                  Pack it on Send-outs once it is checked out.
                </span>
                <span>
                  <Button
                    size="s"
                    onClick={() => {
                      setAsk(null);
                      go("sendouts", "to_refer");
                    }}
                  >
                    Open Send-outs
                  </Button>
                </span>
              </Side>
            ) : null}
            {why === "investigation" && !x.hold ? (
              <Side label="Investigation">
                <span className="text-cap text-tk-ink-2">
                  To stop it being disposed of, place an investigation hold as well.
                </span>
              </Side>
            ) : null}
          </>
        }
      >
        <Inset>
          <span className="font-medium">
            {x.pt.name} · {x.pt.no}
          </span>
          <span className="text-cap text-tk-ink-2">
            <Code>{x.id}</Code> · {x.test} · {rule(x.rule).type}
          </span>
          <span className="text-cap text-tk-ink-2">
            Stored {whenWord(x.stored)} · keep until{" "}
            {x.retain === null ? "not set" : whenWord(x.retain)}
          </span>
        </Inset>
        <ChipPick<Why>
          label="What it is for"
          value={why}
          onChange={setWhy}
          options={opts(WHY_WORD)}
        />
        {why === "addon" || why === "repeat" || why === "referral" ? (
          <PickField
            label={why === "addon" ? "Add-on test" : "Test"}
            hint={why === "addon" ? undefined : "Optional"}
            value={testId}
            onChange={setTest}
            placeholder="Pick a test"
            options={TESTS.map((t) => ({ value: t.id, label: t.name }))}
          />
        ) : null}
        <TextField label="Asked by" placeholder="Dr …, or the ward" value={who} onChange={setWho} />
        <TextField label="Note" optional value={note} onChange={setNote} rows={2} />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Check out and in ───────────────────────────────────────────────────────────────────────────── */

function CheckDialog({ id, out, onClose }: { id: string; out: boolean; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const r = s.store.retrievals.find((y) => y.id === id)!;
  const x = s.store.samples.find((y) => y.id === r.sample)!;
  const [who, setWho] = useState<string>(me);
  const [note, setNote] = useState("");
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`${out ? "Check out" : "Check in"} · ${x.id}`}
      submit={out ? "Check out" : "Check in"}
      onSubmit={() => {
        mut((d) => {
          const rr = d.store.retrievals.find((y) => y.id === id)!;
          const y = d.store.samples.find((z) => z.id === x.id)!;
          if (out) {
            rr.state = "out";
            rr.out = { by: who, t: NOW_T };
            y.state = "out";
          } else {
            rr.state = "back";
            rr.back = { by: who, t: NOW_T, note: note.trim() || undefined };
            y.state = "stored";
          }
          y.events.push({
            t: NOW_T,
            what: `${out ? "Checked out" : "Checked back in"} (${id})${note.trim() ? `: ${note.trim()}` : ""}`,
            by: who,
          });
          log(
            d,
            me,
            "Bench",
            out ? "Stored sample checked out" : "Stored sample checked in",
            `${x.id} · ${who}`,
          );
        });
        say(
          out
            ? `${x.id} checked out to ${who}.`
            : `${x.id} back at ${placeWord(s.store, x.place)}.`,
        );
        onClose();
      }}
    >
      <Inset>
        <span className="font-medium">
          {x.pt.name} · {x.pt.no}
        </span>
        <span className="text-cap text-tk-ink-2">
          <Code>{x.id}</Code> · {WHY_WORD[r.why]}
          {r.test ? `, ${r.test}` : ""} · asked by {r.askedBy}
        </span>
        <span className="text-cap text-tk-ink-2">{placeWord(s.store, x.place)}</span>
      </Inset>
      <PickField
        label={out ? "Taken by" : "Brought back by"}
        value={who}
        onChange={setWho}
        options={STAFF.map((p) => ({ value: p.name, label: `${p.name} · ${p.role}` }))}
      />
      {out ? null : (
        <TextField
          label="Note"
          optional
          placeholder="Aliquot taken, volume left…"
          value={note}
          onChange={setNote}
        />
      )}
      <span className="text-cap text-tk-ink-3">
        {out
          ? `Its place stays kept for it. At ${NOW.time}, into its events and the audit trail.`
          : `Back to the same place at ${NOW.time}, into its events and the audit trail.`}
      </span>
    </FormDialog>
  );
}

/* ─── Dispose ────────────────────────────────────────────────────────────────────────────────────── */

function DisposeDialog({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const all = ids.map((id) => s.store.samples.find((y) => y.id === id)!).filter(Boolean);
  const ok = all.filter((x) => isDue(x) && !x.hold);
  const blocked = all.filter((x) => !ok.includes(x));
  const guess: Method | "" = ok.every((x) => x.section === "micro")
    ? "autoclave"
    : ok.every((x) => rule(x.rule).place === "room")
      ? "sharps"
      : ok.every((x) => rule(x.rule).place !== "room" && x.section !== "micro")
        ? "incinerate"
        : "";
  const [method, setMethod] = useState<Method | "">(guess);
  const [witness, setWitness] = useState("");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Dispose of ${ok.length} sample${ok.length === 1 ? "" : "s"}`}
      submit="Dispose"
      missing={
        !ok.length
          ? "Nothing here can be disposed of"
          : !method
            ? "Pick the method"
            : !witness
              ? "Pick the witness"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          const did = `DS-${d.seq}`;
          d.store.disposals.unshift({
            id: did,
            t: NOW_T,
            by: me,
            witness,
            method: method as Method,
            ids: ok.map((x) => x.id),
          });
          for (const x of ok) {
            const y = d.store.samples.find((z) => z.id === x.id)!;
            y.state = "disposed";
            y.events.push({ t: NOW_T, what: `Disposed (${did}), witnessed by ${witness}`, by: me });
          }
          log(
            d,
            me,
            "Bench",
            "Stored samples disposed",
            `${did} · ${ok.length} · ${METHOD_WORD[method as Method]} · witness ${witness}`,
          );
        });
        say(`${ok.length} disposed of and logged.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`Disposal of ${ok.length}`}
              lines={[method && METHOD_WORD[method], witness && `Witness ${witness}`, byLine(me)]}
              after="Each slot is free again once disposed of"
            />
            {blocked.length ? (
              <Side label="Left out">
                <Related
                  empty=""
                  rows={blocked.map((x) => ({
                    key: x.id,
                    title: x.id,
                    note: x.hold
                      ? `${HOLD_WORD[x.hold.kind]}: ${x.hold.why} (${x.hold.by})`
                      : "Not past its retain-until date",
                  }))}
                />
              </Side>
            ) : null}
          </>
        }
      >
        <Side label="To dispose of">
          <Related
            empty="Nothing."
            rows={ok.map((x) => ({
              key: x.id,
              title: `${x.id} · ${x.pt.name}`,
              note: `${rule(x.rule).type} · ${placeWord(s.store, x.place)} · kept until ${whenWord(x.retain!)}`,
            }))}
          />
        </Side>
        <ChipPick<Method>
          label="Method (the lab's waste policy, demo)"
          value={method}
          onChange={setMethod}
          options={opts(METHOD_WORD)}
          note={method ? METHOD_NOTE[method] : undefined}
        />
        <PickField
          label="Witness"
          hint="A second person checks each lab number against this list"
          value={witness}
          onChange={setWitness}
          placeholder="Pick who watched"
          options={STAFF.filter((p) => p.name !== me).map((p) => ({
            value: p.name,
            label: `${p.name} · ${p.role}`,
          }))}
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Hold ───────────────────────────────────────────────────────────────────────────────────────── */

function HoldDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const x = s.store.samples.find((y) => y.id === id)!;
  const release = !!x.hold;
  const [kind, setKind] = useState<HoldKind | "">("");
  const [why, setWhy] = useState("");
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`${release ? "Release the hold" : "Place a hold"} · ${x.id}`}
      submit={release ? "Release the hold" : "Place the hold"}
      missing={
        release && !lead
          ? LEAD_ONLY
          : !release && !kind
            ? "Pick the kind of hold"
            : !why.trim()
              ? "Give the reason"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const y = d.store.samples.find((z) => z.id === id)!;
          if (release) {
            y.events.push({
              t: NOW_T,
              what: `${HOLD_WORD[y.hold!.kind]} released: ${why.trim()}`,
              by: me,
            });
            y.hold = undefined;
          } else {
            y.hold = { kind: kind as HoldKind, why: why.trim(), by: me, t: NOW_T };
            y.events.push({
              t: NOW_T,
              what: `${HOLD_WORD[kind as HoldKind]} placed: ${why.trim()}`,
              by: me,
            });
          }
          log(
            d,
            me,
            "Bench",
            release ? "Storage hold released" : "Storage hold placed",
            `${id} · ${why.trim()}`,
          );
        });
        say(release ? `Hold on ${id} released.` : `${id} on hold: it cannot be disposed of.`);
        onClose();
      }}
    >
      <Inset>
        <span className="font-medium">
          {x.pt.name} · {x.pt.no}
        </span>
        <span className="text-cap text-tk-ink-2">
          <Code>{x.id}</Code> · {x.test} · {placeWord(s.store, x.place)}
        </span>
        {x.hold ? (
          <span className="text-cap text-tk-ink-2">
            {HOLD_WORD[x.hold.kind]}: {x.hold.why} · {x.hold.by}, {whenWord(x.hold.t)}
          </span>
        ) : null}
      </Inset>
      {release ? null : (
        <ChipPick<HoldKind>
          label="Kind of hold"
          value={kind}
          onChange={setKind}
          options={opts(HOLD_WORD)}
        />
      )}
      <TextField
        label={release ? "Why it can be released" : "Reason"}
        placeholder={release ? "The case is closed…" : "Who asked, and the reference"}
        value={why}
        onChange={setWhy}
        rows={2}
      />
      <span className="text-cap text-tk-ink-3">{byLine(me)}</span>
    </FormDialog>
  );
}

/* ─── Excursion assessment ───────────────────────────────────────────────────────────────────────── */

function AssessDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const e = excursionsOf(s).find((x) => x.key === id)!;
  const [dec, setDec] = useState<Record<string, Decision | "">>(() =>
    Object.fromEntries(e.samples.map((x) => [x.id, ""])),
  );
  const [note, setNote] = useState("");
  const eqName = e.unit.eq ? s.equipment.find((q) => q.id === e.unit.eq)?.name : undefined;
  const open = s.ncs.filter(
    (n) =>
      n.status !== "closed" && n.source === "temperature" && !!eqName && n.title.includes(eqName),
  );
  const [nc, setNc] = useState<string>(open[0]?.id ?? "new");
  const left = e.samples.filter((x) => !dec[x.id]).length;
  const n = (k: Decision) => e.samples.filter((x) => dec[x.id] === k).length;
  const summary = `${n("kept")} kept, ${n("discard")} to discard, ${n("note")} kept with a note on results`;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Assess stored samples · ${e.unit.name}`}
      description={`Reading ${e.reading.slot}, ${e.reading.value}: outside ${e.band}`}
      submit="Record the assessment"
      missing={!lead ? LEAD_ONLY : left ? `Decide ${left} more` : undefined}
      onSubmit={() => {
        mut((d) => {
          let ncId = nc;
          if (nc === "new") {
            const top = Math.max(0, ...d.ncs.map((y) => Number(/\d+/.exec(y.id)?.[0] ?? 0)));
            ncId = `NC-${String(top + 1).padStart(4, "0")}`;
            const item: Nc = {
              id: ncId,
              title: `${e.unit.name} outside ${e.band} (${e.reading.value}): stored samples`,
              source: "temperature",
              phase: "pre",
              risk: "medium",
              found: `today ${NOW.time}`,
              by: me,
              owner: me,
              status: "open",
              immediate: `Stored samples assessed: ${summary}`,
              actions: [
                {
                  what: `Assessed ${e.samples.length} stored samples: ${summary}`,
                  who: me,
                  done: true,
                  kind: "correction",
                },
              ],
            };
            d.ncs.unshift(item);
          } else {
            const x = d.ncs.find((y) => y.id === nc)!;
            x.actions.push({
              what: `Assessed ${e.samples.length} stored samples: ${summary}`,
              who: me,
              done: true,
              kind: "correction",
            });
          }
          for (const x of e.samples) {
            const y = d.store.samples.find((z) => z.id === x.id)!;
            const k = dec[x.id] as Decision;
            y.excursion = {
              key: e.key,
              decision: k,
              by: me,
              t: NOW_T,
              note: note.trim() || undefined,
            };
            if (k === "discard") y.retain = Math.min(y.retain ?? NOW_T, NOW_T);
            y.events.push({
              t: NOW_T,
              what: `Excursion assessed (${ncId}): ${DECISION_WORD[k]}`,
              by: me,
            });
          }
          d.store.assessed[e.key] = { by: me, t: NOW_T, nc: ncId, note: note.trim() || undefined };
          log(
            d,
            me,
            "Bench",
            "Storage excursion assessed",
            `${e.unit.name} · ${summary} · ${ncId}`,
          );
        });
        say(`Assessment recorded${nc === "new" ? " and a nonconformity opened" : ` on ${nc}`}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`${e.unit.name} · ${e.samples.length} samples`}
            lines={[
              summary,
              n("discard") ? "Those to discard go to Due for disposal now" : null,
              nc === "new" ? "Opens a nonconformity (temperature)" : `Adds the assessment to ${nc}`,
              byLine(me),
            ]}
          />
        }
      >
        <span className="flex flex-wrap items-center gap-1.5">
          <StatusTag tone="caution">Outside the band</StatusTag>
          <span className="text-cap text-tk-ink-2">
            {e.reading.value} at the {e.reading.slot === "am" ? "morning" : "afternoon"} reading by{" "}
            {e.reading.by}
          </span>
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-cap text-tk-ink-2 font-medium">Set all</span>
          {(Object.keys(DECISION_WORD) as Decision[]).map((k) => (
            <Button
              key={k}
              size="s"
              onClick={() => setDec(Object.fromEntries(e.samples.map((x) => [x.id, k])))}
            >
              {k === "kept" ? "Kept" : k === "discard" ? "Discard" : "Note on results"}
            </Button>
          ))}
        </div>
        <ul
          aria-label="Samples to assess"
          className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0"
        >
          {e.samples.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-2 py-1.5">
              <span className="flex min-w-0 flex-1 basis-48 flex-col">
                <span className="text-ui text-tk-ink">
                  {x.id} · {x.pt.name}
                </span>
                <span className="text-cap text-tk-ink-3">
                  {rule(x.rule).type} · {boxWord(s.store, x.place)},{" "}
                  {posWord(boxOf(s.store, x.place).box, x.place.pos)}
                </span>
              </span>
              <Select
                aria-label={`Assessment for ${x.id}`}
                value={dec[x.id] ?? ""}
                onChange={(ev) => setDec({ ...dec, [x.id]: ev.target.value as Decision })}
                className="w-56 max-w-full"
              >
                <option value="">Decide…</option>
                {(Object.keys(DECISION_WORD) as Decision[]).map((k) => (
                  <option key={k} value={k}>
                    {DECISION_WORD[k]}
                  </option>
                ))}
              </Select>
            </li>
          ))}
        </ul>
        <TextField
          label="Assessment"
          optional
          placeholder="How long it was out, what the samples are for…"
          value={note}
          onChange={setNote}
          rows={2}
        />
        <PickField
          label="Nonconformity"
          value={nc}
          onChange={setNc}
          options={[
            ...open.map((x) => ({ value: x.id, label: `${x.id} · ${x.title}` })),
            { value: "new", label: "Raise a new nonconformity" },
          ]}
        />
      </DialogCols>
    </FormDialog>
  );
}
