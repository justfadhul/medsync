/**
 * The Tether Labs Manual, part five: the things the results depend on. Equipment, reagents and stock, and sample
 * storage, each drawn from its live desk page over the demo seed.
 */
import type { Chapter } from "./lab-manual-parts";

import { PageFig } from "./lab-manual-figs";
import { Arrow, DataRows, Node, Svg } from "./lab-manual-parts";
import { KEEP_WORD, RETENTION_SOURCE, RULES } from "./lab-storage-data";

const PART = "Part V · Equipment, stock and storage";

function EquipLife() {
  return (
    <Svg
      w={760}
      h={210}
      label="The life of an instrument. It is added and verified before use, then in service. Maintenance and calibration keep it in service. A fault marks it down: a repair order, continuity for its tests, users told. After repair it is verified again, with QC passing, before it returns to service. At the end it is decontaminated and retired."
    >
      {(m) => (
        <>
          <Node x={10} y={80} w={120} h={50} title="Added" sub="Awaiting verification" />
          <Node
            x={160}
            y={80}
            w={130}
            h={50}
            title="In service"
            sub="PM, calibration, temps"
            strong
          />
          <Node x={330} y={10} w={140} h={50} title="Down" sub="Fault, repair order" />
          <Node x={500} y={10} w={140} h={50} title="Verified again" sub="QC passed after repair" />
          <Node
            x={330}
            y={150}
            w={140}
            h={50}
            title="Decontaminated"
            sub="Before service or disposal"
          />
          <Node x={500} y={150} w={120} h={50} title="Retired" sub="Lead only" />
          <Arrow d="M130 105 L158 105" marker={m} label="verified" lx={144} ly={96} />
          <Arrow d="M290 92 L328 40" marker={m} />
          <Arrow d="M470 35 L498 35" marker={m} />
          <Arrow
            d="M570 60 C 570 110 330 120 292 110"
            marker={m}
            dash
            label="back in service"
            lx={470}
            ly={104}
          />
          <Arrow d="M290 118 L328 170" marker={m} />
          <Arrow d="M470 175 L498 175" marker={m} />
        </>
      )}
    </Svg>
  );
}

function StockMaths() {
  return (
    <DataRows
      label="Stock formulas"
      head={["Figure", "Formula", "Worked (invented)"]}
      rows={[
        [
          "Adjusted AMC",
          "Used in the last 2 months × 30 ÷ (60 − days out of stock)",
          "10 kits used, 10 days out: 10 × 30 ÷ 50 = 6 kits a month",
        ],
        ["Months of stock", "On hand ÷ adjusted AMC", "9 kits ÷ 6 = 1.5 months"],
        ["Minimum", "2 months × AMC", "12 kits"],
        ["Maximum", "4 months × AMC (lower for short-lived reagents)", "24 kits"],
        ["Quantity to order", "Maximum − on hand − already on order", "24 − 9 − 0 = 15 kits"],
        [
          "Emergency order point",
          "1 month × AMC (the lab's own setting)",
          "6 kits: below it, Order now",
        ],
        ["Tests covered", "On hand × tests per unit", "9 kits × 100 = about 900 tests"],
      ]}
    />
  );
}

function Delivery() {
  return (
    <Svg
      w={760}
      h={170}
      label="From order to bench. Ask for a delivery from the supplier. Receive it: check against the order, count, cold chain first, expiry at least 3 months, condition. A new reagent lot waits in quarantine until it is accepted with QC. Accepted stock is issued first expiry first out, and each movement goes on the stock card."
    >
      {(m) => (
        <>
          <Node x={10} y={60} w={120} h={50} title="Ask" sub="Routine or emergency" />
          <Node
            x={160}
            y={60}
            w={140}
            h={50}
            title="Receive"
            sub="Count, cold chain, expiry"
            strong
          />
          <Node x={330} y={60} w={130} h={50} title="Quarantine" sub="New lot: not usable" />
          <Node x={490} y={60} w={120} h={50} title="Accept" sub="QC against old lot" />
          <Node x={640} y={60} w={110} h={50} title="Issue" sub="FEFO, stock card" strong />
          <Arrow d="M130 85 L158 85" marker={m} />
          <Arrow d="M300 85 L328 85" marker={m} />
          <Arrow d="M460 85 L488 85" marker={m} />
          <Arrow d="M610 85 L638 85" marker={m} />
          <Arrow
            d="M230 110 C 230 150 690 150 690 112"
            marker={m}
            dash
            label="same lot as in use: straight to stock"
            lx={460}
            ly={158}
          />
        </>
      )}
    </Svg>
  );
}

function StoreCycle() {
  return (
    <Svg
      w={760}
      h={200}
      label="A kept sample's life. After the report it is stored at a unit, rack, box and position. It can be found and retrieved, checked out and checked back in. A hold stops disposal. When its retention period ends it is due for disposal, and is disposed of with a witness. A fridge excursion asks for the samples inside to be assessed."
    >
      {(m) => (
        <>
          <Node x={10} y={70} w={120} h={50} title="Reported" sub="Final report out" />
          <Node
            x={160}
            y={70}
            w={140}
            h={50}
            title="Stored"
            sub="Unit · rack · box · position"
            strong
          />
          <Node x={330} y={10} w={150} h={50} title="Retrieved" sub="Checked out and back in" />
          <Node x={330} y={140} w={150} h={50} title="Held" sub="Legal or investigation" />
          <Node x={510} y={70} w={120} h={50} title="Due" sub="Retention ended" />
          <Node x={650} y={70} w={100} h={50} title="Disposed" sub="With a witness" strong />
          <Arrow d="M130 95 L158 95" marker={m} />
          <Arrow d="M300 85 L328 40" marker={m} />
          <Arrow d="M300 105 L328 160" marker={m} />
          <Arrow d="M300 95 L508 95" marker={m} />
          <Arrow d="M630 95 L648 95" marker={m} />
          <Arrow
            d="M405 140 L405 125 L520 120"
            marker={m}
            dash
            label="released"
            lx={470}
            ly={134}
          />
        </>
      )}
    </Svg>
  );
}

export const CH27: Chapter[] = [
  {
    id: "equipment",
    n: "27",
    title: "Equipment: register, maintenance, faults and temperatures",
    part: PART,
    body: `
Every result depends on an instrument, and every instrument drifts, wears and breaks. ISO 15189:2022 6.4 asks for a register of every item that can affect results, maintenance to the maker's programme, defective equipment taken out of service and labelled, and records kept for the life of the equipment. SLIPTA section 5 (Equipment management) checks the same. The **Equipment** page holds all of it.

::fig life

## The register {#register}

The **Register** lists every instrument: its name and location, serial and asset numbers, status, uptime this month, next maintenance (PM), next calibration, service contract, LIS link (connected, manual entry, none) and last fault. Filters narrow it by section (chemistry, haematology, referral), by type (analysers, fridges and freezers, centrifuges, microscopes, safety cabinets, pipettes and balances, incubators and baths, power) and by state (down, overdue, due this week, temperature due or out, out of warranty, holding results, and others). Retired items stay on the register.

| Status | Kind | Shown as |
| --- | --- | --- |
| In service | Instrument state | Status tag with icon and word |
| Down | Instrument state | Status tag with icon and word |
| Outside its band, Holding results | Instrument state | Status tag with icon and word |
| PM overdue, Calibration overdue | A job late | Status tag |
| Awaiting verification, Retired | Workflow | Neutral tag |

> rule: A defective instrument is marked **Down** the moment the fault is known, and is not used until it has been verified again (ISO 15189:2022 6.4.5 c; SLIPTA 5.8).

::fig register

## The equipment card {#card}

Open an instrument to see its card: identity (maker, model, serial, asset, software), how it was acquired (purchase, placement, donation, lease), warranty and service contract, verification before use, its maintenance schedule and history, calibration records, faults and repairs with their downtime, its temperature log where it has one, the tests that run on it and the reagents it uses.

::fig card

## When it breaks: marking it down {#down}

**Mark down** records:

- the fault, by category, and its effect on tests;
- continuity: what happens to the work meanwhile: a backup instrument, referral to a partner laboratory, hold, or a manual method;
- the repair order to the engineer, with a ticket number;
- **tell users**: the wards are told testing is delayed, and told again when it resumes (SLIPTA 4.9);
- an adverse-incident report to the maker and authorities when the fault could have harmed someone (ISO 15189:2022 6.4.6);
- a nonconformity, if the fault may have affected results.

> safety: Ask what the instrument produced before the fault was noticed. Results released since the last good QC on a faulty analyser are a look-back question, exactly as for a failed QC run (Chapter 20).

## Back in service {#back}

**Back in service** records what was fixed, the job card number and the engineer (Uganda's National Medical Equipment Guidelines ask for a job card endorsed by both parties), that the instrument was decontaminated, and the **verification before use**. For an analyser, the desk shows the QC state of its tests: QC must have passed after the repair before the analyser is back. The downtime is recorded and counts against uptime.

### Troubleshooting before calling the engineer {#trouble}

WHO's LQMS handbook (3-5) gives an order for looking at a fault, so that nothing is changed blindly:

1. Repeat the maintenance first if the results have drifted.
2. Check the sample: was it the right tube, mixed, clotted, haemolysed?
3. Check the reagents: a new lot loaded without recalibration? Expired, or stored warm?
4. Check water and power: the water supply for the analyser, the mains and the UPS.
5. Only then look at the instrument itself.
6. Change **one thing at a time**, and run QC after each change.

If it cannot be fixed in-house: use a backup instrument, ask the maker for a loan, or send the samples to a nearby laboratory, and tell the requesters about the delay. Put a note on the instrument: do not use faulty equipment.

## Maintenance and calibration {#pm}

**Log maintenance** shows a checklist of the tasks due (daily, weekly, monthly, six-monthly, annual), who did them (user, engineer, maker), and a place to record any deviation from the maker's schedule (ISO 15189:2022 6.4.5 a). Several instruments can be logged at once from the register. **Due this week** lists every task and calibration due in 7 days or overdue.

**Calibration** records the type, the provider, the certificate number, the traceability, the result, that it was reviewed before use, and the next date. A failed calibration takes the instrument out of service.

> sample: The maintenance tasks and frequencies on the demo's instruments follow the WHO Maintenance manual for laboratory equipment (2nd edition, 2008) as general routines. The maker's manual always governs.

## Temperatures {#temps}

Fridges, freezers, incubators, water baths and rooms are read twice a day and recorded against their band (SLIPTA 8.18 to 8.19). The cold storage band of 2–8 °C is from Uganda's EMHS Manual (2023, 10.2.5); other bands are the laboratory's own settings and say so. A reading out of band asks what was done, and opens a nonconformity. In the demo, Reagent fridge 2 is outside its band and holding results.

## Uptime, reliability, power and rooms {#uptime}

**Uptime** shows each instrument's uptime this month and its downtime minutes. **MTBF and MTTR** show the mean time between failures (how long it runs before breaking) and the mean time to repair (how long it stays broken). **Power and rooms** records outages and room conditions. The uptime target is the laboratory's own setting: no Ugandan target for analysers was found.

::fig uptime
`,
    figs: {
      life: {
        kind: "diagram",
        caption:
          "The life of an instrument on the desk: verified before use, in service, down, verified again, retired.",
        render: () => <EquipLife />,
      },
      register: {
        kind: "page",
        caption:
          "**Equipment · Register**: 22 instruments, one down, three overdue. Mark the centrifuge down, log maintenance or record a temperature live. Makes, serials and contracts are invented.",
        render: () => (
          <PageFig
            page="equipment"
            view="register"
            live={[
              {
                label: "Log maintenance on the chemistry analyser",
                ask: { kind: "eqlog", id: "eq1" },
              },
              {
                label: "Record a temperature, Reagent fridge 1",
                ask: { kind: "eqtemp", id: "eq4" },
              },
              { label: "Mark the haematology analyser down", ask: { kind: "eqdown", id: "eq2" } },
              { label: "Back in service: Centrifuge 2", ask: { kind: "eqdown", id: "eq3" } },
              { label: "Add equipment", ask: { kind: "eqadd" } },
            ]}
          />
        ),
      },
      card: {
        kind: "page",
        caption:
          "**Equipment · Due this week**: every maintenance task and calibration due in 7 days or overdue. Open the card of **Chemistry analyser 1** (identity, maintenance, calibration, faults, users, service and LIS) or record a calibration live.",
        render: () => (
          <PageFig
            page="equipment"
            view="due"
            live={[
              { label: "Open the card of Chemistry analyser 1", view: "eq1" },
              { label: "Record a calibration", ask: { kind: "eqcal", id: "eq1" } },
              {
                label: "Maintenance due this week (several)",
                ask: { kind: "eqpm", ids: ["eq1", "eq2"] },
              },
            ]}
          />
        ),
      },
      uptime: {
        kind: "page",
        caption:
          "**Equipment · Uptime**: each instrument's uptime and downtime this month. Invented demo data.",
        render: () => <PageFig page="equipment" view="uptime" />,
      },
    },
  },
  {
    id: "stock",
    n: "28",
    title: "Reagents and stock",
    part: PART,
    body: `
A laboratory that runs out of a reagent stops testing. A laboratory that over-orders throws expired kits away. The **Reagents and stock** page keeps the balance the way Uganda's supply chain does it, with the numbers on show.

## The numbers {#numbers}

Uganda's Essential Medicines and Health Supplies (EMHS) Manual (2023) sets the rules for every health commodity, laboratory supplies included. The desk uses them as they are written.

::fig maths

- **AMC** is the average monthly consumption, adjusted for days the item was out of stock (when it was out, nobody could use it, so raw use would understate the need).
- **Minimum 2 months, maximum 4 months** of stock. For short-lived reagents the maximum is set lower, marked as the laboratory's own setting.
- The **emergency order point** of 1 month is the laboratory's own setting: no Ugandan value was found. Below it the row says **Order now** and the request defaults to emergency.
- An item **expiring in 3 months** is short-dated (EMHS 18.2): issue it first, or redistribute it.

> rule: Count every test, including QC runs, repeats and outreach, as consumption (EMHS 10.5.1.1). A forecast from patient results alone runs out.

## The items {#items}

Every row shows the item, what it is and how it is stored, the stock on hand (and how many tests that covers), the AMC, months of stock, the minimum and maximum, the next expiry, the number of lots, the last count, and its state: stock-out, order now, below min, above max, expiring, lot held, temperature excursion. Stock states are status tags with icon and word.

::fig items

## Ordering and receiving {#orders}

**Ask for a delivery** suggests the quantity (maximum − on hand − already on order) with the working shown, routine or emergency (with a reason), and the supplier: National Medical Stores for public facilities, Joint Medical Store for private not-for-profit ones, a partner, or redistribution.

**Receive a delivery** matches what came against what was ordered, line by line, with short and over. For each lot: the number, expiry, quantity, the temperature on arrival and the condition (intact, sealed, labelled; or damaged, leaking or unsealed).

> rule: Receive cold-chain items first; if they did not arrive cold, do not receive them. Reject lab supplies with less than 3 months to expiry (EMHS 5.3.3 to 5.3.4).

::fig deliver

### A month on the stock page {#month}

- **Every day**: issue from stock first expiry first out, and write each issue on the stock card. Look at **Order now**.
- **Every week**: count the cold-chain reagents and anything near its minimum (WHO LQMS 4-7 suggests weekly counts).
- **Before the bimonthly order**: check that the AMC is right (were there days out of stock?), and send the request with the quantities the desk suggests, changed where you know better and saying why.
- **On delivery day**: receive, quarantine new lots, run acceptance, and file the delivery note.
- **At month end**: losses go to the expired and spoilt register; the monthly report goes to the store.

## A new lot: quarantine and acceptance {#accept}

A new reagent lot is not usable until it is accepted (ISO 15189:2022 6.6.3 to 6.6.4). It waits as **in acceptance**, kept apart from accepted stock. **Accept a lot** compares it with the lot in use and records QC. A rejected lot opens a nonconformity. In the demo, phosphate lot PH-1188 is in acceptance and haematology control lot HC-2231 is quarantined.

## The stock card, counts, losses {#card}

Each item has a **stock card** (bin card): every receipt, issue, loss, count and redistribution, with the running balance, as the paper card does (EMHS 10.5.1). **Count** records a physical count against the card; WHO LQMS suggests weekly counts. **Losses and stock-outs** lists expired, damaged and other losses with their value in tests, and what goes to the expired and spoilt register (HMIS 088); and the days each item was out of stock.

**Redistribute** sends stock to another facility (below minimum elsewhere, expiring here, or above maximum), recorded on the card as a negative adjustment.

## Traceability, cost and the monthly report {#trace}

**Traceability** links each lot to the tests run on it, so a recalled lot can be traced to the patients. **Tests against kits** compares the tests done with the tests the kits used should have given. **Cost** and the **Monthly report** summarise use for the store and the bimonthly order.

::fig item
`,
    figs: {
      maths: {
        kind: "table",
        caption:
          "The stock figures, their formulas (EMHS Manual 2023, table 9) and a worked example with invented numbers.",
        render: () => <StockMaths />,
      },
      items: {
        kind: "page",
        caption:
          "**Reagents and stock · Items**: four to order now, nine below minimum, six expiring, four lots held. Ask for a delivery or count live. Invented figures.",
        render: () => (
          <PageFig
            page="stock"
            view="items"
            live={[
              { label: "Ask for a delivery", ask: { kind: "order" } },
              { label: "Count three items", ask: { kind: "count", items: ["st1", "st2", "st3"] } },
              { label: "Issue magnesium reagent", ask: { kind: "issue", item: "st1" } },
            ]}
          />
        ),
      },
      deliver: {
        kind: "diagram",
        caption:
          "From the order to the bench: receive, quarantine a new lot, accept it, issue first expiry first out.",
        render: () => <Delivery />,
      },
      item: {
        kind: "page",
        caption:
          "**Reagents and stock · Orders and deliveries**. Receive a delivery, accept the new phosphate lot, or open an item's card live.",
        render: () => (
          <PageFig
            page="stock"
            view="orders"
            live={[
              { label: "Receive a delivery", ask: { kind: "stockin" } },
              { label: "Accept phosphate lot PH-1188", ask: { kind: "accept", lot: "lt5" } },
              {
                label: "Open the magnesium reagent card",
                ask: { kind: "stock_item", item: "st1" },
              },
              {
                label: "Redistribute reticulocyte stain",
                ask: { kind: "redistribute", item: "st9" },
              },
            ]}
          />
        ),
      },
    },
  },
  {
    id: "storage",
    n: "29",
    title: "Sample storage: keeping, finding and disposing",
    part: PART,
    body: `
A specimen's work is not over when the result is released. It may be needed again: for an add-on test, a repeat, a referral, a complaint, a court case. And it must not be kept for ever. The **Sample storage** page knows where every kept sample is, how long it is kept, who asked for it back, and who watched it thrown away.

::fig cycle

## Where things are {#units}

Storage is set out as **units** (a specimen fridge, a shelf in a reagent fridge, a freezer, a slide cabinet), each with **racks** or drawers, each with **boxes**, each with numbered **positions**. **Where things are** draws each box as a grid, filled and empty. In the demo: Specimen fridge 1, the specimen shelf of Reagent fridge 2, Freezer 2 (sample archive), and the slide cabinet.

## Storing {#store}

**To store** lists the samples whose report is out and which are waiting to be put away. **Store samples** takes one or many (scan or pick lab numbers), the unit, the rack and box, and the first position; the desk fills positions in order and says where each went.

> rule: A sample is stored at a recorded position, or it is lost. "Somewhere in the fridge" cannot be retrieved for an add-on test at 2 in the morning.

::fig store

## Finding and retrieving {#find}

**Find and retrieve** searches by lab number, patient or test, and lists asks to retrieve. **Ask for** a sample records what it is for (an add-on, a repeat, a referral, an investigation), who asked, and shows what matters: for an add-on, whether the sample is still stable enough for the test. **Check out** and **Check in** record a sample leaving and returning to its place.

### An add-on test at night, step by step {#addon}

1. A doctor phones: they want a magnesium added to this morning's renal function sample.
2. In **Find and retrieve**, search by the patient or the lab number. The desk shows where the sample is: unit, rack, box, position.
3. **Ask for** it, with "an add-on" as the purpose and who asked. The desk shows whether the sample is still within the time the test allows after collection, where that is set.
4. **Check it out**, take it to the bench, and run the added test.
5. **Check it in** again to the same position.

> rule: If the stability for the add-on is not set, or the sample is past it, say so to the doctor and ask for a new sample. Do not guess.

## Holds {#holds}

A **hold** stops a sample being disposed of when its time is up. There are two kinds: a **Legal hold** (for example, the police asked the hospital to keep a sample) and an **Investigation hold** (for a complaint or a nonconformity). The hold records why, who placed it and when; releasing it needs a reason. In the demo LB-4012 is on legal hold and isolate MB-5066-1 on investigation hold.

## How long to keep {#retention}

The retention periods are from ${RETENTION_SOURCE}. Where the document gives no period for a kind of sample, the desk says **Not set**. Where each kind is kept (fridge, freezer or slide cabinet) is the laboratory's own setting.

::fig rules

> sample: The retention periods are a published sample, not CSO-signed. A Ugandan laboratory's own retention policy, which may follow national rules, replaces them.

## Disposing, with a witness {#dispose}

**Due for disposal** lists samples whose retention has ended and which are not on hold. **Dispose** takes a batch, says what is left out (held samples), asks the method from the laboratory's waste policy (yellow bag to the incinerator; autoclave then incinerator; slides into the sharps bin) and a **witness**: a second person checks each lab number against the list.

> why: A disposal that nobody witnessed cannot later be proved. When a sample is asked for months later, the record says when it went, how, and who watched.

::fig dispose

## Excursions {#excursion}

When a storage unit goes out of its temperature band, the samples inside may be spoiled. **Excursions** lists each unit's excursion and asks for an **assessment** of the samples inside: what each is for and whether it is still fit, with a nonconformity linked or raised. In the demo, the specimen shelf of Reagent fridge 2 is out of band.

## Inventory figures {#figures}

**Inventory figures** count what is in store, what is due for disposal, retrievals this month and units out of band, and show how full each box and unit is.
`,
    figs: {
      cycle: {
        kind: "diagram",
        caption:
          "A kept sample's life: stored, perhaps retrieved or held, then disposed of with a witness.",
        render: () => <StoreCycle />,
      },
      store: {
        kind: "page",
        caption:
          "**Sample storage · Where things are**: units, racks and boxes as grids. Store samples or ask for one back live.",
        render: () => (
          <PageFig
            page="storage"
            view="units"
            live={[
              { label: "Store samples", ask: { kind: "st", act: "store" } },
              { label: "Ask for LB-4041", ask: { kind: "st", act: "retrieve", id: "LB-4041" } },
              { label: "Place a hold on LB-4047", ask: { kind: "st", act: "hold", id: "LB-4047" } },
              {
                label: "Release the legal hold on LB-4012",
                ask: { kind: "st", act: "hold", id: "LB-4012" },
              },
            ]}
          />
        ),
      },
      rules: {
        kind: "table",
        caption:
          "The retention rules the desk uses, with the section of the source and where each kind is kept.",
        render: () => (
          <DataRows
            label="Retention"
            head={["Sample type", "Section", "Keep", "Source section", "Kept in"]}
            rows={RULES.map((r) => [r.type, r.section, r.keep, r.clause, KEEP_WORD[r.place]])}
          />
        ),
      },
      dispose: {
        kind: "page",
        caption:
          "**Sample storage · Due for disposal**. Dispose of a batch with a witness, or assess the excursion, live.",
        render: () => (
          <PageFig
            page="storage"
            view="dispose"
            live={[
              {
                label: "Dispose of four samples",
                ask: {
                  kind: "st",
                  act: "dispose",
                  ids: ["LB-4041", "LB-4043", "LB-4045", "LB-4030"],
                },
              },
              { label: "Assess the excursion", ask: { kind: "st", act: "assess", id: "eqx7:am" } },
            ]}
          />
        ),
      },
    },
  },
];
