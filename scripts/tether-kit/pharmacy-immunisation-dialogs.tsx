/**
 * The immunisation clinic's dialogs: vaccinate (doses due today, batch first to expire, site, who gave it, the next
 * visit), register a client, record a tracing call, and refill from the cold room. Every dialog is centred; the wide
 * ones put the form on the left and what will be recorded, with its checks, on the right.
 */
import type { Client, EpiDose, PharmState } from "./pharmacy-data";
import type { ReactNode } from "react";
import { useState } from "react";
import { CheckIcon, CircleIcon } from "lucide-react";

import {
  Avatar,
  Checkbox,
  Code,
  cx,
  DateField,
  Field,
  ICON,
  Label,
  Notice,
  NUM,
  RadioGroup,
  Select,
  Stepper,
} from "@/components/tether-kit";
import { FormDialog, Inset, Line, Lines, PickField, Sub, TextField } from "./desk-frame";
import { coldFigure, openExcursions } from "./pharmacy-cold";
import { NOW, STAFF } from "./pharmacy-data";
import { usePharm } from "./pharmacy-desk";
import { Flag } from "./pharmacy-flags";
import {
  ageOf,
  batchesOf,
  daysBetween,
  doseLabel,
  dueNow,
  expiryDays,
  fefo,
  fmtDate,
  fmtExpiry,
  nextNo,
  nextOnCard,
  openVialOf,
  openWord,
  TODAY,
  vaccineFor,
} from "./pharmacy-immunisation-model";

const SITES = [
  "Left thigh",
  "Right thigh",
  "Left upper arm",
  "Right upper arm",
  "By mouth",
] as const;
const stamp = () =>
  `${NOW.day.slice(0, 3)} ${NOW.day.split(" ").slice(1).join(" ").replace("December", "Dec")}, ${NOW.time}`;

/** One line of a dialog's checks: a neutral tick or ring for a step of the work, a flag for a state. */
function Check({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <li className="text-ui flex items-start gap-2">
      {done ? (
        <CheckIcon {...ICON} className="text-tk-ink mt-0.5 size-3.5 shrink-0" />
      ) : (
        <CircleIcon {...ICON} className="text-tk-ink-3 mt-0.5 size-3.5 shrink-0" />
      )}
      <span className={done ? "text-tk-ink" : "text-tk-ink-2"}>{children}</span>
    </li>
  );
}
function Side({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="flex flex-col gap-1.5">
      <span className="text-cap text-tk-ink-3 font-medium">{label}</span>
      {children}
    </section>
  );
}

/* ─── Vaccinate ─────────────────────────────────────────────────────────────────────────────────────── */

export function VaccinateDialog({
  c,
  initial,
  onClose,
}: {
  c: Client;
  /** Dose keys chosen on the card; with none, every dose due now is chosen. */
  initial?: string[];
  onClose: () => void;
}) {
  const { s, mut, say, me } = usePharm();
  const now = dueNow(c);
  const usable = (d: EpiDose) => {
    const v = vaccineFor(s, d.antigen);
    return !!v && !!fefo(v);
  };
  const [idOk, setIdOk] = useState(false);
  const [pick, setPick] = useState<Set<string>>(
    () =>
      new Set(
        (initial?.length ? initial : now.map((x) => x.key)).filter((k) => {
          const x = now.find((y) => y.key === k);
          return x && usable(x.dose);
        }),
      ),
  );
  const [batch, setBatch] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      now.map((x) => {
        const v = vaccineFor(s, x.dose.antigen);
        return [x.key, (v && fefo(v)?.no) ?? ""];
      }),
    ),
  );
  const [site, setSite] = useState<Record<string, string>>({});
  const [by, setBy] = useState<string>(me);
  const suggested = nextOnCard(c);
  const [next, setNext] = useState(suggested?.due ?? "");
  const [remind, setRemind] = useState(!!c.phone);

  const chosen = now.filter((x) => pick.has(x.key));
  const left = now.filter((x) => !pick.has(x.key));
  const noSite = chosen.find((x) => !site[x.key]);
  const noBatch = chosen.find((x) => !batch[x.key]);
  const fridge = s.fridges[0];
  const excursions = fridge ? openExcursions(s, fridge).length : 0;
  const nextOk = !suggested || (!!next && daysBetween(TODAY, next) > 0);
  const missing = !idOk
    ? "Check the client's identity first"
    : !chosen.length
      ? "Choose at least one dose"
      : noBatch
        ? `Choose the batch for ${doseLabel(noBatch.dose)}`
        : noSite
          ? `Choose the site for ${doseLabel(noSite.dose)}`
          : !nextOk
            ? next
              ? "The next visit must be after today"
              : "Give the date of the next visit"
            : undefined;
  const steps = [
    { id: "id", label: "Identity", ok: idOk },
    { id: "doses", label: "Doses", ok: chosen.length > 0 },
    { id: "batch", label: "Batch and site", ok: chosen.length > 0 && !noSite && !noBatch },
    { id: "next", label: "Next visit", ok: nextOk },
  ];
  const firstOpen = steps.findIndex((x) => !x.ok);
  const who = c.kind === "Woman" ? c.name : (c.carer ?? c.name);

  const record = () => {
    mut((d: PharmState) => {
      const k = d.clients.find((z) => z.id === c.id)!;
      for (const x of chosen) {
        const dose = k
          .visits!.find((v) => v.n === x.visit.n)!
          .doses.find((z) => z.antigen === x.dose.antigen)!;
        dose.given = { on: TODAY, batch: batch[x.key]!, site: site[x.key]!, by };
        const y = d.vaccines.find((v) => v.antigen === x.dose.antigen);
        if (!y) continue;
        y.atEpi -= 1;
        y.usedToday += 1;
        const b = y.batches?.find((z) => z.no === batch[x.key]);
        if (b && b.doses > 0) b.doses -= 1;
        if ((y.dosesPerVial ?? 1) > 1) {
          const open = d.vials.find((z) => z.vaccine === y.id && !z.discarded && z.used < z.total);
          if (open) open.used += 1;
          else {
            d.seq += 1;
            d.vials.push({
              id: `v${d.seq}`,
              vaccine: y.id,
              opened: NOW.time,
              used: 1,
              total: y.dosesPerVial!,
              batch: batch[x.key],
            });
          }
        }
      }
      k.due = "done";
      k.checkedIn ??= NOW.time;
      if (next && nextOk) k.nextVisit = next;
      if (remind && next && c.phone) {
        d.seq += 1;
        d.sms.unshift({
          id: `s${d.seq}`,
          pt: "p3",
          rule: `Immunisation visit · ${fmtDate(next, true)}`,
          status: "scheduled",
          who: `${who} · ${c.phone}`,
          note: `For ${c.name}, ${c.no}`,
        });
      }
    });
    say(
      `${chosen.length} ${chosen.length === 1 ? "dose" : "doses"} recorded for ${c.name}${next ? `. Next visit ${fmtDate(next, true)}` : ""}.`,
    );
    onClose();
  };

  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Vaccinate ${c.name}`}
      description="Each dose comes off the clinic's stock from the batch chosen. Which doses are due comes from the signed schedule; here, from the demo card."
      submit={
        chosen.length
          ? `Record ${chosen.length} ${chosen.length === 1 ? "dose" : "doses"}`
          : "Record"
      }
      missing={missing}
      onSubmit={record}
    >
      <Stepper
        label="Vaccinating"
        steps={steps.map((x, i) => ({
          id: x.id,
          label: x.label,
          state: x.ok ? "done" : i === firstOpen ? "current" : "todo",
        }))}
      />
      <div className="grid items-start gap-5 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <section aria-label="Identity" className="flex flex-col gap-2">
            <Inset>
              <span className="flex flex-wrap items-center gap-2">
                <Avatar name={c.name} size="s" />
                <span className="font-medium">{c.name}</span>
                <Code>{c.no}</Code>
              </span>
              <span className="text-cap text-tk-ink-2">
                {c.dob ? `Born ${fmtDate(c.dob)} (${ageOf(c.dob)})` : "Date of birth not recorded"}
                {c.sex ? ` · ${c.sex}` : ""}
                {c.kind !== "Woman" && c.carer ? ` · carer ${c.carer}` : ""}
              </span>
            </Inset>
            <Checkbox
              label="Identity checked: the name, date of birth and EPI number match the child health card"
              checked={idOk}
              onChange={(e) => setIdOk(e.target.checked)}
            />
          </section>

          <section aria-label="Doses to give today" className="flex flex-col gap-2">
            <Sub aside="Batch first to expire is chosen; change it if that vial is not to hand">
              Doses to give today
            </Sub>
            {now.length ? (
              <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
                {now.map((x) => {
                  const v = vaccineFor(s, x.dose.antigen);
                  const batches = v ? batchesOf(v) : [];
                  const first = v ? fefo(v) : undefined;
                  const on = pick.has(x.key);
                  const vial = v ? openVialOf(s, v.id) : undefined;
                  const b = batches.find((z) => z.no === batch[x.key]);
                  const exp = b?.expiry ? expiryDays(b.expiry) : null;
                  return (
                    <li key={x.key} className="flex flex-col gap-2 py-2">
                      <div className="flex flex-wrap items-start gap-2">
                        <span className="min-w-0 flex-1 basis-56">
                          <Checkbox
                            label={doseLabel(x.dose)}
                            note={
                              x.state === "overdue"
                                ? `Overdue since ${fmtDate(x.visit.due)} · visit ${x.visit.n}`
                                : `Due today · visit ${x.visit.n}`
                            }
                            disabledReason={
                              !v
                                ? "Not stocked at the clinic"
                                : !first
                                  ? "None in date at the clinic: refill from the cold room first"
                                  : undefined
                            }
                            checked={on}
                            onChange={(e) =>
                              setPick((p) => {
                                const n = new Set(p);
                                if (e.target.checked) n.add(x.key);
                                else n.delete(x.key);
                                return n;
                              })
                            }
                          />
                        </span>
                        {v ? <Label>{openWord(v)}</Label> : null}
                      </div>
                      {on && v ? (
                        <div className="animate-tk-in grid gap-2 pl-6 motion-reduce:animate-none @md:grid-cols-2">
                          <Field label="Batch">
                            {(ids) => (
                              <Select
                                {...ids}
                                value={batch[x.key] ?? ""}
                                onChange={(e) =>
                                  setBatch((m) => ({ ...m, [x.key]: e.target.value }))
                                }
                              >
                                {batches.map((z) => {
                                  const gone = !!z.expiry && expiryDays(z.expiry) < 0;
                                  return (
                                    <option key={z.no} value={z.no} disabled={gone}>
                                      {z.no} · {z.expiry ? fmtExpiry(z.expiry) : "no expiry"}
                                      {gone ? " · expired" : z.no === first?.no ? " · first" : ""}
                                    </option>
                                  );
                                })}
                              </Select>
                            )}
                          </Field>
                          <PickField
                            label="Site"
                            value={site[x.key] ?? ""}
                            onChange={(val) => setSite((m) => ({ ...m, [x.key]: val }))}
                            placeholder="Choose the site"
                            options={SITES.map((z) => ({ value: z, label: z }))}
                          />
                          <span className="text-cap text-tk-ink-3 flex flex-wrap items-center gap-2 @md:col-span-2">
                            {b ? (
                              <span className={NUM}>
                                {b.no === first?.no ? "First to expire" : "Not the first to expire"}
                                {` · ${b.doses} doses in this batch`}
                              </span>
                            ) : null}
                            <span className={NUM}>
                              {(v.dosesPerVial ?? 1) <= 1
                                ? "Single-dose vial"
                                : vial
                                  ? `From the vial opened at ${vial.opened}: ${vial.total - vial.used} of ${vial.total} doses left`
                                  : `Opens a new vial of ${v.dosesPerVial} doses`}
                            </span>
                            {exp != null && exp <= 31 ? (
                              <Flag tone="caution">
                                Expires in {exp} {exp === 1 ? "day" : "days"}
                              </Flag>
                            ) : null}
                          </span>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-ui text-tk-ink-3 m-0">Nothing is due today on this card.</p>
            )}
          </section>

          <div className="grid gap-3 @md:grid-cols-2">
            <PickField
              label="Given by"
              value={by}
              onChange={setBy}
              options={STAFF.map((x) => ({ value: x.name, label: `${x.name} · ${x.role}` }))}
            />
            <Field
              label="Next visit"
              hint={
                suggested
                  ? `Suggested from the card: visit ${suggested.n}, ${fmtDate(suggested.due, true)}`
                  : "No visit left on the card"
              }
            >
              {(ids) => (
                <DateField
                  {...ids}
                  value={next}
                  onChange={setNext}
                  picks={
                    suggested ? [{ label: "As on the card", value: suggested.due }] : undefined
                  }
                />
              )}
            </Field>
          </div>
          {c.phone ? (
            <Checkbox
              label={`Add an SMS reminder for ${who}`}
              note={`To ${c.phone}, in today's messages under Reminders. Nothing is sent from this preview.`}
              checked={remind}
              onChange={(e) => setRemind(e.target.checked)}
            />
          ) : (
            <Notice>No phone number on the card, so no reminder can be added.</Notice>
          )}
        </div>

        <aside
          className="flex min-w-0 flex-col gap-4 @2xl:sticky @2xl:top-0"
          aria-label="Will be recorded"
        >
          <Side label="Will be recorded as">
            <div className="bg-tk-sunk rounded-panel flex flex-col gap-2 p-3">
              <span className="text-ui text-tk-ink font-medium">
                {c.name} <Code>{c.no}</Code>
              </span>
              {chosen.length ? (
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {chosen.map((x) => (
                    <li key={x.key} className="text-ui text-tk-ink flex flex-col">
                      <span className="font-medium">{doseLabel(x.dose)}</span>
                      <span
                        className={cx("text-cap", site[x.key] ? "text-tk-ink-2" : "text-tk-ink-3")}
                      >
                        Batch {batch[x.key] || "not chosen"} · {site[x.key] || "site not chosen"}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-ui text-tk-ink-3">No dose chosen yet</span>
              )}
              <span className="text-cap text-tk-ink-2">
                Given by {by} · {fmtDate(TODAY, true)}, {NOW.time}
              </span>
              <span className="text-cap text-tk-ink-2">
                {next && nextOk
                  ? `Next visit ${fmtDate(next, true)}${remind && c.phone ? ", with an SMS reminder" : ""}`
                  : suggested
                    ? "Next visit not given yet"
                    : "No visit left on the card"}
              </span>
            </div>
          </Side>
          {chosen.length ? (
            <Side label="Clinic stock after this">
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {chosen.map((x) => {
                  const v = vaccineFor(s, x.dose.antigen)!;
                  return (
                    <li
                      key={x.key}
                      className={cx("text-cap text-tk-ink-2 flex justify-between gap-2", NUM)}
                    >
                      <span className="min-w-0">{v.name}</span>
                      <span className="text-tk-ink shrink-0">
                        {v.atEpi} → {v.atEpi - 1} doses
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Side>
          ) : null}
          <Side label="Checks">
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              <Check done={idOk}>Identity checked against the card</Check>
              <Check done={chosen.length > 0 && !noSite}>Every dose has its site</Check>
              <li className="flex flex-wrap items-center gap-2">
                <Flag tone="ok">Batches in date</Flag>
                <span className="text-cap text-tk-ink-3">Expired batches cannot be chosen</span>
              </li>
              {fridge ? (
                <li className="flex flex-wrap items-center gap-2">
                  <Flag tone={excursions ? "caution" : "ok"}>
                    {excursions ? "Fridge excursion not acted on" : "EPI fridge in range"}
                  </Flag>
                  <span className={cx("text-cap text-tk-ink-3", NUM)}>
                    {coldFigure(fridge).value}
                  </span>
                </li>
              ) : null}
              {left.length ? (
                <li className="text-cap text-tk-ink-2">
                  {left.length} {left.length === 1 ? "dose stays" : "doses stay"} on the card for
                  another visit: {left.map((x) => doseLabel(x.dose)).join(", ")}
                </li>
              ) : null}
            </ul>
          </Side>
        </aside>
      </div>
    </FormDialog>
  );
}

/* ─── Register a client ─────────────────────────────────────────────────────────────────────────────── */

/** A demo first visit by kind; on the real desk the signed schedule and the date of birth set it. */
const FIRST: Record<Client["kind"], EpiDose[]> = {
  Child: [
    { antigen: "BCG", n: 1 },
    { antigen: "OPV", n: 0 },
  ],
  Girl: [{ antigen: "HPV", n: 1 }],
  Woman: [{ antigen: "Td", n: 1 }],
};

export function RegisterDialog({
  onClose,
  onDone,
}: {
  onClose: () => void;
  /** Called with the new client's id, so the page can open their card. */
  onDone: (id: string) => void;
}) {
  const { s, mut, say } = usePharm();
  const [kind, setKind] = useState<Client["kind"] | null>("Child");
  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [sex, setSex] = useState<"" | "Female" | "Male">("");
  const [carer, setCarer] = useState("");
  const [phone, setPhone] = useState("");
  const [village, setVillage] = useState("");
  const [checkIn, setCheckIn] = useState(true);
  const no = nextNo(s);
  const needsCarer = kind !== "Woman";
  const digits = phone.replace(/\D/g, "");
  const dobOk = !!dob && daysBetween(dob, TODAY) >= 0;
  const phoneOk = !phone.trim() || digits.length === 10;
  const missing = !kind
    ? "Choose who is being registered"
    : name.trim().length < 3
      ? "Type the client's name"
      : !dob
        ? "Give the date of birth"
        : !dobOk
          ? "The date of birth cannot be after today"
          : !sex
            ? "Choose the sex"
            : needsCarer && carer.trim().length < 3
              ? "Type the carer's name"
              : !phoneOk
                ? "A phone number has 10 digits"
                : undefined;
  const first = kind ? FIRST[kind] : [];

  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Register a client"
      description="Opens an immunisation card. Any name works in this demo."
      submit={checkIn ? "Register and check in" : "Register"}
      missing={missing}
      onSubmit={() => {
        const id = `k${s.seq + 1}`;
        mut((d) => {
          d.seq += 1;
          d.clients.push({
            id,
            name: name.trim(),
            no,
            kind: kind!,
            due: "today",
            vaccine: vaccineFor(d, first[0]!.antigen)?.id ?? d.vaccines[0]!.id,
            note: "First visit",
            dob,
            sex: sex || undefined,
            carer: needsCarer ? carer.trim() : undefined,
            phone: phone.trim() || undefined,
            village: village.trim() || undefined,
            visits: [{ n: 1, due: TODAY, doses: first.map((x) => ({ ...x })) }],
            checkedIn: checkIn ? NOW.time : undefined,
          });
        });
        say(`${name.trim()} registered as ${no}${checkIn ? " and checked in" : ""}.`);
        onDone(id);
      }}
    >
      <div className="grid items-start gap-5 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <RadioGroup
            label="Who"
            value={kind}
            onChange={setKind}
            options={[
              { value: "Child", label: "Child", note: "The routine childhood schedule" },
              { value: "Girl", label: "Girl", note: "A school-age dose" },
              { value: "Woman", label: "Woman", note: "Td doses" },
            ]}
          />
          <TextField label="Name" value={name} onChange={setName} placeholder="Client Eleven-11" />
          <div className="grid gap-3 @md:grid-cols-2">
            <Field label="Date of birth" hint="From the birth notification or the card">
              {(ids) => (
                <DateField
                  {...ids}
                  value={dob}
                  onChange={setDob}
                  picks={[{ label: "Today", value: TODAY }]}
                />
              )}
            </Field>
            <PickField
              label="Sex"
              value={sex}
              onChange={setSex}
              placeholder="Choose"
              options={[
                { value: "Female", label: "Female" },
                { value: "Male", label: "Male" },
              ]}
            />
          </div>
          {needsCarer ? (
            <TextField
              label="Carer"
              value={carer}
              onChange={setCarer}
              placeholder="Parent Eleven-11"
            />
          ) : null}
          <div className="grid gap-3 @md:grid-cols-2">
            <TextField
              label="Phone"
              optional
              hint="For visit reminders"
              value={phone}
              onChange={setPhone}
              placeholder="0700 000 000"
            />
            <TextField label="Village or parish" optional value={village} onChange={setVillage} />
          </div>
          <Checkbox
            label="Check in to today's session now"
            checked={checkIn}
            onChange={(e) => setCheckIn(e.target.checked)}
          />
        </div>
        <aside
          className="flex min-w-0 flex-col gap-4 @2xl:sticky @2xl:top-0"
          aria-label="Will open as"
        >
          <Side label="Will open as">
            <div className="bg-tk-sunk rounded-panel flex flex-col gap-2 p-3">
              <span className="flex items-center gap-2">
                <Avatar name={name.trim() || "New client"} size="s" />
                <span className="flex min-w-0 flex-col">
                  <span
                    className={cx(
                      "text-ui font-medium",
                      name.trim() ? "text-tk-ink" : "text-tk-ink-3",
                    )}
                  >
                    {name.trim() || "Name not typed"}
                  </span>
                  <span className="text-cap text-tk-ink-3">
                    <Code>{no}</Code> · {kind ?? "Who not chosen"}
                  </span>
                </span>
              </span>
              <span className={cx("text-cap", dobOk ? "text-tk-ink-2" : "text-tk-ink-3")}>
                {dobOk ? `Born ${fmtDate(dob)} · ${ageOf(dob)}` : "Date of birth not given"}
                {sex ? ` · ${sex}` : ""}
              </span>
              <span className="text-cap text-tk-ink-2">
                First visit today: {first.map(doseLabel).join(" · ") || "not set"}
                {checkIn ? " · checked in" : ""}
              </span>
            </div>
          </Side>
          <Side label="Checks">
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              <Check done={name.trim().length >= 3}>Name typed</Check>
              <Check done={dobOk}>Date of birth on or before today</Check>
              <Check done={!needsCarer || carer.trim().length >= 3}>
                {needsCarer ? "Carer named" : "No carer needed"}
              </Check>
              <Check done={!!phone.trim() && phoneOk}>
                {phone.trim()
                  ? phoneOk
                    ? "Phone for reminders"
                    : "Phone needs 10 digits"
                  : "No phone: no reminders"}
              </Check>
            </ul>
          </Side>
          <Notice>
            The real card&rsquo;s visits and doses come from the signed schedule and the date of
            birth. This demo opens one first visit.
          </Notice>
        </aside>
      </div>
    </FormDialog>
  );
}

/* ─── Record a tracing call ─────────────────────────────────────────────────────────────────────────── */

type Outcome = "today" | "date" | "none" | "wrong" | "away";
const OUTCOME_WORD: Record<Outcome, string> = {
  today: "Reached: coming today",
  date: "Reached: coming on a date",
  none: "No answer",
  wrong: "Wrong or no number",
  away: "Moved away or vaccinated elsewhere",
};

export function TraceDialog({ c, onClose }: { c: Client; onClose: () => void }) {
  const { mut, say, me } = usePharm();
  const [out, setOut] = useState<Outcome | null>(null);
  const [on, setOn] = useState("");
  const [note, setNote] = useState("");
  const who = c.kind === "Woman" ? c.name : (c.carer ?? "the carer");
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Record a call: ${c.name}`}
      description={`To ${who}${c.phone ? ` on ${c.phone}` : ""}. Kept on the card with every tracing attempt.`}
      submit="Record the call"
      missing={
        !out
          ? "Choose what happened"
          : out === "date" && !(on && daysBetween(TODAY, on) > 0)
            ? "Give a date after today"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const k = d.clients.find((z) => z.id === c.id)!;
          k.traced = [
            ...(k.traced ?? []),
            {
              at: stamp(),
              how: "Call",
              outcome: `${OUTCOME_WORD[out!]}${out === "date" ? ` (${fmtDate(on, true)})` : ""}${note.trim() ? `. ${note.trim()}` : ""}`,
              by: me,
            },
          ];
          if (out === "today") k.due = "today";
          if (out === "date") {
            k.due = "week";
            k.note = `Coming back ${fmtDate(on, true)}`;
          }
        });
        say(
          out === "today"
            ? `${c.name} is on today's session.`
            : out === "date"
              ? `${c.name} is expected ${fmtDate(on, true)}.`
              : `Call recorded for ${c.name}.`,
        );
        onClose();
      }}
    >
      <RadioGroup
        label="What happened"
        value={out}
        onChange={setOut}
        options={(Object.keys(OUTCOME_WORD) as Outcome[]).map((k) => ({
          value: k,
          label: OUTCOME_WORD[k],
          note:
            k === "today"
              ? "Moves them to today's session"
              : k === "date"
                ? "Moves them off the tracing list until then"
                : undefined,
        }))}
      />
      {out === "date" ? (
        <Field label="Coming on">
          {(ids) => <DateField {...ids} value={on} onChange={setOn} />}
        </Field>
      ) : null}
      <TextField label="Note" optional value={note} onChange={setNote} rows={2} />
    </FormDialog>
  );
}

/* ─── Refill from the cold room ─────────────────────────────────────────────────────────────────────── */

export function RefillDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { s, mut, say } = usePharm();
  const low = s.vaccines.filter((x) => x.atEpi < x.min);
  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Refill from the cold room"
      description="Brings each vaccine under its minimum up to its stock level, from the cold room's ledger."
      submit="Move to the clinic"
      missing={
        !low.length
          ? "Every vaccine is above its minimum"
          : low.every((x) => !x.coldRoom)
            ? "The cold room has none of these"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          for (const x of d.vaccines)
            if (x.atEpi < x.min) {
              const n = Math.min(x.max - x.atEpi, x.coldRoom);
              x.atEpi += n;
              x.coldRoom -= n;
            }
        });
        say("Vaccines moved from the cold room to the clinic.");
        onClose();
      }}
    >
      <Lines label="Vaccines to refill">
        {low.map((x) => (
          <Line
            key={x.id}
            title={x.name}
            note={`At the clinic ${x.atEpi} doses · min ${x.min} · max ${x.max} · cold room ${x.coldRoom} doses`}
            meta={
              x.coldRoom
                ? `+${Math.min(x.max - x.atEpi, x.coldRoom)} doses`
                : "None in the cold room"
            }
          />
        ))}
      </Lines>
    </FormDialog>
  );
}
