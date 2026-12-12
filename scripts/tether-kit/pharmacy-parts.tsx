/* Small parts the pharmacy pages share: the witness step, a medicine's name, a patient cell, an earned tick. */
import type { ReactNode } from "react";
import { useState } from "react";

import { Button, cx, DrawCheck, Label, RadioGroup, Tag } from "@/components/tether-kit";
import { Sub, TextField, Who } from "./desk-frame";
import { med, PTS, STAFF } from "./pharmacy-data";
import { usePharm } from "./pharmacy-desk";

/**
 * True only once `on` has turned true after the part was on screen: a tick the reader just earned, not one that was
 * already the state on arrival (a reopened prescription, a decision from the record). Off again, it re-arms.
 */
export function useEarned(on: boolean) {
  const [fromStart, setFromStart] = useState(on);
  if (fromStart && !on) setFromStart(false);
  return on && !fromStart;
}

/**
 * Text kept out of sight until asked for, shown blurred so the reader sees something is there. The blur covers a
 * stand-in of the same shape, never the words themselves, so the hidden text is not in the page to be read.
 */
export function Blurred({ text, shown }: { text: string; shown: boolean }) {
  return shown ? (
    <span key="on" className="animate-tk-swap motion-reduce:animate-none">
      {text}
    </span>
  ) : (
    <span key="off">
      <span aria-hidden className="text-tk-ink-2 blur-[4px] select-none">
        {text.replace(/[A-Za-z0-9]/g, "x")}
      </span>
      <span className="sr-only">Hidden</span>
    </span>
  );
}

/** A tick that draws itself only when the reader's own action just earned it; otherwise it stands drawn and still. */
export function Tick({
  earned,
  ring,
  className,
}: {
  earned: boolean;
  ring?: boolean;
  className?: string;
}) {
  return <DrawCheck ring={ring} className={cx(className, !earned && "[&_path]:animate-none")} />;
}

export function Patient({ id, more }: { id: string; more?: string }) {
  const p = PTS[id]!;
  return <Who name={p.name} id={p.no} more={more ?? p.who} />;
}
export const ptLine = (id: string) => `${PTS[id]!.name} · ${PTS[id]!.no}`;

/** A medicine as it reads everywhere: the name, then its form. Never a strength or a dose in this preview. */
export function MedName({ id, children }: { id: string; children?: ReactNode }) {
  const m = med(id);
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      <span className="text-tk-ink font-medium">{m.name}</span>
      <span className="text-cap text-tk-ink-3">{m.form}</span>
      {m.controlled ? <Label hue="slate">Controlled</Label> : null}
      {children}
    </span>
  );
}

/**
 * A witness for a controlled medicine, as the real workspace asks: pick someone on duty, they approve on their own
 * screen. In the preview a button stands in for the other screen. Offline, the paper witness's name is typed.
 */
export function WitnessStep({
  what,
  value,
  onChange,
}: {
  /** What is being witnessed, said back to the witness. */
  what: string;
  value: string | null;
  onChange: (name: string | null) => void;
}) {
  const { s, me } = usePharm();
  const [who, setWho] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [paper, setPaper] = useState("");
  const others = STAFF.filter((p) => p.name !== me);
  if (s.offline)
    return (
      <div className="flex flex-col gap-2">
        <Sub>A witness for the controlled medicine</Sub>
        <p className="text-cap text-tk-ink-3 m-0 max-w-[65ch]">
          No network, so the witness cannot approve on their screen. They sign the paper register
          now; type their name as signed. The in-charge sees it on Today.
        </p>
        <TextField
          label="Witness's name, as signed on paper"
          value={paper}
          onChange={(v) => {
            setPaper(v);
            onChange(v.trim().length > 2 ? `${v.trim()} (paper)` : null);
          }}
        />
      </div>
    );
  return (
    <div className="flex flex-col gap-2">
      <Sub aside={what}>A witness for the controlled medicine</Sub>
      {value ? (
        <span>
          <Tag state="done">{value} approved</Tag>
        </span>
      ) : sent && who ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-cap text-tk-ink-2 m-0 min-w-0 flex-1 basis-64">
            Waiting for {who} to approve on their own screen. They see what is being recorded and
            approve with their own sign-in.
          </p>
          <Button size="s" onClick={() => onChange(who)}>
            Demo: {who} approves
          </Button>
        </div>
      ) : (
        <>
          <RadioGroup
            label="Who is witnessing?"
            value={who}
            onChange={setWho}
            options={others.map((p) => ({
              value: p.name,
              label: p.name,
              note: `${p.role} · on duty ${p.shift}`,
            }))}
          />
          <span>
            <Button
              size="s"
              disabledReason={who ? undefined : "Choose who is witnessing"}
              onClick={() => setSent(true)}
            >
              {who ? `Send to ${who}` : "Send to a witness"}
            </Button>
          </span>
        </>
      )}
    </div>
  );
}
