/**
 * The Tether Labs Manual, part three continued: blood transfusion.
 */
import type { Chapter } from "./lab-manual-parts";
import type { Band, Component } from "./lab-transfusion-rules";

import { PageFig } from "./lab-manual-figs";
import { Arrow, DataRows, Node, Svg } from "./lab-manual-parts";
import {
  ABOS,
  BAND_WORD,
  COMPONENT_WORD,
  EI_WHY,
  emergencyRh,
  IMPUT_WORD,
  LIMITS,
  PLASMA_OK,
  REACTION_WORD,
  RED_OK,
  SEVERITY_WORD,
  SRC,
  STORE,
  XM_WORD,
} from "./lab-transfusion-rules";

const PART = "Part III · Results";

function TxFlow() {
  const steps: [string, string][] = [
    ["Request", "Ward, with sample"],
    ["Sample check", "Label, form, two IDs"],
    ["Group", "ABO and RhD"],
    ["Screen", "Antibodies"],
    ["Crossmatch", "Unit against patient"],
    ["Reserve", "Ready to issue"],
    ["Issue", "Unit to the ward"],
    ["Transfused", "Or back in 30 min"],
  ];
  const x = (i: number) => 10 + (i % 4) * 186;
  const y = (i: number) => (i < 4 ? 20 : 120);
  return (
    <Svg
      w={760}
      h={250}
      label="A transfusion request's path: request, sample check, ABO and RhD group, antibody screen, crossmatch, reserve, issue, transfused or returned within 30 minutes. In an emergency, uncrossmatched group O is issued first and the tests follow."
    >
      {(m) => (
        <>
          {steps.map(([t, s], i) => (
            <Node key={t} x={x(i)} y={y(i)} w={160} h={50} title={t} sub={s} strong={i === 6} />
          ))}
          {[0, 1, 2, 4, 5, 6].map((i) => (
            <Arrow
              key={i}
              d={`M${x(i) + 160} ${y(i) + 25} L${x(i + 1) - 2} ${y(i + 1) + 25}`}
              marker={m}
            />
          ))}
          <Arrow
            d={`M${x(3) + 80} ${y(3) + 50} C ${x(3) + 80} 100 ${x(4) + 80} 90 ${x(4) + 80} ${y(4) - 2}`}
            marker={m}
          />
          <Node
            x={200}
            y={196}
            w={360}
            h={44}
            title="Emergency group O"
            sub="Issued uncrossmatched; the request owes its tests"
          />
          <Arrow
            d="M200 218 C 120 218 90 200 90 72"
            marker={m}
            dash
            label="tests follow"
            lx={120}
            ly={200}
          />
          <Arrow d="M560 218 C 640 218 660 200 660 172" marker={m} dash />
        </>
      )}
    </Svg>
  );
}

function CompatTable() {
  return (
    <DataRows
      label="ABO compatibility"
      head={[
        "Patient's ABO group",
        "Red cells the patient may have, in order",
        "Plasma the patient may have",
      ]}
      rows={ABOS.map((g) => [g, RED_OK[g].join(", "), PLASMA_OK[g].join(", ")])}
    />
  );
}

function StoreTable() {
  return (
    <DataRows
      label="Storage"
      head={["Component", "Band", "Where", "Shelf life", "Source"]}
      rows={(Object.keys(STORE) as Component[]).map((c) => [
        COMPONENT_WORD[c],
        STORE[c].band,
        STORE[c].place,
        STORE[c].life,
        STORE[c].source,
      ])}
    />
  );
}

function LimitsTable() {
  const rows: [string, string, string][] = [
    [
      "Out of the fridge",
      `${LIMITS.backMins} min`,
      "Red cells and whole blood out longer than this never go back into stock (WHO 2001, p. 113).",
    ],
    [
      "Complete the transfusion",
      `${LIMITS.completeHours} h`,
      "From starting (WHO 2001, figure 6.9 and p. 113).",
    ],
    [
      "Reservation",
      `${LIMITS.reserveHours} h`,
      "Crossmatched units are reserved at most this long after the time requested (WHO 2001, p. 108).",
    ],
    [
      "Thawed plasma",
      `${LIMITS.thawedHours} h`,
      "Kept at 2–6 °C, transfused within this time (WHO 2001, p. 114).",
    ],
    [
      "Sample valid, recent transfusion or pregnancy",
      `${LIMITS.recentDays} days`,
      "If transfused or pregnant in the last 3 months (BSH 2012, 3.7.2).",
    ],
    ["Sample valid, otherwise", `${LIMITS.otherMonths} months`, "BSH 2012, 3.7.2."],
    ["Keep the sample after transfusion", `${LIMITS.keepDays} days`, "BSH 2012, 3.9.2."],
  ];
  return <DataRows label="Time limits" head={["Limit", "Value", "Rule and source"]} rows={rows} />;
}

function EmergencyTable() {
  return (
    <DataRows
      label="Emergency group O"
      head={["Patient", "Which group O", "Why", "Source"]}
      rows={(Object.keys(BAND_WORD) as Band[]).map((b) => {
        const e = emergencyRh(b);
        return [
          BAND_WORD[b],
          e.rh === "neg"
            ? "O RhD negative"
            : e.rh === "pos"
              ? "O RhD positive"
              : "Choose and record why",
          e.why,
          e.source,
        ];
      })}
    />
  );
}

function ReactionTable() {
  return (
    <DataRows
      label="Reaction words"
      head={["List", "Words (ISBT)"]}
      rows={[
        ["Kind of reaction", Object.values(REACTION_WORD).join(" · ")],
        ["Severity", Object.values(SEVERITY_WORD).join(" · ")],
        [
          "Imputability (how sure the transfusion caused it)",
          Object.values(IMPUT_WORD).join(" · "),
        ],
      ]}
    />
  );
}

export const CH16: Chapter[] = [
  {
    id: "transfusion",
    n: "16",
    title: "Blood transfusion",
    part: PART,
    body: `
Blood is the one laboratory product that goes into a patient. A wrong result can mislead a doctor; a wrong unit of blood can kill a patient within minutes. So the transfusion laboratory has the strictest rules in the building, and the desk enforces them as far as software can.

> sample: Patients, people, donation numbers and the regional blood bank are invented. Compatibility, sample, storage and time-out-of-fridge rules are a published sample, not CSO-signed, from ${SRC.who}, the ${SRC.bsh} and the ${SRC.plt}, ${SRC.shot}, and ${SRC.vic}. Reaction words are from the ${SRC.isbt}. Stock levels are the laboratory's own setting.

## A request's path {#path}

::fig flow

The **Blood transfusion** page has three tabs: **Requests**, **Inventory** and **Haemovigilance**. Requests are listed with the patient, what is asked for (group and save, or a crossmatch of so many units), urgency, the time needed, the patient's group and the stage.

::fig requests

## The sample {#sample}

A transfusion sample must be labelled at the bedside by the person who took it, with the patient's full name, hospital number and date of birth (or age), and the request form must match it exactly. **A sample that does not match the form is not used**, however small the difference. The desk asks for the label, the form and the identifiers to be checked before grouping (WHO 2001, figure 6.5).

### Two samples {#two}

When the patient has no group on file, a **second sample**, taken separately, must give the same group before blood is issued, except in an emergency. The desk asks who took the second sample and warns: "Two samples taken together repeat the same error."

> why: The commonest cause of a fatal ABO-incompatible transfusion is not a laboratory error but a wrong-blood-in-tube: the sample was taken from the wrong patient. A second, independent sample catches it. SHOT's report *Why two samples?* (2018) explains the evidence.

### How long a sample stays valid {#valid}

A patient transfused or pregnant in the last 3 months can make new antibodies quickly, so their sample is valid for only ${LIMITS.recentDays} days. Otherwise it is valid for ${LIMITS.otherMonths} months. The sample is kept for ${LIMITS.keepDays} days after the transfusion in case of a reaction.

## Grouping and the screen {#group}

**Grouping** finds the ABO and RhD group from the patient's red cells against anti-A, anti-B and anti-D, and (where done) the reverse group from the plasma. The desk records each reaction in words (negative, positive, weak, mixed field) and sets no grading numbers. Weak and mixed-field reactions, and any disagreement between forward and reverse, are anomalies: the group is **Unresolved** until they are explained, and only group O red cells can be given meanwhile.

The **antibody screen** tests the patient's plasma against screening cells for antibodies that could destroy transfused red cells. Where the laboratory has no screening cells, the screen is recorded as "Not done: no screening cells", and that limits the crossmatch.

## Compatibility {#compat}

::fig compat

> rule: RhD negative red cells always for a woman under 51, anyone under 18, or a patient with anti-D. The desk blocks RhD positive red cells for them.

> why: An RhD negative girl or woman who can still have children and receives RhD positive blood may make anti-D, which can kill a later baby in the womb. The rule protects pregnancies that have not happened yet.

Whole blood must be ABO **identical**, because it carries plasma as well as red cells.

## The crossmatch {#xm}

The crossmatch tests the patient's plasma against the actual unit's red cells. The desk offers two methods: **${XM_WORD.is}**, which confirms ABO compatibility only, and **${XM_WORD.iat}**, the indirect antiglobulin test, which also detects antibodies of the IgG class. When the screen is positive or the patient has a known antibody, only the full IAT crossmatch can be used. Electronic issue is ${EI_WHY}.

A crossmatched unit is **reserved** for the patient for at most ${LIMITS.reserveHours} hours after the time requested, then returns to stock.

## Storage and time limits {#storage}

::fig store

::fig limits

> rule: A red cell or whole blood unit that has been out of the fridge for more than ${LIMITS.backMins} minutes never goes back into stock. Recording a unit as returned asks for the time it left and the time it came back.

> why: Bacteria grow in warm blood. A unit left on a ward for an hour and then returned to the fridge looks no different, and may give the next patient sepsis.

::fig inventory

## Emergency group O {#emergency}

When a patient is bleeding and cannot wait for a group, **Emergency group O** issues uncrossmatched group O red cells at once. The request then **owes its tests**: a sample is taken before the blood if at all possible, and grouping and crossmatching follow. The desk decides which group O by the patient's age and sex.

::fig emergency

## Reactions and haemovigilance {#reactions}

A transfusion reaction is reported from the ward or the laboratory with **Report a reaction**. The unit is held, the sample is kept, and the reaction is classified with the ISBT's words: what kind, how severe, and how sure it is that the transfusion caused it (imputability). Haemovigilance is the system of collecting and learning from these reports.

::fig rx

::fig hv
`,
    figs: {
      flow: {
        kind: "diagram",
        caption:
          "A transfusion request from sample to transfusion. In an emergency, group O is issued first and the request owes its tests.",
        render: () => <TxFlow />,
      },
      requests: {
        kind: "page",
        caption:
          "**Blood transfusion · Requests.** Open a request (TR-0416 needs a group check; TR-0418 has a grouping discrepancy), or start a new one, live.",
        render: () => (
          <PageFig
            page="transfusion"
            view="requests"
            live={[
              { label: "Open TR-0416", ask: { kind: "tx_req", id: "TR-0416" } },
              { label: "Open TR-0418", ask: { kind: "tx_req", id: "TR-0418" } },
              { label: "New request", ask: { kind: "tx_new" } },
            ]}
          />
        ),
      },
      compat: {
        kind: "table",
        caption:
          "ABO compatibility, read from the desk's own tables (WHO 2001, figures 6.6 and 6.7; BSH 2012). Sample, not CSO-signed.",
        render: () => <CompatTable />,
      },
      store: {
        kind: "table",
        caption: "Storage by component, read from the desk.",
        render: () => <StoreTable />,
      },
      limits: {
        kind: "table",
        caption: "The time limits the desk enforces, read from the desk, each with its source.",
        render: () => <LimitsTable />,
      },
      inventory: {
        kind: "page",
        caption:
          "**Blood transfusion · Inventory**: red cell units by group against the laboratory's own levels, units near expiry, and every unit with its state. Receive units, or open a unit, live.",
        render: () => (
          <PageFig
            page="transfusion"
            view="inventory"
            live={[
              { label: "Receive units", ask: { kind: "tx_receive" } },
              { label: "Open unit RBB-26-418230", ask: { kind: "tx_unit", id: "RBB-26-418230" } },
            ]}
          />
        ),
      },
      emergency: {
        kind: "table",
        caption:
          "Which group O in an emergency, read from the desk (Victoria Department of Health 2025; BSH 2012, 7.8.1).",
        render: () => <EmergencyTable />,
      },
      rx: {
        kind: "table",
        caption:
          "The words a reaction report uses, read from the desk (ISBT haemovigilance definitions).",
        render: () => <ReactionTable />,
      },
      hv: {
        kind: "page",
        caption:
          "**Blood transfusion · Haemovigilance.** Open a reaction report (HV-026) or report a new one, live.",
        render: () => (
          <PageFig
            page="transfusion"
            view="reactions"
            live={[
              { label: "Open HV-026", ask: { kind: "tx_rx", id: "HV-026" } },
              { label: "Report a reaction", ask: { kind: "tx_reaction" } },
              { label: "Emergency group O", ask: { kind: "tx_emergency" } },
            ]}
          />
        ),
      },
    },
  },
];
