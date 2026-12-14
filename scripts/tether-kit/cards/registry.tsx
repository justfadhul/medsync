/**
 * The medical cards being digitised, wave by wave, and everything the workbench and the library need to show a
 * built one. Adding a card is one entry here: its views and data model live beside it (`<card>-card.tsx`,
 * `<card>-data.ts`). Wave 0 is internal medicine, in the owner's inventory order.
 */
import type { FieldDef, FormDef, SectionDef, Source } from "./card-model";
import type { ReactNode } from "react";

import {
  ART_SRC_WORD,
  ArtFileDemo,
  ArtFormDemo,
  ArtPaperDemo,
  ArtWorkbench,
} from "./art-care-card";
import {
  SAMPLE_ENTRIES as ART_ENTRIES,
  FIELDS as ART_FIELDS,
  FORMS as ART_FORMS,
  SECTIONS as ART_SECTIONS,
  SOURCES as ART_SOURCES,
} from "./art-care-data";
import { HtsFormDemo, HtsPaperDemo, HtsSlipsDemo, HtsWorkbench, SRC_WORD } from "./hts-client-card";
import { FIELDS, SAMPLE_ENTRIES, SECTIONS, SOURCES } from "./hts-client-data";

export interface CardState {
  id: string;
  title: string;
  note: string;
  render: () => ReactNode;
}

/** A part a card exports, with its props as written in code: the library's "props" table. */
export interface CardPart {
  name: string;
  file: string;
  props: string;
  note: string;
}

export interface BuiltCard {
  /** One line: what the card is, and who fills and holds it. */
  what: string;
  holder: string;
  paper: string;
  /** Where the card is in sign-off: "Not yet CSO-signed" until the CSO signs it. */
  status: string;
  /** On a card filled on several forms (summary, visit, …), the forms; its sections name theirs. */
  forms?: readonly FormDef[];
  sources: readonly Source[];
  sections: readonly SectionDef[];
  fields: readonly FieldDef[];
  /** A source's short name. */
  srcWord: Record<string, string>;
  parts: readonly CardPart[];
  /** Live renders for the library. */
  states: readonly CardState[];
  /** The workbench page body. */
  workbench: (say: (text: string) => void) => ReactNode;
  /** What the owner must decide before this card goes further. */
  open: readonly string[];
}

export interface CardEntry {
  id: string;
  /** The name in the owner's inventory. */
  title: string;
  /** The name in a side menu. */
  short: string;
  wave: 0;
  built?: BuiltCard;
}

const HTS: BuiltCard = {
  what: "The record of one HIV counselling and testing visit: who was tested, where and why, the risk assessment and consent, the test kits' readings and final result, how the result was received, TB screening, linkage to care or prevention, and the recent-infection test. The tear-off client's slip goes home with the client.",
  holder:
    "Filled by the HTS counsellor and the tester; the card stays at the health unit and the client keeps the slip.",
  paper:
    "A4, with the client's slip at card size (105 mm wide) below a cut line. Layout is Tether's own, not the MoH paper layout (the 2010 card runs over two A4 pages with the slip on the second).",
  status: "Not yet CSO-signed",
  sources: SOURCES,
  sections: SECTIONS,
  fields: FIELDS,
  srcWord: SRC_WORD,
  parts: [
    {
      name: "HtsWorkbench",
      file: "cards/hts-client-card.tsx",
      props: "{ say: (text: string) => void }",
      note: "The workbench page: Fill, Card and Print over page state, with the reveal log.",
    },
    {
      name: "CardForm",
      file: "cards/card-form.tsx",
      props: "{ sections, fields, values: Values, onChange, problems: Problem[], lead?, srcWord }",
      note: "The fill form for any card, drawn from its sections and fields, with the source's show rules.",
    },
    {
      name: "HtsSlip, HtsSlipFace",
      file: "cards/hts-client-card.tsx",
      props:
        "{ client, facility, entry: Entry, reveal: Reveal, where } · face: { …, result: ReactNode }",
      note: "One visit's slip, card-sized: only the 2010 slip's fields; the result hidden until shown. The face is shared with the printed slip.",
    },
    {
      name: "HtsSlips",
      file: "cards/hts-client-card.tsx",
      props: "{ client, facility, entries: Entry[], reveal: Reveal, where: string }",
      note: "Every slip as a timeline, newest first, or the empty card in words.",
    },
    {
      name: "HtsPaper",
      file: "cards/hts-client-card.tsx",
      props: "{ client, facility, entry: Entry | null, hide: boolean }",
      note: "The card on paper, blank (entry null) or filled; `hide` masks the sensitive answers on screen.",
    },
    {
      name: "useReveal",
      file: "cards/card-ui.tsx",
      props: "({ by, title, verb, subject, reasons }) => { isShown, ask, hide, log, dialog }",
      note: "Shared by every card: hidden until shown with a reason; every show and re-hide logged.",
    },
    {
      name: "IdentityHeader, SheetHead, SheetSection, Attr, SheetValue, SignOff",
      file: "cards/card-ui.tsx",
      props: "IdentityHeader { name, facts, place, tiles } · SheetValue { f, v, blank, hide? }",
      note: "Shared look: the person at the head with tiles; the sheet parts the Card and Print views are drawn from.",
    },
    {
      name: "SectionProgress",
      file: "cards/card-form.tsx",
      props: "{ sections, fields, values, problems }",
      note: "Where the entry stands, section by section; a press moves to the section.",
    },
    {
      name: "validate, clean",
      file: "cards/card-model.ts",
      props:
        "validate(fields, values, today, extra?) => Problem[]; clean(fields, values) => Values",
      note: "Pure: the source's required marks and record checks; clean drops answers to hidden fields.",
    },
    {
      name: "htsChecks",
      file: "cards/hts-client-data.ts",
      props: "(values: Values) => Problem[]",
      note: "This card's record checks: a visit date, and no result kept when consent is No.",
    },
  ],
  states: [
    {
      id: "blank",
      title: "Blank",
      note: "No visit saved: the card says so in words.",
      render: () => <HtsSlipsDemo entries={[]} />,
    },
    {
      id: "one",
      title: "One visit",
      note: "One client's slip; the result hidden until shown with a reason.",
      render: () => <HtsSlipsDemo entries={SAMPLE_ENTRIES.slice(0, 1)} />,
    },
    {
      id: "many",
      title: "Many visits",
      note: "Three slips, newest first. Each result opens on its own, and each opening is logged.",
      render: () => <HtsSlipsDemo entries={SAMPLE_ENTRIES} />,
    },
    {
      id: "fill",
      title: "Fill, with problems",
      note: "The form with consent No and a result entered, no serial number: the problems under their fields.",
      render: () => (
        <HtsFormDemo
          values={{
            date: "2026-12-14",
            age: "29",
            deliveryModel: "facility",
            counselled: "yes",
            consent: "no",
            finalResult: "negative",
          }}
        />
      ),
    },
    {
      id: "hidden",
      title: "Sensitive result hidden",
      note: "The filled paper card on screen: every answer that shows or implies the result is masked.",
      render: () => <HtsPaperDemo entry={SAMPLE_ENTRIES.at(-1)!} />,
    },
    {
      id: "print",
      title: "Print, blank",
      note: "The blank card at A4, for filling by hand in downtime.",
      render: () => <HtsPaperDemo entry={null} />,
    },
  ],
  workbench: (say) => <HtsWorkbench say={say} />,
  open: [
    "Layout: the printed card and the slip are Tether's own design (owner, 14 Dec 2026), not the MoH paper layout. Confirm this is acceptable for a card that may be filed beside paper ones.",
    "Which revision to follow: the fields are the 2019 tools as UgandaEMR records them (HMIS ACP 018); the 2019 paper card itself was not found. A scan of the card in use at Mulago would settle the layout and the slip.",
    "The client's slip is the 2010 one (Positive, Negative). The current final result also has INC (HTC); the slip has no box for it. Does the 2019 card still have a slip, and what does it carry?",
    "Accompanied by: ACP 018 shows it for a client aged 12 or under; the 2010 card says below 14. Which age?",
    "Which fields count as showing or implying the result (now 20, including entry reasons, prevention linkage and the recency test), and who may open them.",
    "The reasons offered when opening a result, and whether opening one needs a second person or a PIN.",
    "The CSO's sign-off on the wording and on keeping the result in ink, with no health colour.",
  ],
};

const ART: BuiltCard = {
  what: "The patient's record in HIV care, kept over years: the summary page at enrolment (care entry, treatment supporter, ART start and baseline, prior ARV/ART), a row for every visit (weight, stage, TB and TPT, ARV regimen and pill count, CPT and INH, viral load, DSDM model, next appointment), each regimen switch or substitution, and each treatment interruption.",
  holder:
    "Facility-held: kept in the patient's file at the ART clinic and filled by the clinician at each visit; the pre-ART and ART registers are filled from it (HMIS 080, 081). The patient does not carry it, so its card view is the clinic file.",
  paper:
    "A4: the summary page, then the regimen changes, visits and interruptions as ruled rows (14 blank visit rows). Layout is Tether's own, not the MoH paper layout; the 2019 paper card was not found.",
  status: "Not yet CSO-signed",
  forms: ART_FORMS,
  sources: ART_SOURCES,
  sections: ART_SECTIONS,
  fields: ART_FIELDS,
  srcWord: ART_SRC_WORD,
  parts: [
    {
      name: "ArtWorkbench",
      file: "cards/art-care-card.tsx",
      props: "{ say: (text: string) => void }",
      note: "The workbench page: New entry (four forms), Clinic file and Print, with the access log.",
    },
    {
      name: "ArtPatientBar",
      file: "cards/art-care-card.tsx",
      props: "{ patient: ArtPatient, entries: Entry[] }",
      note: "The patient with allergies, latest weight, last visit and next appointment: nothing that shows HIV status.",
    },
    {
      name: "ArtFile",
      file: "cards/art-care-card.tsx",
      props: "{ entries: Entry[], reveal: Reveal, where: string }",
      note: "The clinic file, closed until opened with a reason: summary, regimen over time, appointments, viral loads, visits, interruptions.",
    },
    {
      name: "ArtPaper",
      file: "cards/art-care-card.tsx",
      props: "{ patient, entries: Entry[], blank: boolean, hide: boolean }",
      note: "The card on A4, blank to fill by hand or filled; `hide` masks the record on screen.",
    },
    {
      name: "regimenSteps, vlResults, nextAppointment, latestSummary, latestWeight",
      file: "cards/art-care-data.ts",
      props: "(entries: Entry[]) => …",
      note: "Pure read-outs over time. None judges a value: no threshold, no kept-or-missed.",
    },
    {
      name: "artChecks",
      file: "cards/art-care-data.ts",
      props: "(values: Values) => Problem[]",
      note: "Record checks: return date after the visit, viral load not after the visit, restart after stop, a new regimen that differs.",
    },
    {
      name: "FormDef, Entry.form, FieldDef.decimal, FieldDef.future",
      file: "cards/card-model.ts",
      props: "FormDef { id, title, note, src } · Entry.form?: string",
      note: "What a longitudinal card needed of the shared model; the HTS card uses none of it.",
    },
  ],
  states: [
    {
      id: "empty",
      title: "No entries",
      note: "A new patient: the card says so in words.",
      render: () => <ArtFileDemo entries={[]} />,
    },
    {
      id: "closed",
      title: "File closed",
      note: "Seven years on the card. Closed until opened with a reason; the opening is logged below.",
      render: () => <ArtFileDemo entries={ART_ENTRIES} />,
    },
    {
      id: "enrolled",
      title: "Enrolled, no visit yet",
      note: "Only the summary page: the regimen at ART start, no viral load, no appointment.",
      render: () => <ArtFileDemo entries={ART_ENTRIES.filter((e) => e.form === "summary")} />,
    },
    {
      id: "fill",
      title: "Visit, with problems",
      note: "A return date before the visit, no DSDM model, no stage: the problems under their fields.",
      render: () => (
        <ArtFormDemo
          form="visit"
          values={{
            visitDate: "2026-12-14",
            represented: "no",
            weight: "61,5",
            regimen: "TDF-3TC-DTG",
            returnDate: "2026-12-01",
            returnReasons: ["ART drug refill"],
          }}
        />
      ),
    },
    {
      id: "change",
      title: "Regimen change",
      note: "The switch and substitution form: the reason asked follows the change type.",
      render: () => (
        <ArtFormDemo
          form="regimen"
          values={{
            rcDate: "2026-12-14",
            rcCurrent: "TDF/3TC/DTG",
            rcType: "Regimen substitution",
            rcNew: "TDF/3TC/DTG",
          }}
        />
      ),
    },
    {
      id: "hidden",
      title: "Print, file closed",
      note: "The filled card on screen with the file closed: the record masked, the tables left out.",
      render: () => <ArtPaperDemo blank={false} />,
    },
    {
      id: "print",
      title: "Print, blank",
      note: "The blank card at A4, for filling by hand in downtime.",
      render: () => <ArtPaperDemo blank />,
    },
  ],
  workbench: (say) => <ArtWorkbench say={say} />,
  open: [
    "Layout: the clinic file and the printed card are Tether's own design, not the MoH paper layout. The 2019 paper card itself was not found; a scan of the card in use at Kiruddu or Mulago would show what a clinician expects to see on paper.",
    "Which revision: the fields are the 2019 ACP 003 forms in UgandaEMR, with the earlier 122a encounter page where those are silent (weight, height, functional status, CPT/INH, ARV drugs and pill counts, viral load, DSDM, clinician). Confirm the 2019 paper visit row still has these columns.",
    "Not built yet from the 2019 forms: NCD (hypertension, diabetes), mental health, nutrition, cervical cancer and syphilis, vaccination, ADR/side effects, the psychosocial page and family tracking. Several carry thresholds in their answers (BP, FBS/RBS, SRQ-20, AUDIT-C, MUAC colour bands); those need the CSO before they appear.",
    "Adherence: the 2019 form's answers are 'Good ≥ 95%', 'Fair 85-94%', 'Poor 85-94%' (Poor repeats Fair's range: a slip in the source). The card uses the 122a words Good, Fair, Poor without percentages until the CSO gives the ranges.",
    "Units: the sources give none for CD4 (and none for weight and height; kg and cm are assumed). Confirm.",
    "Sensitivity: the whole card shows HIV status, so the clinic file opens as a whole with a reason. Should the fill desk in the ART clinic be open by default, as now, and should the header's next-appointment date count as sensitive outside the clinic?",
    "The reasons offered when opening the file, and whether opening it needs a second person or a PIN.",
    "Appointment kept: the 2010 ART register counts a visit within 7 days after the appointment as kept. Tether does not judge kept or missed; should it, and by which rule?",
    "The CSO's sign-off on every list (regimens as the sources list them, reasons, TB and TPT statuses) and on keeping the viral load in ink with no colour.",
  ],
};

export const CARDS: readonly CardEntry[] = [
  {
    id: "hts",
    short: "HTS client card",
    title: "HIV counselling and testing client card",
    wave: 0,
    built: HTS,
  },
  {
    id: "art-care",
    short: "ART care card",
    title: "HIV care/ART card",
    wave: 0,
    built: ART,
  },
  { id: "art-appointment", short: "ART appointment card", title: "ART appointment card", wave: 0 },
  {
    id: "tb",
    short: "TB treatment card",
    title: "TB treatment card and patient identity card",
    wave: 0,
  },
  {
    id: "hypertension",
    short: "Hypertension / CVD card",
    title: "Hypertension / CVD patient card",
    wave: 0,
  },
  {
    id: "diabetes",
    short: "Diabetes card or book",
    title: "Diabetes patient card or book",
    wave: 0,
  },
  { id: "opd-book", short: "OPD book", title: "Patient exercise book / OPD book", wave: 0 },
  { id: "epilepsy", short: "Epilepsy clinic card", title: "Epilepsy clinic card", wave: 0 },
  { id: "warfarin", short: "Warfarin card", title: "Anticoagulation (warfarin) card", wave: 0 },
];

export type CardId = (typeof CARDS)[number]["id"];
