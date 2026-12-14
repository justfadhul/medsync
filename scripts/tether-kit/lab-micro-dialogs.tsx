/**
 * The Microbiology page's dialogs, one per act: the Gram stain, a bottle's positive flag, a day's plate reading, an
 * identification, the preliminary and final reports, and phoning a critical (the Criticals page's call pattern:
 * who, role, reached, read back; only a prescriber acknowledges, as RCPath G158 v2 Appendix D asks for a positive
 * blood culture or CSF). The AST dialog is in lab-micro-ast.tsx.
 */
import type { Culture, Growth, Quant } from "./lab-micro-data";
import { useState } from "react";

import { Checkbox, Segments, StatusTag } from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, Inset, PickField, TextField } from "./desk-frame";
import { DialogCols, Group, Related, Side } from "./desk-parts";
import { log, NOW, ptLine, useLab } from "./lab-data";
import { AstDialog } from "./lab-micro-ast";
import {
  ABS,
  dayOf,
  firstFlag,
  FIVE_DAYS,
  GRAM_FINDINGS,
  GROWTH_WORD,
  hoursWord,
  incubated,
  MEDIA,
  minsBetween,
  org,
  ORGS,
  PANEL,
  QUANT_WORD,
  readPanel,
  reportText,
  SPEC_WORD,
  ttp,
  whenWord,
} from "./lab-micro-data";
import { CultureSide } from "./lab-micro-parts";
import { byLine, ChipsMulti, opts, Recorded } from "./lab-parts";

export function MicroDialogs() {
  const { s, ask, setAsk } = useLab();
  if (ask?.kind !== "micro") return null;
  const c = s.micro.cultures.find((x) => x.id === ask.id);
  if (!c) return null;
  const close = () => setAsk(null);
  const props = { c, onClose: close };
  switch (ask.act) {
    case "gram":
      return <GramDialog key={c.id} {...props} />;
    case "flag":
      return <FlagDialog key={c.id} {...props} />;
    case "plate":
      return <PlateDialog key={c.id} {...props} />;
    case "id":
      return <IdDialog key={c.id} {...props} />;
    case "ast":
      return <AstDialog key={`${c.id}-${ask.iso}`} {...props} no={Number(ask.iso ?? 1)} />;
    case "prelim":
      return <ReportDialog key={`${c.id}p`} {...props} final={false} />;
    case "final":
      return <ReportDialog key={`${c.id}f`} {...props} final />;
    case "call":
      return <MicroCallDialog key={c.id} {...props} />;
    default:
      return null;
  }
}

interface P {
  c: Culture;
  onClose: () => void;
}
/** A blood culture or CSF with organisms seen is phoned (RCPath G158 v2, Appendix D). */
const phones = (c: Culture, found: string[]) =>
  (c.type === "blood" || c.type === "csf") && found.some((f) => f !== "No organisms seen");

/* ─── Gram stain and microscopy ───────────────────────────────────────────────────────────────────── */

function GramDialog({ c, onClose }: P) {
  const { mut, say, me, setAsk, setView } = useLab();
  const [found, setFound] = useState<string[]>(c.gram?.found ?? []);
  const [cells, setCells] = useState<Quant | "">(c.gram?.cells ?? "");
  const [epi, setEpi] = useState<Quant | "">(c.gram?.epi ?? "");
  const [note, setNote] = useState(c.gram?.note ?? "");
  const askEpi = c.type === "urine" || c.type === "sputum";
  const askCells = c.type !== "blood";
  const raise = phones(c, found) && !c.crit;
  const what =
    c.type === "csf"
      ? `${found.filter((f) => f !== "No organisms seen").join(", ")} seen in CSF`
      : `Positive blood culture: ${found.filter((f) => f !== "No organisms seen").join(", ")}`;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={c.gram ? "Change the Gram stain" : "Enter the Gram stain"}
      description={
        c.type === "blood" ? "From the positive bottle's broth." : "Direct from the specimen."
      }
      submit={raise ? "Save and phone" : "Save"}
      missing={
        !found.length
          ? "Choose what was seen"
          : askCells && !cells
            ? "Say how many pus cells"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.micro.cultures.find((y) => y.id === c.id)!;
          x.gram = {
            found,
            cells: askCells && cells ? cells : undefined,
            epi: askEpi && epi ? epi : undefined,
            note: note.trim() || undefined,
            by: me,
            at: { d: 0, t: NOW.time },
          };
          if (raise) x.crit = { what, raised: { d: 0, t: NOW.time }, state: "open", calls: [] };
          log(
            d,
            me,
            raise ? "Criticals" : "Bench",
            raise ? "Critical raised" : "Gram stain entered",
            `${c.id} · ${found.join(", ")}`,
          );
        });
        say(raise ? "Saved. Phone the critical now." : "Gram stain saved.");
        if (raise) {
          setView("micro", c.id);
          setAsk({ kind: "micro", act: "call", id: c.id });
        } else onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <CultureSide c={c} />
            <Recorded
              head={found.length ? found.join(", ") : "Nothing chosen yet"}
              lines={[
                askCells && cells && `Pus cells: ${QUANT_WORD[cells].toLowerCase()}`,
                askEpi && epi && `Epithelial cells: ${QUANT_WORD[epi].toLowerCase()}`,
                byLine(me),
              ]}
            />
            {raise ? (
              <Side label="Then">
                <Inset>
                  <StatusTag tone="critical">Critical</StatusTag>
                  <span className="text-ui">{what}</span>
                  <span className="text-cap text-tk-ink-2">
                    Phoned to a prescriber now (RCPath G158 v2, Appendix D).
                  </span>
                </Inset>
              </Side>
            ) : null}
          </>
        }
      >
        <ChipsMulti
          label="Seen"
          value={found}
          onChange={(v) =>
            setFound(
              v.includes("No organisms seen") && !found.includes("No organisms seen")
                ? ["No organisms seen"]
                : v.filter((x) => x !== "No organisms seen" || v.length === 1),
            )
          }
          options={GRAM_FINDINGS.map((f) => ({ value: f, label: f }))}
        />
        {askCells ? (
          <ChipPick
            label="Pus cells"
            value={cells}
            onChange={setCells}
            options={opts(QUANT_WORD)}
          />
        ) : null}
        {askEpi ? (
          <ChipPick
            label="Epithelial cells"
            value={epi}
            onChange={setEpi}
            options={opts(QUANT_WORD)}
          />
        ) : null}
        <TextField label="Anything else" optional value={note} onChange={setNote} />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── A bottle flags positive ─────────────────────────────────────────────────────────────────────── */

const timeOk = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t.trim());

function FlagDialog({ c, onClose }: P) {
  const { mut, say, me } = useLab();
  const open = (c.bottles ?? []).filter((b) => !b.flag);
  const [id, setId] = useState(open[0]?.id ?? "");
  const [t, setT] = useState(NOW.time);
  const b = open.find((x) => x.id === id);
  const ok = timeOk(t) && !!b && minsBetween(b.loaded, { d: 0, t: t.trim() }) > 0;
  const mins = ok && b ? minsBetween(b.loaded, { d: 0, t: t.trim() }) : null;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Record a positive flag"
      description="The incubator's alarm time; Gram stain the broth next."
      submit="Record the flag"
      missing={
        !b ? "Choose the bottle" : !ok ? "Type the flag time as 24-hour hh:mm, today" : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.micro.cultures.find((y) => y.id === c.id)!;
          x.bottles!.find((y) => y.id === id)!.flag = { d: 0, t: t.trim() };
          log(
            d,
            me,
            "Bench",
            "Blood culture flagged positive",
            `${c.id} · ${b!.kind} bottle · ${t.trim()}`,
          );
        });
        say("Flag recorded. Gram stain the broth.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <CultureSide c={c} />
            <Recorded
              head={b ? `${b.kind} bottle flagged positive` : "Choose the bottle"}
              lines={[
                b && `Loaded ${whenWord(b.loaded)}`,
                mins !== null && `Time to positivity ${hoursWord(mins)}`,
                byLine(me),
              ]}
            />
          </>
        }
      >
        <ChipPick
          label="Bottle"
          value={id}
          onChange={setId}
          options={open.map((x) => ({
            value: x.id,
            label: `${x.kind}, loaded ${whenWord(x.loaded)}`,
          }))}
        />
        <TextField label="Flagged at (today)" value={t} onChange={setT} placeholder="hh:mm" />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Reading the plates ──────────────────────────────────────────────────────────────────────────── */

const COUNT_WORD = {
  under: "fewer than 1,000 CFU/mL",
  mid: "1,000 to 100,000 CFU/mL",
  over: "more than 100,000 CFU/mL",
} as const;

function PlateDialog({ c, onClose }: P) {
  const { mut, say, me } = useLab();
  const day = Math.max(1, dayOf(c));
  const [media, setMedia] = useState<string[]>(MEDIA[c.type]);
  const [growth, setGrowth] = useState<Growth | "">("");
  const [count, setCount] = useState<keyof typeof COUNT_WORD | "">("");
  const [text, setText] = useState("");
  const urine = c.type === "urine";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Read plates, day ${day}`}
      description={c.type === "blood" ? "Subculture from the positive bottle." : undefined}
      submit="Save the reading"
      missing={
        !media.length
          ? "Choose the media read"
          : !growth
            ? "Say what grew"
            : growth !== "none" && !text.trim()
              ? "Describe the colonies"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.micro.cultures.find((y) => y.id === c.id)!;
          x.plates.push({
            day,
            at: { d: 0, t: NOW.time },
            by: me,
            growth: growth as Growth,
            media,
            text: text.trim(),
            count: urine && count ? COUNT_WORD[count] : undefined,
          });
          log(
            d,
            me,
            "Bench",
            "Plates read",
            `${c.id} · day ${day} · ${GROWTH_WORD[growth as Growth]}`,
          );
        });
        say(growth === "none" ? "No growth recorded; plates back in." : "Reading saved.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <CultureSide c={c} />
            <Recorded
              head={growth ? `Day ${day}: ${GROWTH_WORD[growth]}` : `Day ${day}`}
              lines={[
                urine && count && COUNT_WORD[count],
                text.trim(),
                media.join(", "),
                byLine(me),
              ]}
            />
            <Side label="Earlier readings">
              <Related
                empty="This is the first reading."
                rows={c.plates.map((x, i) => ({
                  key: `${i}`,
                  title: `Day ${x.day}: ${GROWTH_WORD[x.growth]}`,
                  note: x.text || x.media.join(", "),
                }))}
              />
            </Side>
          </>
        }
      >
        <ChipsMulti
          label="Media read"
          value={media}
          onChange={setMedia}
          options={MEDIA[c.type].map((m) => ({ value: m, label: m }))}
        />
        <ChipPick label="Growth" value={growth} onChange={setGrowth} options={opts(GROWTH_WORD)} />
        {urine && growth && growth !== "none" ? (
          <ChipPick
            label="Colony count"
            value={count}
            onChange={setCount}
            options={opts(COUNT_WORD)}
            note="Recorded as counted; the lab's own rule decides significance."
          />
        ) : null}
        <TextField
          label="Colonies"
          optional={growth === "none"}
          value={text}
          onChange={setText}
          rows={2}
          placeholder="Size, colour, haemolysis, lactose fermenter or not, pure or mixed"
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Identification ──────────────────────────────────────────────────────────────────────────────── */

function IdDialog({ c, onClose }: P) {
  const { mut, say, me } = useLab();
  const [o, setO] = useState<(typeof ORGS)[number]["id"] | "">("");
  const [how, setHow] = useState("");
  const no = c.isolates.length + 1;
  const gramSaid = c.gram?.found ?? [];
  const differs = o && gramSaid.length && !gramSaid.includes(org(o).gram);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Identify isolate ${no}`}
      submit="Save and set up AST"
      missing={!o ? "Choose the organism" : !how.trim() ? "Say how it was identified" : undefined}
      onSubmit={() => {
        mut((d) => {
          const x = d.micro.cultures.find((y) => y.id === c.id)!;
          x.isolates.push({
            no,
            org: o as (typeof ORGS)[number]["id"],
            how: how.trim(),
            by: me,
            at: { d: 0, t: NOW.time },
            ast: PANEL[o as (typeof ORGS)[number]["id"]]
              .filter((ab) => ab !== "nit" || c.type === "urine")
              .map((ab) => ({ ab, method: "disk" as const, raw: "" })),
          });
          log(
            d,
            me,
            "Bench",
            "Organism identified",
            `${c.id} · isolate ${no} · ${org(o as (typeof ORGS)[number]["id"]).name}`,
          );
        });
        say("Identified. The AST panel is set up.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <CultureSide c={c} />
            <Recorded
              head={o ? `Isolate ${no}: ${org(o).name}` : `Isolate ${no}`}
              lines={[
                how.trim(),
                o &&
                  `AST panel: ${PANEL[o]
                    .filter((ab) => ab !== "nit" || c.type === "urine")
                    .map((ab) => ABS[ab].name)
                    .join(", ")}`,
                byLine(me),
              ]}
              after={
                differs ? `The Gram stain said ${gramSaid.join(", ").toLowerCase()}.` : undefined
              }
            />
          </>
        }
      >
        <ChipPick
          label="Organism"
          value={o}
          onChange={setO}
          options={ORGS.map((x) => ({ value: x.id, label: x.name }))}
        />
        <TextField
          label="How it was identified"
          value={how}
          onChange={setHow}
          rows={2}
          placeholder="Catalase, coagulase, oxidase, TSI, indole, citrate, urease, kit or analyser"
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Reports ─────────────────────────────────────────────────────────────────────────────────────── */

function ReportDialog({ c, onClose, final }: P & { final: boolean }) {
  const { mut, say, me } = useLab();
  const [text, setText] = useState(() => reportText(c, final));
  const noFlag = c.type === "blood" && !firstFlag(c);
  const unread = c.isolates.filter((i) => !i.astAt);
  const handless = c.isolates.flatMap((i) =>
    readPanel(c, i)
      .filter((v) => v.row.raw && !v.cat && !v.read.screen)
      .map((v) => `${ABS[v.row.ab].name} (isolate ${i.no})`),
  );
  const missing = !final
    ? undefined
    : c.crit?.state === "open"
      ? "Phone the critical first: it is not acknowledged"
      : noFlag && incubated(c) < FIVE_DAYS
        ? "The bottles have not had 5 days yet"
        : unread.length
          ? `Read the AST for isolate ${unread.map((i) => i.no).join(", ")} first`
          : handless.length
            ? `No breakpoint set for ${handless.join(", ")}: choose S, I or R by hand in the AST`
            : !text.trim()
              ? "The report is empty"
              : undefined;
  const ng5 = final && noFlag;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={ng5 ? "Final: no growth at 5 days" : final ? "Final report" : "Preliminary report"}
      description={
        final ? "Goes to the ward and closes the culture." : "A final report always follows."
      }
      submit={final ? "Release the final report" : "Send the preliminary report"}
      missing={missing}
      onSubmit={() => {
        mut((d) => {
          const x = d.micro.cultures.find((y) => y.id === c.id)!;
          const r = { at: { d: 0, t: NOW.time }, by: me, text: text.trim() };
          if (final) x.final = r;
          else x.prelims.push(r);
          log(
            d,
            me,
            "Bench",
            final ? "Final culture report released" : "Preliminary culture report sent",
            `${c.id} · ${ptLine(c.pt)}`,
          );
        });
        say(final ? "Final report released to the ward." : "Preliminary report sent.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be sent"
        aside={
          <>
            <CultureSide c={c} />
            <Recorded
              head={final ? "Final report" : "Preliminary report"}
              lines={[
                `To ${c.orderedBy}, ${c.from}`,
                c.isolates.length
                  ? `${c.isolates
                      .map((i) => readPanel(c, i).filter((v) => v.release).length)
                      .reduce((a, b) => a + b, 0)} antibiotics reported; the rest withheld`
                  : null,
                !final && "ISO 15189 7.4.1.4 b): the final report always follows",
                byLine(me),
              ]}
            />
            {c.prelims.length ? (
              <Side label={`Sent before · ${c.prelims.length}`}>
                <Related
                  empty=""
                  rows={c.prelims.map((r, i) => ({
                    key: `${i}`,
                    title: whenWord(r.at),
                    note: r.text,
                  }))}
                />
              </Side>
            ) : null}
          </>
        }
      >
        <TextField label="Report" value={text} onChange={setText} rows={8} />
        <span className="text-cap text-tk-ink-3">
          Built from what the culture holds: Gram, growth, identification and the antibiotics
          released. Change the words if needed; the numbers come from the record.
        </span>
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Phoning the critical ────────────────────────────────────────────────────────────────────────── */

const ROLES = [
  "Medical officer",
  "Consultant",
  "Intern doctor",
  "Clinical officer",
  "Nurse",
  "Ward phone",
] as const;
/** A positive blood culture or CSF goes to a prescribing clinician (RCPath G158 v2, Appendix D). */
const PRESCRIBER = new Set<string>([
  "Medical officer",
  "Consultant",
  "Intern doctor",
  "Clinical officer",
]);

function MicroCallDialog({ c, onClose }: P) {
  const { mut, say, me } = useLab();
  const crit = c.crit!;
  const desk = `${c.from} desk`;
  const [to, setTo] = useState("");
  const [role, setRole] = useState<(typeof ROLES)[number] | "">("");
  const [out, setOut] = useState<"reached" | "no_answer">("reached");
  const [rb, setRb] = useState(false);
  const acks = out === "reached" && rb && !!role && PRESCRIBER.has(role);
  const quick = to === c.orderedBy ? "orderer" : to === desk ? "desk" : "";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Phone the critical"
      description="Say the patient, the specimen and what was seen; ask them to read it back."
      submit={acks ? "Log and acknowledge" : "Log the call"}
      missing={!to.trim() ? "Say who you called" : !role ? "Choose their role" : undefined}
      onSubmit={() => {
        mut((d) => {
          const x = d.micro.cultures.find((y) => y.id === c.id)!.crit!;
          x.calls.push({
            at: NOW.time,
            to: to.trim(),
            role: role as string,
            outcome: out,
            readBack: out === "reached" && rb,
            by: me,
          });
          if (acks) {
            x.state = "acknowledged";
            x.ack = { by: to.trim(), at: NOW.time };
          }
          log(
            d,
            me,
            "Criticals",
            acks ? "Micro critical acknowledged by phone" : "Phoned a micro critical",
            `${c.id} · ${to.trim()}, ${role}`,
          );
        });
        say(
          acks ? "Acknowledged by phone, with read-back." : "Call logged. The critical stays open.",
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the call will record"
        aside={
          <>
            <Side label="Say this">
              <Inset>
                <StatusTag tone="critical">Critical</StatusTag>
                <span className="font-medium">{crit.what}</span>
                <span className="text-cap text-tk-ink-2">
                  {ptLine(c.pt)} · {c.id} · {SPEC_WORD[c.type]}
                  {c.type === "blood" && firstFlag(c)
                    ? ` · positive after ${hoursWord(ttp(firstFlag(c)!)!)}`
                    : ""}
                </span>
              </Inset>
            </Side>
            <Recorded
              head={acks ? "Acknowledged by phone" : "Call logged; the critical stays open"}
              lines={[
                `${to.trim() || "…"}${role ? `, ${role.toLowerCase()}` : ""} · ${out === "reached" ? (rb ? "read back" : "not read back") : "no answer"}`,
                !acks &&
                  out === "reached" &&
                  role &&
                  !PRESCRIBER.has(role) &&
                  "A positive blood culture or CSF goes to a prescriber: keep trying a doctor or clinical officer",
                byLine(me),
              ]}
            />
            <Side label={`Calls so far · ${crit.calls.length}`}>
              <Related
                empty="No call logged yet."
                rows={crit.calls.map((x, i) => ({
                  key: `${i}`,
                  title: `${x.to}, ${x.role.toLowerCase()}`,
                  note: `${x.at} · ${x.outcome === "reached" ? (x.readBack ? "read back" : "not read back") : "no answer"} · ${x.by}`,
                }))}
              />
            </Side>
          </>
        }
      >
        <ChipPick
          label="Quick pick"
          value={quick}
          onChange={(v) => {
            if (v === "orderer") setTo(c.orderedBy);
            else {
              setTo(desk);
              setRole("Ward phone");
            }
          }}
          options={[
            { value: "orderer", label: `The orderer, ${c.orderedBy}` },
            { value: "desk", label: desk },
          ]}
        />
        <TextField
          label="Who you spoke to"
          value={to}
          onChange={setTo}
          placeholder="Name, or the ward desk"
        />
        <PickField
          label="Their role"
          value={role}
          onChange={setRole}
          placeholder="Choose the role"
          options={ROLES.map((r) => ({ value: r, label: r }))}
        />
        <Group label="Outcome">
          <Segments
            label="Outcome"
            value={out}
            onChange={setOut}
            options={[
              { value: "reached", label: "Reached" },
              { value: "no_answer", label: "No answer" },
            ]}
          />
        </Group>
        {out === "reached" ? (
          <Checkbox
            label="They read it back correctly"
            checked={rb}
            onChange={(e) => setRb(e.target.checked)}
          />
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}
