/**
 * The visit ticket in the staff kit, shown the way a reception desk meets it: the ticket a caller holds, what the
 * desk can do with it, its other states, and the day's tickets as a list. Every person, hospital, fee and code
 * here is invented for the preview; nothing is saved.
 */
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { ClipboardListIcon, DoorOpenIcon, StethoscopeIcon, UserRoundIcon } from "lucide-react";

import {
  Button,
  Card,
  cx,
  EASE,
  FOCUS,
  Notice,
  Tag,
  Ticket,
  TicketLine,
  ToastRegion,
  useToasts,
} from "@/components/tether-kit";

type Theme = "auto" | "light" | "dark";
type Stage = "booked" | "in" | "seen";

interface Visit {
  id: string;
  patient: string;
  patientNo: string;
  ageSex: string;
  /** Who sees the patient: one doctor for a doctor's time, every doctor running the clinic for a clinic day. */
  seenBy: string[];
  kind: string;
  ticketNo: string;
  weekday: string;
  day: string;
  dayLine: string;
  window: string;
  note: string;
  clinic: string;
  room: string | null;
  block: string | null;
  code: string | null;
  /** The payment line, as the payment engine would word it. */
  pay: string;
  owes: boolean;
}

/**
 * A stand-in for a photo on file: a drawn head and shoulders, not anyone's face. The first sample patient has
 * one; the others have none, so their initials stand in.
 */
const SAMPLE_PHOTO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#c9d3e6"/><circle cx="32" cy="25" r="12" fill="#7f8fb0"/><path d="M8 64c2-16 12-24 24-24s22 8 24 24z" fill="#7f8fb0"/></svg>',
)}`;

const HOSPITAL = { name: "Sample Hospital", initials: "SH" };
const VISITS: Visit[] = [
  {
    id: "v1",
    patient: "Patient One-1",
    patientNo: "SAMPLE-0001",
    ageSex: "34 years · Female",
    seenBy: ["Doctor A", "Doctor B", "Doctor C"],
    kind: "Follow-up",
    ticketNo: "T-0001",
    weekday: "Tue",
    day: "2",
    dayLine: "Tuesday 2 December",
    window: "08:00 to 10:00",
    note: "Seen in turn",
    clinic: "Medical clinic",
    room: "Room 4",
    block: "Block A",
    code: "K7M 42Q",
    pay: "UGX 20,000 to pay at the desk",
    owes: true,
  },
  {
    id: "v2",
    patient: "Patient Two-2",
    patientNo: "SAMPLE-0002",
    ageSex: "58 years · Male",
    seenBy: ["Doctor B"],
    kind: "Review",
    ticketNo: "T-0002",
    weekday: "Tue",
    day: "2",
    dayLine: "Tuesday 2 December",
    window: "10:40",
    note: "Come 15 minutes early",
    clinic: "Diabetes clinic",
    room: "Room 2",
    block: "Block A",
    code: "R3T 9WX",
    pay: "Paid, receipt 0042",
    owes: false,
  },
  {
    id: "v3",
    patient: "Patient Three-3",
    patientNo: "SAMPLE-0003",
    ageSex: "41 years · Female",
    seenBy: [],
    kind: "New",
    ticketNo: "T-0003",
    weekday: "Tue",
    day: "2",
    dayLine: "Tuesday 2 December",
    window: "10:00 to 12:00",
    note: "Seen in turn",
    clinic: "Medical clinic",
    room: null,
    block: null,
    code: null,
    pay: "No fee for this visit",
    owes: false,
  },
];

const STAGE_WORD: Record<Stage, string> = { booked: "Booked", in: "Checked in", seen: "Seen" };
const STAGE_STATE: Record<Stage, "todo" | "live" | "done"> = {
  booked: "todo",
  in: "live",
  seen: "done",
};

function Section({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col">
        <h2 className="text-title text-tk-ink m-0 font-semibold">{title}</h2>
        <p className="text-ui text-tk-ink-2 m-0">{lead}</p>
      </div>
      {children}
    </section>
  );
}

export function TicketSite() {
  const [theme, setTheme] = useState<Theme>("auto");
  const [stage, setStage] = useState<Record<string, Stage>>({
    v1: "booked",
    v2: "in",
    v3: "booked",
  });
  const [paid, setPaid] = useState<Record<string, boolean>>({});
  const [sel, setSel] = useState("v1");
  const toasts = useToasts();
  useEffect(() => {
    if (theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const checkIn = (v: Visit) => {
    setStage((s) => ({ ...s, [v.id]: "in" }));
    toasts.push(`${v.patient} checked in · the desk keeps the stub`);
  };
  const ticket = (v: Visit, o: { compact?: boolean; desk?: boolean } = {}) => {
    const st = stage[v.id]!;
    const owes = v.owes && !paid[v.id];
    return (
      <Ticket
        compact={o.compact}
        torn={o.desk ? st !== "booked" : false}
        onTear={o.desk ? () => checkIn(v) : undefined}
        label={`Visit ticket, ${v.patient}, ${v.dayLine}`}
        hospitalName={HOSPITAL.name}
        hospitalInitials={HOSPITAL.initials}
        kicker={`Ticket ${v.ticketNo} · sample`}
        fromLabel={v.window.includes(" to ") ? "Arrive from" : "Your time"}
        toLabel="Until"
        weekday={v.weekday}
        day={v.day}
        dayLine={v.dayLine}
        window={v.window}
        note={v.note}
        status={<Tag state={STAGE_STATE[st]}>{STAGE_WORD[st]}</Tag>}
        details={[
          {
            icon: <StethoscopeIcon strokeWidth={1.75} aria-hidden className="size-4" />,
            label: "Clinic",
            value: v.clinic,
          },
          {
            icon: <DoorOpenIcon strokeWidth={1.75} aria-hidden className="size-4" />,
            label: "Room",
            value: v.room && v.block ? `${v.room} · ${v.block}` : "Not set yet",
          },
          {
            icon: <UserRoundIcon strokeWidth={1.75} aria-hidden className="size-4" />,
            label: "Seen by",
            value: v.seenBy[0] ?? "Not assigned yet",
            values: v.seenBy,
          },
          {
            icon: <ClipboardListIcon strokeWidth={1.75} aria-hidden className="size-4" />,
            label: "Visit",
            value: v.kind,
          },
        ]}
        holder={{
          label: "Patient",
          value: v.patient,
          sub: `${v.patientNo} · ${v.ageSex}`,
          photo: v.id === "v1" ? SAMPLE_PHOTO : null,
        }}
        code={v.code}
        codeLabel="Desk code"
        codeHint={
          v.code
            ? "The patient reads this code at the desk."
            : "Find the visit by name and date of birth."
        }
        noCode="No code on this visit"
        actions={
          o.desk ? (
            <>
              <Button
                tone="primary"
                size="s"
                disabledReason={
                  st === "booked" ? undefined : `Already ${STAGE_WORD[st].toLowerCase()}`
                }
                onClick={() => checkIn(v)}
              >
                Check in
              </Button>
              <Button size="s" onClick={() => toasts.push("Sample: nothing is printed")}>
                Print
              </Button>
              {st === "booked" ? null : (
                <Button
                  size="s"
                  tone="ghost"
                  onClick={() => setStage((s) => ({ ...s, [v.id]: "booked" }))}
                >
                  Reset sample
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        <TicketLine
          action={
            o.desk && owes ? (
              <Button
                size="s"
                onClick={() => {
                  setPaid((p) => ({ ...p, [v.id]: true }));
                  toasts.push("Sample: marked paid at the desk");
                }}
              >
                Take payment
              </Button>
            ) : undefined
          }
        >
          {v.owes && paid[v.id] ? "Paid at the desk" : v.pay}
        </TicketLine>
      </Ticket>
    );
  };
  const chosen = VISITS.find((v) => v.id === sel)!;

  return (
    <div className="bg-tk-sunk font-tk text-tk-ink min-h-dvh antialiased">
      <header className="border-tk-line bg-tk-surface sticky top-0 z-10 border-b">
        <div className="mx-auto flex max-w-[64rem] flex-wrap items-center gap-3 px-4 py-3">
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="text-head text-tk-ink m-0 font-semibold">Visit ticket</h1>
            <span className="text-cap text-tk-ink-3">Tether Kit · staff screens · sample data</span>
          </div>
          <div
            role="group"
            aria-label="Theme"
            className="bg-tk-sunk rounded-ctl flex gap-0.5 p-0.5"
          >
            {(["auto", "light", "dark"] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={theme === t}
                onClick={() => setTheme(t)}
                className={cx(
                  "rounded-mark text-ui h-7 px-2.5 capitalize",
                  theme === t
                    ? "bg-tk-surface text-tk-ink ring-tk-line font-medium ring-1"
                    : "text-tk-ink-2 hover:text-tk-ink",
                  EASE,
                  FOCUS,
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-[64rem] flex-col gap-8 px-4 py-6">
        <Section
          title="At the desk"
          lead="Today's tickets on the left; the chosen one in full. Check in, or pull the stub down to tear it off."
        >
          <div className="grid gap-4 lg:grid-cols-[24rem_minmax(0,1fr)]">
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {VISITS.map((v) => (
                <li key={v.id}>
                  <button
                    type="button"
                    aria-pressed={sel === v.id}
                    onClick={() => setSel(v.id)}
                    className={cx(
                      "rounded-card block w-full p-1 text-left",
                      sel === v.id && "bg-tk-accent-tint",
                      FOCUS,
                    )}
                  >
                    {ticket(v, { compact: true })}
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex min-w-0 flex-col gap-2">{ticket(chosen, { desk: true })}</div>
          </div>
        </Section>

        <Section
          title="The three kinds"
          lead="A clinic day with a fee to pay, a doctor's time already paid, and a visit with no code or room yet."
        >
          <div className="flex flex-col gap-4">
            {VISITS.map((v) => (
              <div key={v.id}>{ticket(v)}</div>
            ))}
          </div>
        </Section>

        <Section title="In a narrow column" lead="The pass keeps its shape and its text wraps.">
          <div className="max-w-64">{ticket(VISITS[0]!)}</div>
        </Section>

        <Card className="flex flex-col gap-1.5 p-3">
          <Notice>
            The ticket never shows a place in the line, a count ahead or a wait, and the payment
            line is never coloured.
          </Notice>
          <Notice>
            No barcode or QR: the patient reads the code aloud, and a mark nothing scans would
            mislead.
          </Notice>
          <Notice>
            Sample: the hospital, people, fees, codes and receipt numbers are invented for this
            preview.
          </Notice>
        </Card>
      </main>
      <ToastRegion items={toasts.items} onDismiss={toasts.dismiss} />
    </div>
  );
}
