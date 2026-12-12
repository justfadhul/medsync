/**
 * The recall job: one page from "block the batch" to "close the recall". Step 1 takes it off every shelf
 * (quarantine what we hold, tell each ward, the ward returns it); step 2 tells each patient who got the batch.
 * It closes only when nothing is on a shelf and every patient has an outcome. Reached from Medicines (a view of
 * that page), from Today and from Main store › Quarantine and losses. The patients are a sample list.
 */
import type { PharmState, PlaceId, Recall, RecallOutcome } from "./pharmacy-data";
import { ArrowLeftIcon, BanIcon } from "lucide-react";

import { Button, Chip, Code, ICON, Tag } from "@/components/tether-kit";
import { Inset, Line, Lines, Panel, Quiet, Who } from "./desk-frame";
import { medName, NOW, placeName, PTS } from "./pharmacy-data";
import { usePharm } from "./pharmacy-desk";
import { cost } from "./pharmacy-store-logic";

const WARDS: PlaceId[] = ["wardA", "wardB"];
const OUTCOMES: RecallOutcome[] = ["Phoned", "SMS sent", "Not reachable"];

/** Where the batch still sits, by place, with the units there. */
export function recallHeld(s: PharmState, r: Recall) {
  const by = new Map<PlaceId, number>();
  for (const b of s.batches)
    if (b.med === r.med && b.batch === r.batch && b.units > 0 && b.place !== "quar")
      by.set(b.place, (by.get(b.place) ?? 0) + b.units);
  return [...by].map(([place, units]) => ({ place, units }));
}

/** Where the recall stands, in one line. */
export function recallLeft(s: PharmState, r: Recall) {
  if (r.status === "closed") return `Closed ${r.closed ?? ""}`.trim();
  const held = recallHeld(s, r);
  if (held.length)
    return `${held.reduce((n, x) => n + x.units, 0)} units still on shelves at ${held.map((x) => placeName(x.place)).join(", ")}`;
  const left = r.patients.filter((p) => !r.contacts[p.id]).length;
  if (left) return `${left} of ${r.patients.length} patients still to tell`;
  return "Everything found: ready to close";
}

/** The patients a batch was handed to. The preview has no hand-over ledger per batch, so this is a sample. */
export function samplePatients(batch: string): Recall["patients"] {
  const ids = Object.keys(PTS);
  const h = [...batch].reduce((n, c) => n + c.charCodeAt(0), 0);
  const days = ["Mon 7 Dec, 11:20", "Tue 8 Dec, 15:05", "Thu 10 Dec, 09:40"];
  return [0, 1, 2].map((i) => ({
    id: `rp${i}`,
    pt: ids[(h + i * 3) % ids.length]!,
    qty: [12, 30, 8][i]!,
    at: days[i]!,
    from: "disp" as PlaceId,
  }));
}

/** Start a recall: block the batch everywhere and open the job. Returns the recall's id. */
export function startRecall(d: PharmState, me: string, med: string, batch: string, why: string) {
  for (const b of d.batches) if (b.med === med && b.batch === batch) b.recalled = true;
  d.seq += 1;
  const id = `RC-${String(d.seq).padStart(3, "0")}`;
  d.recalls = [
    {
      id,
      med,
      batch,
      why,
      opened: `Today ${NOW.time}`,
      by: me,
      status: "open",
      told: {},
      patients: samplePatients(batch),
      contacts: {},
    },
    ...(d.recalls ?? []),
  ];
  d.audit.unshift({
    id: `a${d.seq}`,
    at: NOW.time,
    today: true,
    who: me,
    cat: "Stock movement",
    action: "Recall started",
    details: `${medName(med)} · batch ${batch} blocked everywhere: ${why}`,
    witness: null,
    tags: [],
  });
  return id;
}

function log(d: PharmState, me: string, action: string, details: string) {
  d.seq += 1;
  d.audit.unshift({
    id: `a${d.seq}`,
    at: NOW.time,
    today: true,
    who: me,
    cat: "Stock movement",
    action,
    details,
    witness: null,
    tags: [],
  });
}

/** Move a place's units of the batch into the store's quarantine list. */
function toQuarantine(d: PharmState, r: Recall, place: PlaceId, how: string) {
  let n = 0;
  for (const b of d.batches)
    if (b.med === r.med && b.batch === r.batch && b.place === place && b.units > 0) {
      n += b.units;
      b.units = 0;
    }
  if (!n) return 0;
  d.seq += 1;
  d.store.quar.unshift({
    id: `q${d.seq}`,
    med: r.med,
    batch: r.batch,
    why: `Recall ${r.id}: ${how}`,
    qty: n,
    value: n * cost(r.med),
  });
  return n;
}

export function RecallPage({ id, onBack }: { id: string; onBack: () => void }) {
  const { s, mut, say, me } = usePharm();
  const r = s.recalls?.find((x) => x.id === id);
  if (!r)
    return (
      <>
        <span>
          <Button
            size="s"
            tone="ghost"
            onClick={onBack}
            icon={<ArrowLeftIcon {...ICON} className="size-4" />}
          >
            Medicines and supplies
          </Button>
        </span>
        <Quiet>No such recall.</Quiet>
      </>
    );
  const held = recallHeld(s, r);
  const ours = held.filter((x) => !WARDS.includes(x.place));
  const wards = held.filter((x) => WARDS.includes(x.place));
  const quar = s.store.quar.filter((q) => q.batch === r.batch && q.med === r.med);
  const left = r.patients.filter((p) => !r.contacts[p.id]);
  const closed = r.status === "closed";
  const change = (fn: (x: Recall, d: PharmState) => void) =>
    mut((d) => fn(d.recalls!.find((x) => x.id === r.id)!, d));
  const blocker = held.length
    ? "Take it off every shelf first"
    : left.length
      ? `Give an outcome for ${left.length} more ${left.length === 1 ? "patient" : "patients"}`
      : undefined;

  return (
    <>
      <div className="flex flex-col gap-2">
        <span>
          <Button
            size="s"
            tone="ghost"
            onClick={onBack}
            icon={<ArrowLeftIcon {...ICON} className="size-4" />}
          >
            Medicines and supplies
          </Button>
        </span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="text-title text-tk-ink m-0 font-semibold">
            Recall: {medName(r.med)} · batch <Code>{r.batch}</Code>
          </h2>
          <Tag state={closed ? "done" : "doing"}>{closed ? `Closed ${r.closed}` : "Open"}</Tag>
        </div>
        <span className="text-cap text-tk-ink-3">
          {r.id} · {r.why} · opened {r.opened} by {r.by}
        </span>
      </div>

      <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel
            title="1 · Take it off every shelf"
            count={held.length}
            actions={
              ours.length && !closed ? (
                <Button
                  size="s"
                  tone="primary"
                  onClick={() => {
                    change((x, d) => {
                      for (const o of ours) toQuarantine(d, x, o.place, "held by us");
                      log(
                        d,
                        me,
                        "Recall: quarantined",
                        `${medName(x.med)} · ${x.batch} · ${ours.map((o) => placeName(o.place)).join(", ")}`,
                      );
                    });
                    say(`Quarantined at ${ours.map((o) => placeName(o.place)).join(" and ")}.`);
                  }}
                >
                  Quarantine everything we hold
                </Button>
              ) : undefined
            }
          >
            <Lines label="Where the batch is">
              {held.length === 0 ? (
                <Line
                  title="Nothing left on any shelf"
                  tags={<Tag state="done">Off every shelf</Tag>}
                />
              ) : null}
              {ours.map((x) => (
                <Line
                  key={x.place}
                  title={placeName(x.place)}
                  note={`${x.units} units on the shelf`}
                  tags={<Tag>To quarantine</Tag>}
                />
              ))}
              {wards.map((x) => {
                const told = r.told[x.place];
                return (
                  <Line
                    key={x.place}
                    title={placeName(x.place)}
                    note={`${x.units} units on the ward${told ? ` · told ${told}` : ""}`}
                    tags={told ? <Tag state="live">Told, to return</Tag> : <Tag>To tell</Tag>}
                    action={
                      closed ? undefined : told ? (
                        <Button
                          size="s"
                          onClick={() => {
                            change((y, d) => {
                              toQuarantine(d, y, x.place, `returned by ${placeName(x.place)}`);
                              log(
                                d,
                                "Harriet Achieng",
                                "Recall: returned by the ward",
                                `${medName(y.med)} · ${y.batch} · ${placeName(x.place)} to the store's quarantine`,
                              );
                            });
                            say(`${placeName(x.place)} returned it to the store's quarantine.`);
                          }}
                        >
                          Ward returns it (demo)
                        </Button>
                      ) : (
                        <Button
                          size="s"
                          onClick={() => {
                            change((y, d) => {
                              y.told[x.place] = NOW.time;
                              log(d, me, "Recall: ward told", `${y.batch} · ${placeName(x.place)}`);
                            });
                            say(`${placeName(x.place)} told on their Today list.`);
                          }}
                        >
                          Tell the ward
                        </Button>
                      )
                    }
                  />
                );
              })}
            </Lines>
            {quar.length ? (
              <Quiet>
                In the store&apos;s quarantine: {quar.reduce((n, q) => n + q.qty, 0)} units. Return
                to the supplier follows the supplier&apos;s instructions (Main store › Quarantine).
              </Quiet>
            ) : null}
          </Panel>

          <Panel
            title="2 · Tell each patient who got it"
            count={left.length}
            aside={`From the hand-overs of batch ${r.batch}. Sample patients.`}
          >
            {r.patients.length ? (
              <Lines label="Patients who got the batch">
                {r.patients.map((p) => {
                  const pt = PTS[p.pt]!;
                  const got = r.contacts[p.id];
                  return (
                    <Line
                      key={p.id}
                      title={<Who name={pt.name} id={pt.no} more={pt.who} />}
                      note={`${p.qty} units · handed over ${p.at} at ${placeName(p.from)}`}
                      tags={got ? <Tag state="done">{got}</Tag> : <Tag>To tell</Tag>}
                      action={
                        <span
                          role="group"
                          aria-label={`Outcome for ${pt.name}`}
                          className="flex flex-wrap gap-1.5"
                        >
                          {OUTCOMES.map((o) => (
                            <Chip
                              key={o}
                              selected={got === o}
                              disabledReason={closed ? "The recall is closed" : undefined}
                              onClick={() =>
                                change((y, d) => {
                                  y.contacts[p.id] = o;
                                  log(
                                    d,
                                    me,
                                    "Recall: patient told",
                                    `${pt.name} (${pt.no}) · ${o}`,
                                  );
                                })
                              }
                            >
                              {o}
                            </Chip>
                          ))}
                        </span>
                      }
                    />
                  );
                })}
              </Lines>
            ) : (
              <Quiet>No patient received this batch.</Quiet>
            )}
          </Panel>
        </div>

        <aside className="flex min-w-0 flex-col gap-4" aria-label="Where the recall stands">
          <Panel title="Where it stands" pad>
            <p className="text-ui text-tk-ink m-0 font-medium">{recallLeft(s, r)}</p>
            {closed ? null : (
              <span>
                <Button
                  tone="primary"
                  disabledReason={blocker}
                  onClick={() => {
                    change((y, d) => {
                      y.status = "closed";
                      y.closed = `today ${NOW.time}`;
                      log(d, me, "Recall closed", `${medName(y.med)} · batch ${y.batch} · ${y.id}`);
                    });
                    say("Recall closed. It stays on the record.");
                  }}
                >
                  Close the recall
                </Button>
              </span>
            )}
            <p className="text-cap text-tk-ink-3 m-0">
              It closes when nothing is on a shelf and every patient has an outcome. Not reachable
              counts, and stays on the record.
            </p>
          </Panel>
          <Inset>
            <span className="flex items-center gap-1.5 font-medium">
              <BanIcon {...ICON} className="text-tk-ink-3 size-4" />
              Blocked everywhere
            </span>
            <span className="text-cap text-tk-ink-2">
              The batch cannot be handed over, issued or picked as first to expire.
            </span>
          </Inset>
        </aside>
      </div>
    </>
  );
}

/** Open recalls as rows, for Main store and anywhere else that lists them. */
export function RecallList() {
  const { s, go } = usePharm();
  const all = s.recalls ?? [];
  const open = all.filter((r) => r.status === "open");
  return (
    <Panel title="Recalls" count={open.length} aside="One job per batch, until it is closed.">
      {all.length ? (
        <Lines label="Recalls">
          {all.map((r) => (
            <Line
              key={r.id}
              title={`${medName(r.med)} · batch ${r.batch}`}
              note={`${r.id} · ${r.why} · ${recallLeft(s, r)}`}
              tags={
                <Tag state={r.status === "open" ? "doing" : "done"}>
                  {r.status === "open" ? "Open" : "Closed"}
                </Tag>
              }
              action={
                <Button
                  size="s"
                  aria-label={`Open recall ${r.id}`}
                  onClick={() => go("medicines", `recall:${r.id}`)}
                >
                  Open
                </Button>
              }
            />
          ))}
        </Lines>
      ) : (
        <Quiet>
          No recall. Start one from a medicine&apos;s Batches tab, or Start › Recall a batch.
        </Quiet>
      )}
    </Panel>
  );
}
