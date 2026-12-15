/**
 * The medical cards being digitised, wave by wave, and everything the workbench and the library need to show a
 * built one. Adding a card is one entry here: its views and data model live beside it (`<card>-card.tsx`,
 * `<card>-data.ts`). Wave 0 is internal medicine, in the owner's inventory order.
 */
import type { FieldDef, FormDef, SectionDef, Source } from "./card-model";
import type { ReactNode } from "react";

import {
  APPT_SRC_WORD,
  ApptCardDemo,
  ApptFormDemo,
  ApptPaperDemo,
  ApptTimelineDemo,
  ApptWorkbench,
} from "./art-appointment-card";
import {
  SAMPLE_ENTRIES as APPT_ENTRIES,
  FIELDS as APPT_FIELDS,
  FORMS as APPT_FORMS,
  SECTIONS as APPT_SECTIONS,
  SOURCES as APPT_SOURCES,
} from "./art-appointment-data";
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
import {
  DM_SRC_WORD,
  DmCardDemo,
  DmChecksDemo,
  DmFormDemo,
  DmGraphDemo,
  DmPaperDemo,
  DmPatientCardDemo,
  DmWorkbench,
} from "./diabetes-card";
import {
  SAMPLE_ENTRIES as DM_ENTRIES,
  FIELDS as DM_FIELDS,
  FORMS as DM_FORMS,
  SECTIONS as DM_SECTIONS,
  SOURCES as DM_SOURCES,
  entryDate as dmEntryDate,
} from "./diabetes-data";
import {
  EPI_SRC_WORD,
  EpiCardDemo,
  EpiFormDemo,
  EpiGraphDemo,
  EpiPaperDemo,
  EpiPatientCardDemo,
  EpiWorkbench,
} from "./epilepsy-card";
import {
  SAMPLE_ENTRIES as EPI_ENTRIES,
  FIELDS as EPI_FIELDS,
  FORMS as EPI_FORMS,
  SECTIONS as EPI_SECTIONS,
  SOURCES as EPI_SOURCES,
  entryDate as epiEntryDate,
} from "./epilepsy-data";
import { HtsFormDemo, HtsPaperDemo, HtsSlipsDemo, HtsWorkbench, SRC_WORD } from "./hts-client-card";
import { FIELDS, SAMPLE_ENTRIES, SECTIONS, SOURCES } from "./hts-client-data";
import {
  HTN_SRC_WORD,
  HtnCardDemo,
  HtnFormDemo,
  HtnGraphDemo,
  HtnPaperDemo,
  HtnPatientCardDemo,
  HtnWorkbench,
} from "./hypertension-cvd-card";
import {
  SAMPLE_ENTRIES as HTN_ENTRIES,
  FIELDS as HTN_FIELDS,
  FORMS as HTN_FORMS,
  SECTIONS as HTN_SECTIONS,
  SOURCES as HTN_SOURCES,
  entryDate as htnEntryDate,
} from "./hypertension-cvd-data";
import {
  OPD_SRC_WORD,
  OpdBookDemo,
  OpdFormDemo,
  OpdPageDemo,
  OpdPaperDemo,
  OpdPatientPageDemo,
  OpdTimelineDemo,
  OpdWorkbench,
} from "./opd-book-card";
import {
  SAMPLE_ENTRIES as OPD_ENTRIES,
  FIELDS as OPD_FIELDS,
  FORMS as OPD_FORMS,
  SECTIONS as OPD_SECTIONS,
  SOURCES as OPD_SOURCES,
  entryDate as opdEntryDate,
} from "./opd-book-data";
import {
  TB_SRC_WORD,
  TbCalendarDemo,
  TbCardDemo,
  TbFormDemo,
  TbIdentityDemo,
  TbPaperDemo,
  TbWorkbench,
} from "./tb-treatment-card";
import {
  SAMPLE_ENTRIES as TB_ENTRIES,
  FIELDS as TB_FIELDS,
  FORMS as TB_FORMS,
  SECTIONS as TB_SECTIONS,
  SOURCES as TB_SOURCES,
  entryDate as tbEntryDate,
} from "./tb-treatment-data";
import {
  WF_SRC_WORD,
  WfCardDemo,
  WfDiaryDemo,
  WfFormDemo,
  WfGraphDemo,
  WfPaperDemo,
  WfSafetyDemo,
  WfWorkbench,
} from "./warfarin-card";
import {
  SAMPLE_ENTRIES as WF_ENTRIES,
  FIELDS as WF_FIELDS,
  FORMS as WF_FORMS,
  SECTIONS as WF_SECTIONS,
  SOURCES as WF_SOURCES,
  entryDate as wfEntryDate,
} from "./warfarin-data";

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
    "A4, with the client's slip below a cut line, landscape at card size (150 mm wide, 1.6 : 1). Layout is Tether's own, not the MoH paper layout (the 2010 card runs over two A4 pages with the slip on the second).",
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
      note: "One visit's slip, landscape like a card (who, where and when, the result; signatures in a strip): only the 2010 slip's fields; the result hidden until shown. The face is shared with the printed slip.",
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
      name: "IdentityHeader, SheetHead, SheetSection, Attr, SheetValue, SignOff, LandscapeCard",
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

const APPT: BuiltCard = {
  what: "The card the patient carries between visits to the ART clinic: the day and date she is next expected and what the visit is for, and each visit's date with the next one given. Behind it, the facility's side: the appointment book's row at each visit (HMIS 053) and, when an appointment is missed, each follow-up with its outcome and any new date (HMIS 053 follow-up, ACP 007).",
  holder:
    "Held by the patient. Written at each visit by the health worker or lay provider who gives the appointment, at the same time as the appointment book and the clinic file (DSD guide, 2020). Follow-ups are the clinic's and stay in the book.",
  paper:
    "A4, one folded card per sheet: front and back as landscape cards (150 mm wide, 1.6 : 1), cut and fold lines, six rows for visits. Layout is Tether's own; no copy of the Ministry's client hand-held card was found.",
  status: "Not yet CSO-signed",
  forms: APPT_FORMS,
  sources: APPT_SOURCES,
  sections: APPT_SECTIONS,
  fields: APPT_FIELDS,
  srcWord: APPT_SRC_WORD,
  parts: [
    {
      name: "ApptWorkbench",
      file: "cards/art-appointment-card.tsx",
      props: "{ say: (text: string) => void }",
      note: "The workbench page: New entry (appointment, missed appointment), Her card and Print, with the access log.",
    },
    {
      name: "ApptPatientBar",
      file: "cards/art-appointment-card.tsx",
      props: "{ patient: ArtPatient, entries: Entry[] }",
      note: "The patient with the next appointment, last seen, missed appointments and her phone: nothing that shows HIV status.",
    },
    {
      name: "ApptCard, CardFront, CardBack",
      file: "cards/art-appointment-card.tsx",
      props: "{ patient, entries: Entry[] } · faces: { …, blank: boolean }",
      note: "The card she carries, landscape: the front with the next day and date, the back with every visit. Sized in em; the same faces print.",
    },
    {
      name: "ApptTimeline",
      file: "cards/art-appointment-card.tsx",
      props: "{ entries: Entry[], reveal: Reveal, where: string }",
      note: "Every visit and follow-up, newest first. Type and mode of care, service point and medicine due are hidden until shown with a reason.",
    },
    {
      name: "CareCardLink",
      file: "cards/art-appointment-card.tsx",
      props: "{ entries: Entry[] }",
      note: "Each visit's next date beside the clinic file's return date that day: same, differs, or no care visit. Never corrects either card.",
    },
    {
      name: "ApptPaper",
      file: "cards/art-appointment-card.tsx",
      props: "{ patient, entries: Entry[], blank: boolean }",
      note: "The card on A4 with cut and fold lines, blank or filled.",
    },
    {
      name: "currentAppointment, careCardAgreement, weekday, apptChecks",
      file: "cards/art-appointment-data.ts",
      props:
        "(entries: Entry[]) => … · (entries, care: Entry[]) => … · (iso) => string · (values) => Problem[]",
      note: "Pure: the appointment she holds now (a later reschedule wins), the match with the care card by date, the day of a date, and the dates-in-order checks of the 053 form.",
    },
  ],
  states: [
    {
      id: "empty",
      title: "New card",
      note: "No visit yet: the front says so in words, the back is lines to write on.",
      render: () => <ApptCardDemo entries={[]} />,
    },
    {
      id: "card",
      title: "Her card",
      note: "Four visits since the card was issued on 2 Mar 2026. Each next date agrees with the clinic file.",
      render: () => <ApptCardDemo entries={APPT_ENTRIES} />,
    },
    {
      id: "timeline",
      title: "Every appointment",
      note: "Visits and the two follow-ups of 31 Aug, newest first. The care details open with a reason, logged below.",
      render: () => <ApptTimelineDemo entries={APPT_ENTRIES} />,
    },
    {
      id: "fill",
      title: "Appointment, with problems",
      note: "A next appointment before the visit, no type of care, no name: the problems under their fields.",
      render: () => (
        <ApptFormDemo
          form="visit"
          values={{
            visitDate: "2026-12-14",
            apptDate: "2026-12-14",
            days: "90",
            nextDate: "2026-12-01",
            nextFor: "Refill visit",
          }}
        />
      ),
    },
    {
      id: "missed",
      title: "Missed appointment follow-up",
      note: "Rescheduled chosen with no date, and a home visit with no day: the 053 form requires both.",
      render: () => (
        <ApptFormDemo
          form="missed"
          values={{
            missedDate: "2026-12-07",
            followDate: "2026-12-14",
            followType: ["Phone call"],
            outcome: ["Spoke with someone else", "Client visit rescheduled"],
            nextStep: ["Home visit on"],
          }}
        />
      ),
    },
    {
      id: "print",
      title: "Print, her card",
      note: "Front and back at card size with cut and fold lines. Nothing on it says HIV or ART.",
      render: () => <ApptPaperDemo blank={false} />,
    },
    {
      id: "blank",
      title: "Print, blank",
      note: "The blank card, for writing by hand.",
      render: () => <ApptPaperDemo blank />,
    },
  ],
  workbench: (say) => <ApptWorkbench say={say} />,
  open: [
    "The real card: no copy or scan of the Ministry's client hand-held appointment card was found (MoH, UgandaEMR and DSD material searched). A photo of the card Kiruddu or Mulago hands out would settle its fields, its size and what it says on its face.",
    "Discretion: this card says neither HIV nor ART, and names no clinic, only the hospital. Its number is the hospital number, not the clinic file number (KIR-ART-…), which names ART. Confirm, or say what the real card prints.",
    "What a visit is for: the card offers the DSD guide's words (comprehensive clinical evaluation, clinical review, refill visit, CCLAD pick-up). The clinic file keeps the 2019 reasons (ART drug refill, lab monitoring…), which name ART. Which belong on her card?",
    "Kept or missed: the ART register counts a visit within 7 days after the appointment as kept (2010 manual). The card does not judge; should the desk say so, and by which rule?",
    "Drugs and dates: the DSD guide says to schedule in line with the medicine given. Should the desk show the date the drugs given run to beside the next appointment? That is arithmetic on # days, not advice, but it needs the CSO.",
    "Mode of care: ACP 007 lists FTDR; the 122a page on the clinic file lists FTR for the same model. One spelling across the cards?",
    "The reasons offered when showing the care details, and whether the card's own number may carry the clinic's code.",
    "The CSO's sign-off on the wording, the lists (follow-up outcomes, reasons for missing) and the printed card.",
  ],
};

const TB: BuiltCard = {
  what: "The record of one course of TB treatment, and the patient's own card. The treatment card: registration (unit TB number, disease classification and patient type, regimen, DOT model and supporter, TB/HIV, risk group, sputum and weight before treatment), every dose by day with the WHO card's marks (√ observed, X collected for several days with a line to the last day supplied, Ø did not come), follow-ups with sputum and weight, and the outcome. The identity card repeats who, the treatment, sputum, weight and the appointment dates, and nothing about HIV.",
  holder:
    "The treatment card is the facility's, filled by the TB clinic nurse or clinician; under community DOT the treatment supporter records each dose on it and the SCHW brings the tallies in (NTLP manual, 2017). The patient keeps the identity card. One record fills both, so they never disagree.",
  paper:
    "Treatment card: A4, the day rows drawn as one calendar per month with the phases as a timeline; blank, a month per row with days 1 to 31, as on paper. Identity card: A4, one folded card per sheet, front and back landscape at card size (150 mm wide, 1.6 : 1). Layout is Tether's own; the current Ugandan paper card was not found.",
  status: "Not yet CSO-signed",
  forms: TB_FORMS,
  sources: TB_SOURCES,
  sections: TB_SECTIONS,
  fields: TB_FIELDS,
  srcWord: TB_SRC_WORD,
  parts: [
    {
      name: "TbWorkbench",
      file: "cards/tb-treatment-card.tsx",
      props: "{ say: (text: string) => void }",
      note: "The workbench page: New entry (four forms), Treatment card, Identity card and Print, with the access log.",
    },
    {
      name: "TbPatientBar",
      file: "cards/tb-treatment-card.tsx",
      props: "{ patient: TbPatient, entries: Entry[] }",
      note: "The patient with the phase and month, days observed, latest sputum and next appointment. Nothing about HIV.",
    },
    {
      name: "PhaseTimeline",
      file: "cards/tb-treatment-card.tsx",
      props: "{ plan: PhasePlan, entries: Entry[] }",
      note: "Intensive then continuation phase as one bar: passed solid, planned as an outline (from the regimen's name only), today, sputum ticks. Sized in em; prints.",
    },
    {
      name: "DoseCalendar, DoseKey",
      file: "cards/tb-treatment-card.tsx",
      props:
        "{ entries: Entry[], months?: string[], focus?: Set<string>, cols?: 'screen' | 'print' }",
      note: "One calendar per month, Monday first: √, X and Ø as ink glyphs over the supply's line, intensive days on a sunk tint, today ringed. Shape alone tells marks apart; black and white in print.",
    },
    {
      name: "PhaseCounts",
      file: "cards/tb-treatment-card.tsx",
      props: "{ entries: Entry[] }",
      note: "Days so far in each phase: observed, at home, did not come, no mark. A count, not an adherence judgement.",
    },
    {
      name: "TreatmentCard",
      file: "cards/tb-treatment-card.tsx",
      props: "{ entries: Entry[], reveal: Reveal, where: string }",
      note: "The card on screen: course, doses by day, days by phase, sputum and weight, follow-ups, registration with TB/HIV hidden until shown, outcome.",
    },
    {
      name: "IdentityCard, IdentityFront, IdentityBack",
      file: "cards/tb-treatment-card.tsx",
      props: "{ patient, entries: Entry[] } · faces: { …, blank: boolean }",
      note: "The patient's card, landscape: who, the treatment and the next appointment; sputum, weight and every appointment date. No HIV field. The same faces print.",
    },
    {
      name: "TbPaper, IdPaper",
      file: "cards/tb-treatment-card.tsx",
      props: "{ patient, entries: Entry[], blank: boolean, hide?: boolean }",
      note: "The treatment card on A4 (TB/HIV masked with `hide`) and the identity card to cut and fold, filled or blank.",
    },
    {
      name: "phasePlan, doseDays, doseCounts, sputumRows, regimenPhases, tbChecks",
      file: "cards/tb-treatment-data.ts",
      props: "(entries: Entry[]) => … · (name: string) => … · (values: Values) => Problem[]",
      note: "Pure: the phases from the start date, the recorded switch and the regimen's name; each day's marks; counts by phase; the sputum rows; the record's date and count checks.",
    },
  ],
  states: [
    {
      id: "empty",
      title: "New patient",
      note: "No entries yet: the card says so in words.",
      render: () => <TbCardDemo entries={[]} />,
    },
    {
      id: "calendar",
      title: "Doses by day",
      note: "Fourteen weeks in: √ observed by his sister, X at each collection, the line through days at home, one Ø on 12 Oct.",
      render: () => <TbCalendarDemo entries={TB_ENTRIES} />,
    },
    {
      id: "intensive",
      title: "Still in the intensive phase",
      note: "The card as it stood on 8 Nov: the switch is planned from the regimen's name, not yet recorded.",
      render: () => (
        <TbCalendarDemo entries={TB_ENTRIES.filter((e) => tbEntryDate(e) < "2026-11-09")} />
      ),
    },
    {
      id: "card",
      title: "Treatment card",
      note: "The whole card on screen. The TB/HIV fields open with a reason, logged.",
      render: () => <TbCardDemo entries={TB_ENTRIES} />,
    },
    {
      id: "identity",
      title: "Identity card",
      note: "His own card, front and back. No HIV field, no dose marks.",
      render: () => <TbIdentityDemo entries={TB_ENTRIES} />,
    },
    {
      id: "fill-doses",
      title: "Dose marks, with problems",
      note: "X with no number of days, and a range that ends before it starts: the problems under their fields.",
      render: () => <TbFormDemo form="doses" values={{ doseDate: "2026-12-14", mark: "supply" }} />,
    },
    {
      id: "fill-start",
      title: "Registration, with problems",
      note: "EPTB with no site, no unit TB number, no DOT model, a start before registration.",
      render: () => (
        <TbFormDemo
          form="start"
          values={{
            regDate: "2026-12-14",
            diseaseClass: "EPTB",
            startDate: "2026-12-10",
            regimen: "2RHZE/10RH",
          }}
        />
      ),
    },
    {
      id: "print",
      title: "Print, treatment card",
      note: "A4, TB/HIV masked: the day rows as calendars in black and white.",
      render: () => <TbPaperDemo which="treatment" blank={false} />,
    },
    {
      id: "print-blank",
      title: "Print, blank treatment card",
      note: "A month per row, days 1 to 31, for marking by hand in downtime.",
      render: () => <TbPaperDemo which="treatment" blank />,
    },
    {
      id: "print-id",
      title: "Print, identity card",
      note: "Front and back at card size with cut and fold lines.",
      render: () => <TbPaperDemo which="identity" blank={false} />,
    },
  ],
  workbench: (say) => <TbWorkbench say={say} />,
  open: [
    "Sensitivity of TB status: the treatment card and the identity card both say TB. For now only the TB/HIV fields are hidden until shown with a reason; should the TB card itself open with a reason outside the TB clinic, and should the identity card's face say TB at all?",
    "The real card: no copy of the current Ugandan TB patient treatment card or of a Ugandan TB identity card was found (the NTLP manual lists the card in Annex 8.2 without printing it). A photo of the cards Mulago's chest and TB clinic uses would settle the fields and the layout. The identity card follows the WHO one (2006).",
    "One card or two: built as one card entry with two faces, because every identity card field is a treatment card field filled at the same visit. Confirm, or split them in the inventory.",
    "The marks: √, X with a line, Ø are the WHO 2006 card's. Under community DOT the supporter's tally is a √ per dose; days in a supply with no tally show the line only, read as 'at home, not observed'. Is that how Ugandan supporters mark the card, and is there a mark for a dose refused or vomited?",
    "Regimens: the list is UgandaEMR's (2RHZE/6EH, 2RHZE/10RH, 2RHZ/4RH) plus the NTLP manual's 2RHZE/4RH. Which are current? Tablets per dose stay a free field, never suggested; the dosing table in the NTLP manual is not used until the CSO signs it.",
    "Planned dates: the timeline's planned switch and end are arithmetic on the regimen's name (2RHZE/4RH: two months, then four). The CSO should confirm this is acceptable, and whether month means calendar month or a count of doses.",
    "Sputum: the rows are the WHO register's (before treatment, 2 or 3 months, 5 months, end of treatment); the NTLP manual says 2 (3), 5 and 6 months in one place and 2 (3), 5 and 8 in another. Which rows, and should Xpert results have their own field? Smear results stay in ink with no colour until the CSO says otherwise.",
    "Not built from UgandaEMR yet: referral and transfer in, DM and BP monitoring (its answers carry blood sugar thresholds), mental health, CD4 and viral load, contact screening, the second-line form (HMIS TB 001).",
    "The reasons offered when showing the TB/HIV fields, and the CSO's sign-off on every list, the wording and the printed cards.",
  ],
};

const HTN: BuiltCard = {
  what: "The record of a patient's hypertension and cardiovascular risk over many visits at an NCD clinic, and the card the patient keeps. The clinic card: registration (unique patient treatment number, the diagnosis as on the WHO HEARTS card: hypertension newly treated or already on treatment, prior heart attack and whether in the past 3 years, prior stroke, chronic kidney disease, diabetes, smoking; the Uganda Clinical Guidelines' risk factors; the treatment she came with, as written), then each visit (blood pressure with a second reading, weight with BMI, fasting sugar, the medicines given as written with N new and D discontinued, adherence in her words, referral, investigations, new complications, the next visit). Blood pressure by visit is drawn as an ink graph. The patient's card carries who, the medicines written last, the next date, and each visit's reading.",
  holder:
    "The clinic card is the NCD clinic's, filled by the nurse or clinician at every visit; at Mulago's ISS clinic the HEARTS card and register were filled at each visit (Resolve to Save Lives, 2023). The patient keeps her own card. One record fills both, so they never disagree.",
  paper:
    "Clinic card: A4, the graph without the reference line, the visits as ruled rows; blank, twelve visit rows to fill by hand. Patient's card: A4, one folded card per sheet, front and back landscape at bank-card size (90 mm, 1.6 : 1). Layout is Tether's own; no current Ugandan hypertension card was found.",
  status: "Not yet CSO-signed",
  forms: HTN_FORMS,
  sources: HTN_SOURCES,
  sections: HTN_SECTIONS,
  fields: HTN_FIELDS,
  srcWord: HTN_SRC_WORD,
  parts: [
    {
      name: "HtnWorkbench",
      file: "cards/hypertension-cvd-card.tsx",
      props: "{ say: (text: string) => void }",
      note: "The workbench page: New entry (registration, visit), Card, Patient's card and Print.",
    },
    {
      name: "HtnPatientBar",
      file: "cards/hypertension-cvd-card.tsx",
      props: "{ patient: HtnPatient, entries: Entry[] }",
      note: "The patient with the latest reading (both when two were taken), visits so far, weight with BMI and the next appointment. No reading is judged.",
    },
    {
      name: "BpGraph, BpKey",
      file: "cards/hypertension-cvd-card.tsx",
      props: "{ points: BpPoint[], reference?: boolean, height?: number }",
      note: "Blood pressure by visit, placed by date: systolic a filled dot, diastolic an open square, a stem between, figures beside, the latest ringed. Drawn at its container's width so text keeps one size. Ink only; the UCG 2023 target as two hairlines only when asked for, cited and marked not CSO-signed. Its aria-label reads every reading.",
    },
    {
      name: "VisitTable",
      file: "cards/hypertension-cvd-card.tsx",
      props: "{ entries: Entry[], blank?: boolean, rows?: number }",
      note: "Every visit as a row: date, both readings, weight and BMI, the medicines as written with N and D chips, adherence, next visit. A list of lines on a narrow screen. Ruled blank rows on paper.",
    },
    {
      name: "HtnCard",
      file: "cards/hypertension-cvd-card.tsx",
      props: "{ entries: Entry[], reference: boolean, onReference: (on: boolean) => void }",
      note: "The card on screen: the graph with its reference toggle, the visits, the registration, investigations and complications.",
    },
    {
      name: "PatientCard, PatientFront, PatientBack",
      file: "cards/hypertension-cvd-card.tsx",
      props: "{ patient, entries: Entry[] } · faces: { …, blank: boolean, paper?: boolean }",
      note: "The patient's card, landscape: who, the medicines written last, the next appointment; each visit's date, reading, weight and next date. The same faces print.",
    },
    {
      name: "HtnPaper, PatientPaper",
      file: "cards/hypertension-cvd-card.tsx",
      props: "{ patient, entries: Entry[], blank: boolean }",
      note: "The clinic card on A4 and the patient's card to cut and fold, filled or blank.",
    },
    {
      name: "bpSeries, weights, bmi, medLines, latestMeds, nextAppointment, htnChecks",
      file: "cards/hypertension-cvd-data.ts",
      props:
        "(entries: Entry[]) => … · (written: string) => MedLine[] · (values: Values) => Problem[]",
      note: "Pure: each visit's first and second reading (never averaged or picked), weights with BMI (arithmetic, no category), the written medicine lines and their codes, the next date; the record's checks (both halves of a second reading, diastolic below systolic, next visit after this one). No range, threshold or dose.",
    },
  ],
  states: [
    {
      id: "empty",
      title: "New patient",
      note: "No entries yet: the card says so in words.",
      render: () => <HtnCardDemo entries={[]} />,
    },
    {
      id: "graph",
      title: "Blood pressure by visit",
      note: "Seven visits since June, placed by date: the August visit came a week late.",
      render: () => <HtnGraphDemo entries={HTN_ENTRIES} />,
    },
    {
      id: "first",
      title: "After the first visit",
      note: "Registration and one visit: one point, no line yet.",
      render: () => (
        <HtnCardDemo entries={HTN_ENTRIES.filter((e) => htnEntryDate(e) <= "2026-06-08")} />
      ),
    },
    {
      id: "card",
      title: "The card",
      note: "The whole card on screen, with the reference line off.",
      render: () => <HtnCardDemo entries={HTN_ENTRIES} />,
    },
    {
      id: "reference",
      title: "With the reference line",
      note: "The UCG 2023 target drawn as two hairlines, cited and marked not CSO-signed. No reading is marked against it.",
      render: () => <HtnCardDemo entries={HTN_ENTRIES} reference />,
    },
    {
      id: "patient",
      title: "Patient's card",
      note: "Her own card, front and back.",
      render: () => <HtnPatientCardDemo entries={HTN_ENTRIES} />,
    },
    {
      id: "fill-visit",
      title: "Visit, with problems",
      note: "The two numbers swapped, half a second reading, no treatment written, a next visit before today's.",
      render: () => (
        <HtnFormDemo
          form="visit"
          values={{
            visitDate: "2026-12-14",
            sys1: "88",
            dia1: "142",
            sys2: "140",
            nextDate: "2026-12-01",
          }}
        />
      ),
    },
    {
      id: "fill-reg",
      title: "Registration",
      note: "A new registration: prior heart attack opens its follow-up question.",
      render: () => <HtnFormDemo form="reg" values={{ regDate: "2026-12-14", priorMi: "Yes" }} />,
    },
    {
      id: "print",
      title: "Print, clinic card",
      note: "A4 in black and white: registration, the graph, every visit, investigations.",
      render: () => <HtnPaperDemo which="card" blank={false} />,
    },
    {
      id: "print-blank",
      title: "Print, blank clinic card",
      note: "Tick boxes, write lines and twelve ruled visit rows, for downtime.",
      render: () => <HtnPaperDemo which="card" blank />,
    },
    {
      id: "print-patient",
      title: "Print, patient's card",
      note: "Front and back at card size with cut and fold lines.",
      render: () => <HtnPaperDemo which="patient" blank={false} />,
    },
  ],
  workbench: (say) => <HtnWorkbench say={say} />,
  open: [
    "The real card: no current Ministry of Health Uganda hypertension or NCD patient card, HMIS NCD clinic register, or UgandaEMR NCD clinic form was found, nor Mulago ISS's adapted CVD card. The card follows the WHO HEARTS CVD patient treatment card (2018). A photo of the card Mulago's medical outpatients NCD clinic uses would settle the fields and the layout.",
    "The patient's own card is Tether's: no WHO HEARTS or Ugandan patient-held card was found. Confirm what it should carry (here: the medicines written last, the next date, each visit's reading and weight), and whether it should name the condition on its face.",
    "Targets: the graph can draw the UCG 2023 general target (below 140/90 mmHg, p. 312) as a reference line, off by default and marked not CSO-signed. The lower target with high CVD risk (below 130/80, p. 314) is not drawn. Should either be shown at all, and who decides which applies to a patient?",
    "Control and flags: no reading is coloured, banded or flagged, and nothing says controlled or not. Whether the card should mark a reading (and which, with what icon and word) needs the CSO; so does the HEARTS register's control definition and the UgandaEMR HTN status answers, which carry thresholds in their wording and are not built.",
    "Which reading counts when two are taken: the graph and the patient's card use the first; neither is averaged or picked. The CSO should decide.",
    "Medicines: written as free lines with N new and D discontinued, as the HEARTS card codes them; no medicine is pre-filled and no dose is shown or checked. The sample lists names only. Should the visit pick from the formulary, and should the UCG 2023 steps or the MJAP protocol ever be shown? Neither is used until the CSO signs it.",
    "Adherence is free text in the patient's words (the MJAP protocol says to assess it at each visit, without an answer list). Choose the answers, if any.",
    "Height and BMI: height is asked once so each visit shows BMI; it is not on the HEARTS card. No BMI category is shown. Confirm, and whether waist circumference belongs here.",
    "Not built: the HEARTS card's diabetes treatment block (left to the diabetes card), the CVD risk score (UCG 2023 says to assess it; the chart is not CSO-signed), the unique number's format, and the CSO's sign-off on every list, the wording and the printed cards.",
  ],
};

const DM: BuiltCard = {
  what: "The record of a patient's diabetes over many visits at an NCD clinic, and the card the patient keeps. The clinic card: registration (unique patient treatment number; the type and year diagnosed, as written; hypertension, chronic kidney disease and smoking as on the WHO HEARTS card; the Uganda Clinical Guidelines' risk factors and chronic complications so far; any admission for an acute complication; the treatment and insulin he came with, as written), then each visit (blood glucose with whether it was fasting, random or after a meal, HbA1c when done with its sample date, blood pressure, weight with BMI, feet looked at for ulcers and the yearly amputation-risk check, the retinal exam, investigations, the medicines as written with N new and D discontinued, insulin as written, low sugar episodes and adherence in his words, referral, new complications, the next visit). Blood glucose by visit is drawn as an ink graph; a periodic-checks panel shows when each check was last recorded. The patient's card carries who, the medicines and insulin written last, the next date, and each visit's sugar with F or R.",
  holder:
    "The clinic card is the NCD clinic's, filled by the nurse or clinician at every visit. The patient keeps his own card (or a page of his book). One record fills both, so they never disagree.",
  paper:
    "Clinic card: A4, the graph without the reference line, the periodic checks, the visits as ruled rows; blank, twelve visit rows and the checks to fill by hand. Patient's card: A4, one folded card per sheet, front and back landscape at bank-card size (90 mm, 1.6 : 1). Layout is Tether's own; no current Ugandan diabetes card or book was found.",
  status: "Not yet CSO-signed",
  forms: DM_FORMS,
  sources: DM_SOURCES,
  sections: DM_SECTIONS,
  fields: DM_FIELDS,
  srcWord: DM_SRC_WORD,
  parts: [
    {
      name: "DmWorkbench",
      file: "cards/diabetes-card.tsx",
      props: "{ say: (text: string) => void }",
      note: "The workbench page: New entry (registration, visit), Card, Patient's card and Print.",
    },
    {
      name: "DmPatientBar",
      file: "cards/diabetes-card.tsx",
      props: "{ patient: DmPatient, entries: Entry[] }",
      note: "The patient with the type and year diagnosed, the latest glucose with its kind, the latest HbA1c with its sample date, blood pressure and the next appointment. No reading is judged.",
    },
    {
      name: "GlucoseGraph, GlucoseKey",
      file: "cards/diabetes-card.tsx",
      props: "{ points: GlucosePoint[], reference?: boolean, height?: number }",
      note: "Blood glucose by visit, placed by date: fasting a filled dot (only these joined), random an open circle, after a meal an open diamond, figures and codes above, the latest ringed. Drawn at its container's width. Ink only; the UCG 2023 fasting target as one hairline only when asked for, cited and marked not CSO-signed. Its aria-label reads every reading with its kind.",
    },
    {
      name: "PeriodicChecks",
      file: "cards/diabetes-card.tsx",
      props: "{ entries: Entry[] }",
      note: "HbA1c, retinal exam, amputation-risk foot check, urine protein, creatinine, lipids: the latest recorded with its result as written and how often in the source's words. Nothing is called due or overdue.",
    },
    {
      name: "VisitTable",
      file: "cards/diabetes-card.tsx",
      props: "{ entries: Entry[], blank?: boolean, rows?: number }",
      note: "Every visit as a row: date, glucose with its kind and HbA1c, BP and weight with BMI, feet and eyes, medicines with N and D chips and insulin as written, adherence and low sugar, next visit. A list of lines on a narrow screen. Ruled blank rows on paper.",
    },
    {
      name: "DmCard",
      file: "cards/diabetes-card.tsx",
      props: "{ entries: Entry[], reference: boolean, onReference: (on: boolean) => void }",
      note: "The card on screen: the graph with its reference toggle, the periodic checks, the registration and new complications, the visits.",
    },
    {
      name: "PatientCard, PatientFront, PatientBack",
      file: "cards/diabetes-card.tsx",
      props: "{ patient, entries: Entry[] } · faces: { …, blank: boolean, paper?: boolean }",
      note: "The patient's card, landscape: who, the medicines and insulin written last, the next appointment; each visit's date, sugar with F or R, BP, weight and next date. The same faces print.",
    },
    {
      name: "DmPaper, PatientPaper",
      file: "cards/diabetes-card.tsx",
      props: "{ patient, entries: Entry[], blank: boolean }",
      note: "The clinic card on A4 and the patient's card to cut and fold, filled or blank.",
    },
    {
      name: "glucoseSeries, hba1cSeries, checksDone, bmi, medLines, latestMeds, nextAppointment, dmChecks",
      file: "cards/diabetes-data.ts",
      props:
        "(entries: Entry[]) => … · (written: string) => MedLine[] · (values: Values, today: string) => Problem[]",
      note: "Pure: each reading with its kind (a reading without one is left out), HbA1c by sample date, each check's latest record, BMI (arithmetic, no category), the written medicine lines and codes, the next date; the record's checks (a reading says fasting or random, BP whole and the right way round, the HbA1c sample not after the visit, the year diagnosed not in the future, next visit after this one). No range, threshold, due date or dose.",
    },
  ],
  states: [
    {
      id: "empty",
      title: "New patient",
      note: "No entries yet: the card says so in words.",
      render: () => <DmCardDemo entries={[]} />,
    },
    {
      id: "graph",
      title: "Blood glucose by visit",
      note: "Eight visits since May, placed by date: the July reading was random (he had eaten) and stands apart from the fasting line.",
      render: () => <DmGraphDemo entries={DM_ENTRIES} />,
    },
    {
      id: "first",
      title: "After the first visit",
      note: "Registration and one visit: one point, no line yet; most checks recorded at baseline.",
      render: () => (
        <DmCardDemo entries={DM_ENTRIES.filter((e) => dmEntryDate(e) <= "2026-05-11")} />
      ),
    },
    {
      id: "checks",
      title: "Periodic checks",
      note: "Each check's latest record and the source's interval in words; nothing called due.",
      render: () => <DmChecksDemo entries={DM_ENTRIES} />,
    },
    {
      id: "card",
      title: "The card",
      note: "The whole card on screen, with the reference line off.",
      render: () => <DmCardDemo entries={DM_ENTRIES} />,
    },
    {
      id: "reference",
      title: "With the reference line",
      note: "The UCG 2023 fasting target drawn as one hairline, cited and marked not CSO-signed. No reading is marked against it.",
      render: () => <DmCardDemo entries={DM_ENTRIES} reference />,
    },
    {
      id: "patient",
      title: "Patient's card",
      note: "His own card, front and back.",
      render: () => <DmPatientCardDemo entries={DM_ENTRIES} />,
    },
    {
      id: "fill-visit",
      title: "Visit, with problems",
      note: "A reading without fasting or random, half a blood pressure, an HbA1c date with no result, no treatment written, a next visit before today's.",
      render: () => (
        <DmFormDemo
          form="visit"
          values={{
            visitDate: "2026-12-14",
            glucose: "9.2",
            sys: "130",
            hba1cDate: "2026-12-10",
            nextDate: "2026-12-01",
          }}
        />
      ),
    },
    {
      id: "fill-reg",
      title: "Registration",
      note: "A new registration: an earlier admission opens its follow-up question; a year diagnosed in the future.",
      render: () => (
        <DmFormDemo form="reg" values={{ regDate: "2026-12-14", acuteHx: "Yes", yearDx: "2031" }} />
      ),
    },
    {
      id: "print",
      title: "Print, clinic card",
      note: "A4 in black and white: registration, the graph, the periodic checks, every visit.",
      render: () => <DmPaperDemo which="card" blank={false} />,
    },
    {
      id: "print-blank",
      title: "Print, blank clinic card",
      note: "Tick boxes, write lines, the checks and twelve ruled visit rows, for downtime.",
      render: () => <DmPaperDemo which="card" blank />,
    },
    {
      id: "print-patient",
      title: "Print, patient's card",
      note: "Front and back at card size with cut and fold lines.",
      render: () => <DmPaperDemo which="patient" blank={false} />,
    },
  ],
  workbench: (say) => <DmWorkbench say={say} />,
  open: [
    "The real card or book: no current Ministry of Health Uganda diabetes or NCD patient card or book, HMIS NCD clinic register, or UgandaEMR diabetes form was found. The card follows the WHO HEARTS CVD patient treatment card (2018) with its diabetes block, UCG 2023 and HEARTS-D. A photo of what Mulago's NCD clinic uses (card or exercise book) would settle the fields and the layout.",
    "Card or book: the patient's copy here is a folded bank-card-size card. Many diabetes clinics use a patient-held book; should the back's rows continue on book pages, and should it name the condition on its face?",
    "Targets: the graph can draw the UCG 2023 fasting target (below 7 mmol/L, p. 473) as a reference line, off by default, for fasting readings only, marked not CSO-signed. The postprandial (below 10 mmol/L) and HbA1c targets (below 7%, 7.5% for the elderly) and HEARTS-D's 7.0% are not drawn. Should any be shown, and who decides which applies to a patient?",
    "Control and flags: no reading is coloured, banded or flagged, and nothing says controlled or not; a very high or very low reading is not marked either. Whether the card should mark one (with what icon and word) needs the CSO.",
    "Periodic checks: the panel shows when each was last recorded and how often in the sources' words (retinal exam at diagnosis and every two years; foot risk, proteinuria and kidney function yearly). It never says due or overdue. Should it, and on whose intervals?",
    "Insulin: free text as written, with no unit read, added or checked; the sample carries names and words only. Should insulin pick from the formulary, carry a structured dose, or link to a glucose self-monitoring diary? None until the CSO signs it.",
    "Units: glucose in mmol/L, HbA1c in %. Confirm, and whether HbA1c should also show mmol/mol.",
    "Medicines: written as free lines with N new and D discontinued; nothing is pre-filled and no dose is shown. The UCG 2023 treatment lines and insulin regimens are not used until the CSO signs them.",
    "Low sugar episodes and adherence are free text in the patient's words. Choose answer lists, if any.",
    "Not built: the diagnostic criteria (they carry thresholds), a CVD risk score, gestational-diabetes antenatal fields, a glucose self-monitoring diary, the unique number's format, and the CSO's sign-off on every list, the wording and the printed cards.",
  ],
};

const OPD: BuiltCard = {
  what: "The general book a Ugandan outpatient carries to every visit, in which any clinician writes a dated note. The cover once (OPD number, phone and village, next of kin, allergies and chronic conditions as recorded, private conditions hidden), then a visit entry each time in a SOAP-light shape: the date with new attendance or re-attendance and any referral in; the complaint; vital signs as taken; findings; tests ordered and results back; the diagnosis as written; a private entry (HIV, mental health) hidden until opened with a reason; the treatment as written, names only; the plan, referral out and review date; the clinician, cadre and facility. The book on screen is a visit timeline beside the page it opens; the entry being written is drawn as the next page.",
  holder:
    "The patient holds the book and brings it to any clinic. Any clinician who sees her writes the next page. One record fills the screen, the printed pages and her front page, so they never disagree.",
  paper:
    "Book pages: A4, the cover's facts at the head and every visit as a ruled page; private entries left out unless opened with a reason. Blank: a cover to fill by hand and a continuation page of two entries. Front page: the cover and the latest visit at card size (90 mm), to cut and paste inside the book. Layout is Tether's own; the real book is a plain exercise book.",
  status: "Not yet CSO-signed",
  forms: OPD_FORMS,
  sources: OPD_SOURCES,
  sections: OPD_SECTIONS,
  fields: OPD_FIELDS,
  srcWord: OPD_SRC_WORD,
  parts: [
    {
      name: "OpdWorkbench",
      file: "cards/opd-book-card.tsx",
      props: "{ say: (text: string) => void }",
      note: "The workbench page: New entry (cover, visit entry) with the next page drawn as it is written, Book, Patient's page and Print.",
    },
    {
      name: "OpdPatientBar",
      file: "cards/opd-book-card.tsx",
      props: "{ patient: OpdPatient, entries: Entry[] }",
      note: "The patient with the OPD number, allergies and chronic conditions as recorded (private conditions only as hidden), last seen and by whom, and the review date.",
    },
    {
      name: "BookPage",
      file: "cards/opd-book-card.tsx",
      props:
        "{ entries: Entry[], e: Entry, reveal?: Reveal, paper?: boolean, showPrivate?: boolean, draft?: boolean }",
      note: "A visit entry as the next page of the book: the date and page number, vital signs on one line in ink, ruled rows with the book's shorthand (C/O, O/E, Inv, Dx, Rx, TCA), the private entry hidden until opened, who wrote it. The same page prints.",
    },
    {
      name: "VisitTimeline",
      file: "cards/opd-book-card.tsx",
      props: "{ entries: Entry[], selected: string | null, onSelect: (id: string) => void }",
      note: "Every visit, newest first: date, page, the diagnosis as written and who wrote it; the open one marked in ocean blue.",
    },
    {
      name: "CoverPage, OpdBook",
      file: "cards/opd-book-card.tsx",
      props: "{ entries: Entry[], reveal?: Reveal } · { entries, reveal, selected, onSelect }",
      note: "The cover (the latest saved; earlier covers stay) and the book: cover, timeline beside the open page, the access log.",
    },
    {
      name: "PatientPage, PatientFront, PatientBack",
      file: "cards/opd-book-card.tsx",
      props: "{ patient, entries: Entry[] } · faces: { …, blank: boolean, paper?: boolean }",
      note: "Her own page, landscape: who, next of kin, allergies and chronic conditions as recorded; the latest visit's diagnosis and treatment as written and the review date. Nothing private.",
    },
    {
      name: "OpdPaper, PatientPaper",
      file: "cards/opd-book-card.tsx",
      props: "{ patient, entries: Entry[], blank: boolean, showPrivate?: boolean }",
      note: "The book's pages on A4, filled or a blank continuation page, and her front page to cut and paste.",
    },
    {
      name: "cover, visits, pageOf, nextReview, signedBy, opdChecks",
      file: "cards/opd-book-data.ts",
      props: "(entries: Entry[]) => … · (values: Values) => Problem[]",
      note: "Pure: the latest cover, the visits in date order, a visit's page, the latest review date, who signed; the record's checks (blood pressure whole and the right way round, the review after the visit). No range, threshold, diagnosis, medicine or dose.",
    },
  ],
  states: [
    {
      id: "empty",
      title: "New book",
      note: "Nothing written yet: the book says so in words.",
      render: () => <OpdBookDemo entries={[]} />,
    },
    {
      id: "first",
      title: "After the first visit",
      note: "The cover and one page: malaria in March, seen by a clinical officer.",
      render: () => (
        <OpdBookDemo entries={OPD_ENTRIES.filter((e) => opdEntryDate(e) <= "2026-03-09")} />
      ),
    },
    {
      id: "book",
      title: "The book",
      note: "Five visits by four clinicians since March; the cover written again in October. Open a private entry with a reason and see it logged.",
      render: () => <OpdBookDemo entries={OPD_ENTRIES} />,
    },
    {
      id: "page-private",
      title: "A page with a private entry",
      note: "29 June: the HIV result and referral are hidden on screen until opened with a reason.",
      render: () => <OpdPageDemo id="v3" />,
    },
    {
      id: "timeline",
      title: "Visit timeline",
      note: "Newest first, the open page marked in ocean blue.",
      render: () => <OpdTimelineDemo />,
    },
    {
      id: "patient",
      title: "Patient's page",
      note: "Her front page and the latest visit, landscape. Nothing private.",
      render: () => <OpdPatientPageDemo />,
    },
    {
      id: "fill-visit",
      title: "Visit entry, with problems",
      note: "No complaint or diagnosis, half a blood pressure, a review date before the visit; the next page drawn beside.",
      render: () => (
        <OpdFormDemo
          form="visit"
          values={{ visitDate: "2026-12-14", sys: "138", reviewDate: "2026-12-01" }}
        />
      ),
    },
    {
      id: "fill-cover",
      title: "Cover",
      note: "A new cover: allergies must be written, even as “None known”.",
      render: () => <OpdFormDemo form="cover" values={{ coverDate: "2026-12-14" }} />,
    },
    {
      id: "print",
      title: "Print, book pages",
      note: "A4 in black and white: the cover's facts and every visit page, private entries left out.",
      render: () => <OpdPaperDemo which="book" blank={false} />,
    },
    {
      id: "print-blank",
      title: "Print, blank continuation page",
      note: "A cover to fill by hand and two ruled entries, for downtime or a new book.",
      render: () => <OpdPaperDemo which="book" blank />,
    },
    {
      id: "print-patient",
      title: "Print, front page",
      note: "Her front page and the latest visit at card size, to cut and paste inside the book.",
      render: () => <OpdPaperDemo which="patient" blank={false} />,
    },
  ],
  workbench: (say) => <OpdWorkbench say={say} />,
  open: [
    "The real form: the HMIS 031 outpatient register and HMIS 105 report could not be opened column by column here, and no Ministry of Health guidance on the patient-held book was found. Fields follow the register's purpose and the order of a note; a photo of the current register and of books seen at Mulago's OPD would settle them.",
    "Private entries: HIV and mental health go in a private entry hidden on screen until opened with a reason, and every opening is logged. Who may open it, the reasons (awaiting the CSO), and whether the patient's own paper book should carry it at all, are owner decisions. Printing leaves private entries out unless opened with a reason.",
    "Patient's page: built as a front page and latest-visit face at card size, to paste inside the book's cover. Confirm the format, and that private conditions never go on it.",
    "Shorthand: pages show the book's usual C/O, O/E, Inv, Dx, Rx and TCA beside plain words. Keep, or plain words only?",
    "Vital signs: written as taken, with no colour, range or flag. Whether any reading should be marked needs the CSO.",
    "Treatment: free text as written, names only in the sample; nothing is suggested, coded or dose-checked. Linking to the formulary waits for the CSO.",
    "Cadre and attendance lists: confirm the cadre answers and that new attendance and re-attendance are the register's current words.",
    "Not built: the HMIS diagnosis coding, referral notes (HMIS 032), the OPD number format, and the CSO's sign-off on every list, the wording and the printed pages.",
  ],
};

const EPI: BuiltCard = {
  what: "The record of a patient's epilepsy over many visits at a neurology or MNS clinic, and the card the patient keeps. The clinic card: registration (clinic number, phone and the carer who helps during seizures; the type of epilepsy as recorded from the Uganda Clinical Guidelines' table, convulsive or not, age at the first seizure, seizures in the past year as told, the warning before a seizure in her words, the EEG; causes as recorded, family history, triggers; other conditions mhGAP asks about, hidden until opened with a reason; childbearing age, pregnancy and breastfeeding as recorded; the medicines she came with, and any traditional or faith healer or herbs), then each visit (seizures since the last visit with where the number came from, the date of the last seizure, the seizure diary as written, injuries; side effects in mhGAP's and UCG's words; new symptoms of depression or anxiety, hidden; pregnancy and whether she is considering one; the medicines as written and adherence in her words; other new medicines or herbs; psychoeducation topics; referral and the next visit). Seizures by visit are drawn as ink bars. The patient's card carries who, the carer, the medicines written last and the next date on the front, and the seizure first aid quoted word for word from UCG 2023 and mhGAP 2.0 on the back.",
  holder:
    "The clinic card is the neurology (MNS) clinic's, filled by the nurse or clinician at every visit. The patient keeps her own card; her carer keeps the seizure diary. One record fills both cards, so they never disagree.",
  paper:
    "Clinic card: A4, the graph, the registration and the visits as ruled rows; other conditions and mood print as hidden unless opened first. Blank: twelve visit rows to fill by hand. Patient's card: A4, one folded card per sheet, 90 mm wide, landscape; the back grows to fit the quoted first aid. Layout is Tether's own; no Ugandan epilepsy or MNS clinic card was found.",
  status: "Not yet CSO-signed",
  forms: EPI_FORMS,
  sources: EPI_SOURCES,
  sections: EPI_SECTIONS,
  fields: EPI_FIELDS,
  srcWord: EPI_SRC_WORD,
  parts: [
    {
      name: "EpiWorkbench",
      file: "cards/epilepsy-card.tsx",
      props: "{ say: (text: string) => void }",
      note: "The workbench page: New entry (registration, visit), Card, Patient's card and Print, with the reveal dialog and access log.",
    },
    {
      name: "EpiPatientBar",
      file: "cards/epilepsy-card.tsx",
      props: "{ patient: EpiPatient, entries: Entry[] }",
      note: "The patient with the type of epilepsy and age at onset as recorded, seizures since the last visit with where the number came from, the last seizure recorded, the medicines written and the next appointment. Nothing is judged.",
    },
    {
      name: "SeizureGraph, SeizureKey",
      file: "cards/epilepsy-card.tsx",
      props: "{ points: SeizurePoint[], height?: number }",
      note: "Seizures since the visit before, one ink bar per visit placed by date, the count above, the latest outlined; a count not known is a dashed stub marked n/k, never zero. No colour, target or rate. Its aria-label reads every count with the days between visits.",
    },
    {
      name: "VisitTable",
      file: "cards/epilepsy-card.tsx",
      props: "{ entries: Entry[], blank?: boolean, rows?: number, hide?: boolean }",
      note: "Every visit as a row: date, seizures with days since the visit before, source and last seizure, the diary as written, side effects and mood (hidden unless opened), medicines, adherence, next visit. A list of lines on a narrow screen. Ruled blank rows on paper.",
    },
    {
      name: "EpiCard",
      file: "cards/epilepsy-card.tsx",
      props: "{ entries: Entry[], reveal: Reveal }",
      note: "The card on screen: the graph, the registration with other conditions hidden until shown with a reason, the access log, the visits.",
    },
    {
      name: "PatientCard, PatientFront, PatientBack",
      file: "cards/epilepsy-card.tsx",
      props:
        "{ patient, entries: Entry[] } · front: { …, blank: boolean, paper?: boolean } · back: { paper?: boolean }",
      note: "The patient's card, landscape: who, the carer, the medicines written last and the next appointment, without naming the condition; the back quotes the seizure first aid (UCG 2023, pp. 489–490) and when to get help (mhGAP 2.0, p. 64), each line cited.",
    },
    {
      name: "EpiPaper, PatientPaper",
      file: "cards/epilepsy-card.tsx",
      props:
        "{ patient, entries: Entry[], blank: boolean, hide: boolean } · { patient, entries, blank }",
      note: "The clinic card on A4 and the patient's card to cut and fold, filled or blank.",
    },
    {
      name: "seizureSeries, lastSeizure, latestMeds, nextAppointment, epiChecks, FIRST_AID, GET_HELP",
      file: "cards/epilepsy-data.ts",
      props: "(entries: Entry[]) => … · (values: Values) => Problem[] · Quote[]",
      note: "Pure: each visit's count (null when not known) with the days since the visit before, the last seizure as written, the medicines and the next date; the record's checks (the last seizure not after the visit, where a count came from, none reported alone, next visit after this one); the quoted first aid with its citations. No range, threshold, rate, dose or stopping rule.",
    },
  ],
  states: [
    {
      id: "empty",
      title: "New patient",
      note: "No entries yet: the card says so in words.",
      render: () => <EpiCardDemo entries={[]} />,
    },
    {
      id: "graph",
      title: "Seizures by visit",
      note: "Seven visits since June, placed by date: monthly, then six weeks. The September rise followed four days without tablets.",
      render: () => <EpiGraphDemo entries={EPI_ENTRIES} />,
    },
    {
      id: "first",
      title: "After the first visit",
      note: "Registration and one visit: one bar.",
      render: () => (
        <EpiCardDemo entries={EPI_ENTRIES.filter((e) => epiEntryDate(e) <= "2026-06-08")} />
      ),
    },
    {
      id: "card",
      title: "The card",
      note: "The whole card on screen; other conditions and mood hidden until shown with a reason, and the access log.",
      render: () => <EpiCardDemo entries={EPI_ENTRIES} />,
    },
    {
      id: "patient",
      title: "Patient's card",
      note: "Her own card: the front names no condition; the back quotes the first aid, cited line by line.",
      render: () => <EpiPatientCardDemo entries={EPI_ENTRIES} />,
    },
    {
      id: "fill-visit",
      title: "Visit, with problems",
      note: "A count with no source, a last seizure after the visit, none reported with a side effect, no medicines written, a next visit before today's.",
      render: () => (
        <EpiFormDemo
          form="visit"
          values={{
            visitDate: "2026-12-14",
            seizureCount: "2",
            lastSeizure: "2026-12-20",
            sideEffects: ["None reported", "Dizziness"],
            nextDate: "2026-12-01",
          }}
        />
      ),
    },
    {
      id: "fill-reg",
      title: "Registration",
      note: "A woman of childbearing age opens pregnancy and breastfeeding; other cause opens its specify line.",
      render: () => (
        <EpiFormDemo
          form="reg"
          values={{ regDate: "2026-12-14", childbearing: "Yes", causes: ["Others"] }}
        />
      ),
    },
    {
      id: "print",
      title: "Print, clinic card",
      note: "A4 in black and white: registration, the graph, every visit; hidden fields print as hidden.",
      render: () => <EpiPaperDemo which="card" blank={false} />,
    },
    {
      id: "print-blank",
      title: "Print, blank clinic card",
      note: "Tick boxes, write lines and twelve ruled visit rows, for downtime.",
      render: () => <EpiPaperDemo which="card" blank />,
    },
    {
      id: "print-patient",
      title: "Print, patient's card",
      note: "Front and back with cut and fold lines.",
      render: () => <EpiPaperDemo which="patient" blank={false} />,
    },
  ],
  workbench: (say) => <EpiWorkbench say={say} />,
  open: [
    "The real card: no Ministry of Health Uganda epilepsy or MNS clinic card, HMIS mental health register fields or UgandaEMR epilepsy form was found. The card follows WHO mhGAP 2.0's epilepsy module (2016) and UCG 2023, 9.1.1. A photo of what Mulago's neurology clinic uses would settle the fields and the layout.",
    "Sensitivity: other conditions (depression, anxiety, substance use, developmental disorders, HIV) and mood are hidden on screen until opened with a reason, and logged. Should more be hidden (the whole card outside the clinic, the seizure type, the diary), and who signs the list of reasons?",
    "Naming on the patient's card: its front says “Clinic card” and names no condition (the NCD module already bans epilepsy, seizure and fits from SMS), but the back's first aid says seizure and convulsion. Keep the back, make it a separate card, or leave the condition off entirely?",
    "First aid wording: quoted word for word from UCG 2023 (pp. 489–490) and mhGAP 2.0 (p. 64), including mhGAP's five-minute line; only the capitals are changed. The CSO signs the selection before any card is printed for a patient. A Luganda version needs a certified translation.",
    "Control: no count is coloured or flagged, nothing says controlled, and no rate is worked out (visits are unevenly spaced). UCG's “less than 50% reduction” and “seizure free for 2 years” rules are not used. Whether the card should show any of these needs the CSO.",
    "Seizure types: the UCG 2023 table's names, as recorded. Should the card use the ILAE 2017 classification instead, or as well?",
    "Medicines: free lines, names only; nothing is pre-filled, no dose is shown and no interaction is checked. UCG's and mhGAP's antiepileptic doses, the folate dose and the special-population cautions are not used until the CSO signs them.",
    "Adherence, the seizure diary and mood are free text in her words; side effects pick from mhGAP's and UCG's words. Choose answer lists, if any, and whether the diary should be its own day-by-day page.",
    "Not built: status epilepticus (a separate protocol chart), children's fields (development, school), the HIV drug-interaction prompt, the clinic number's format, and the CSO's sign-off on every list, the wording and the printed cards.",
  ],
};

const WF: BuiltCard = {
  what: "The record of a patient's warfarin over many INR visits at Mulago's cardiac clinic, and the dose diary the patient keeps. The clinic card: registration (clinic number, phone and next of kin; the indication as recorded; the target INR range exactly as the prescriber wrote it, with who wrote it; the start date, the planned duration as written, the tablet strengths dispensed; interacting medicines from the Uganda Clinical Guidelines' list and conditions as recorded), then each INR visit (the result and where it was done; the dose taken since the last visit, missed doses, bleeding or bruising and new medicines, in her words; the dose until the next INR exactly as the clinician wrote it; a changed tablet strength; the next INR date and the clinician). The INR by visit is an ink graph; the prescriber's written target can be drawn as a plain grey band, never coloured, and no result is marked in or out of range. The diary carries the dose as written, the tablets, the next INR and a box to tick for each day until then. Tether never computes, suggests, checks or adjusts a dose.",
  holder:
    "The clinic card is the cardiac clinic's, filled by the nurse or clinician at every INR check. The patient keeps a new dose diary from each visit. One record fills both, so they never disagree.",
  paper:
    "Clinic card: A4, a high-alert line at the head, the graph with the written target as a labelled grey band, the visits as ruled rows; blank, fourteen visit rows to fill by hand. Dose diary: A4, one folded card per sheet, 90 mm wide, landscape, the back growing to five weeks of boxes. Layout is Tether's own, after the NHS record book's structure; no Ugandan anticoagulation card was found.",
  status: "Not yet CSO-signed",
  forms: WF_FORMS,
  sources: WF_SOURCES,
  sections: WF_SECTIONS,
  fields: WF_FIELDS,
  srcWord: WF_SRC_WORD,
  parts: [
    {
      name: "WfWorkbench",
      file: "cards/warfarin-card.tsx",
      props: "{ say: (text: string) => void }",
      note: "The workbench page: the not-CSO-signed banner, then New entry (registration, INR visit), Card, Dose diary and Print.",
    },
    {
      name: "WfSafetyBanner",
      file: "cards/warfarin-card.tsx",
      props: "none",
      note: "The high-alert label on every view: not CSO-signed; no dose computed, suggested, checked or adjusted; no INR marked in or out of range. Never dismissed.",
    },
    {
      name: "WfPatientBar",
      file: "cards/warfarin-card.tsx",
      props: "{ patient: WfPatient, entries: Entry[] }",
      note: "The patient with the clinic number, the latest INR, the target as written with who wrote it, when the dose was last written and by whom (the words stay on the card), and the next INR. Nothing is judged.",
    },
    {
      name: "InrGraph",
      file: "cards/warfarin-card.tsx",
      props: "{ points: InrPoint[], band?: { lo, hi, words, by } | null, height?: number }",
      note: "The INR by visit, placed by date, filled dots joined, figures above, the latest ringed. Ink only. With band, the prescriber's written target as a plain grey band labelled with whose it is; no result is marked against it. Its aria-label reads every result and the target.",
    },
    {
      name: "VisitTable",
      file: "cards/warfarin-card.tsx",
      props: "{ entries: Entry[], blank?: boolean, rows?: number }",
      note: "Every INR visit as a row: date, INR and where, what she told since the last visit, the dose as written with a changed strength, next INR, clinician. A list of lines on a narrow screen. Ruled blank rows on paper.",
    },
    {
      name: "WfCard",
      file: "cards/warfarin-card.tsx",
      props: "{ entries: Entry[], band: boolean, onBand: (on: boolean) => void }",
      note: "The card on screen: the graph with its band toggle (only when a target was written), the dose written last with who and until when, the registration, the visits.",
    },
    {
      name: "DoseDiary, DiaryFront, DiaryBack",
      file: "cards/warfarin-card.tsx",
      props: "{ patient, entries: Entry[] } · faces: { …, blank: boolean, paper?: boolean }",
      note: "The patient's dose diary, landscape: who, the tablets, the dose as written, the next INR, the target as written; on the back a tick box for each calendar day until the next INR, Monday first, up to five weeks. No dose is attached to a day.",
    },
    {
      name: "WfPaper, DiaryPaper",
      file: "cards/warfarin-card.tsx",
      props: "{ patient, entries: Entry[], blank: boolean }",
      note: "The clinic card on A4 and the diary to cut and fold, filled or blank.",
    },
    {
      name: "inrSeries, writtenTarget, latestDose, nextInr, strengthsNow, diaryDays, wfChecks",
      file: "cards/warfarin-data.ts",
      props:
        "(entries: Entry[]) => … · (from: string, until: string) => { days, more } · (values: Values) => Problem[]",
      note: "Pure: each INR result, the target as written (both figures or nothing), the latest dose as a string with who and until when, the next INR, the tablets in hand, the diary's calendar days; the record's checks (both target figures, the lower first, who wrote it; a result where a place is given; what a reported bleed was; the next INR after the visit; the start not after the card). No range judgement, threshold or dose arithmetic.",
    },
  ],
  states: [
    {
      id: "safety",
      title: "Not CSO-signed",
      note: "The high-alert banner shown on every view.",
      render: () => <WfSafetyDemo />,
    },
    {
      id: "empty",
      title: "New patient",
      note: "No entries yet: the card says so in words.",
      render: () => <WfCardDemo entries={[]} />,
    },
    {
      id: "graph",
      title: "INR by visit",
      note: "Eight results since June, placed by date, in ink: weekly at first, then further apart.",
      render: () => <WfGraphDemo entries={WF_ENTRIES} />,
    },
    {
      id: "band",
      title: "With the written target",
      note: "The prescriber's target 2.0–3.0 as a plain grey band, labelled with his name. No result is marked against it.",
      render: () => <WfGraphDemo entries={WF_ENTRIES} band />,
    },
    {
      id: "first",
      title: "After the first visit",
      note: "Registration and one INR: one point, no line yet.",
      render: () => (
        <WfCardDemo entries={WF_ENTRIES.filter((e) => wfEntryDate(e) <= "2026-06-09")} />
      ),
    },
    {
      id: "card",
      title: "The card",
      note: "The whole card on screen, band off.",
      render: () => <WfCardDemo entries={WF_ENTRIES} />,
    },
    {
      id: "diary",
      title: "Dose diary",
      note: "Her diary from today's visit: the dose as written, and a box for each day to 10 Jan.",
      render: () => <WfDiaryDemo entries={WF_ENTRIES} />,
    },
    {
      id: "fill-visit",
      title: "INR visit, with problems",
      note: "A place with no result, bleeding reported without words, no dose written, no clinician, a next INR before today.",
      render: () => (
        <WfFormDemo
          form="visit"
          values={{
            visitDate: "2026-12-14",
            inrWhere: "Point-of-care device",
            bleeding: "Bleeding reported",
            nextInr: "2026-12-01",
          }}
        />
      ),
    },
    {
      id: "fill-reg",
      title: "Registration",
      note: "A target with its figures swapped and no prescriber named; an interacting medicine marked other.",
      render: () => (
        <WfFormDemo
          form="reg"
          values={{
            regDate: "2026-12-14",
            targetLo: "3.0",
            targetHi: "2.0",
            interacting: ["Others"],
          }}
        />
      ),
    },
    {
      id: "print",
      title: "Print, clinic card",
      note: "A4 in black and white: the high-alert line, registration, the graph with the labelled band, every visit.",
      render: () => <WfPaperDemo which="card" blank={false} />,
    },
    {
      id: "print-blank",
      title: "Print, blank clinic card",
      note: "Tick boxes, write lines and fourteen ruled visit rows, for downtime.",
      render: () => <WfPaperDemo which="card" blank />,
    },
    {
      id: "print-diary",
      title: "Print, dose diary",
      note: "Front and back with cut and fold lines.",
      render: () => <WfPaperDemo which="diary" blank={false} />,
    },
  ],
  workbench: (say) => <WfWorkbench say={say} />,
  open: [
    "Dosing (CSO): Tether computes, suggests, checks and adjusts no warfarin dose, and the sample shows none. Should a dose ever be structured (milligrams per day of the week) rather than the clinician's words, and if so who signs the format? Until then it stays free text.",
    "Dosing algorithm (CSO): no initiation, maintenance or adjustment rule is used. UCG 2023's starting dose, maintenance range and INR figures (pp. 299–300) are not shown. Should any guideline dosing appear, even as a quoted reference? Recommended: never as a calculator.",
    "Target range (CSO): the band is only the prescriber's written figures, off by default on screen and drawn on the printed card. Should the band be shown at all, by default, and on paper? Should the card offer standard targets by indication? Recommended: no; the prescriber writes it.",
    "In or out of range (CSO): no INR is coloured, flagged or called high or low, and no time in therapeutic range is worked out. Whether the card should mark any result (with which icon and word, at whose threshold) needs the CSO.",
    "Missed doses and bleeding (CSO): recorded in her words with a plain choice for bleeding; nothing advises what to do. Should the diary carry the clinic's written advice on a missed dose or a bleed, and in whose words? A Luganda version needs a certified translation.",
    "Interactions (CSO): the list is UCG 2023's medicines that interfere with coagulation (p. 575), recorded only; no interaction is checked. Should there be a fuller list (antibiotics, antiretrovirals, TB medicines, herbs), and should a new medicine at a visit prompt anything?",
    "Tablet strengths: free text as dispensed, with a change at a visit (stock-outs). Should strengths pick from the formulary, and should the diary show a tablet picture? No arithmetic is done on them.",
    "The real card: no Ugandan anticoagulation clinic card, Ministry of Health warfarin record or UgandaEMR form was found, and the NHS record book was used for structure only, not opened. A photo of what Mulago's cardiac clinic or the Uganda Heart Institute uses would settle the fields and layout.",
    "Diary: a new folded card at each visit, a box per calendar day up to five weeks, no dose per day. Confirm the format, or a book with continuing pages like the yellow book.",
    "Not built: heparin bridging, direct oral anticoagulants (UCG 2023 names rivaroxaban and apixaban), procedures and dental work, pregnancy fields, the clinic number's format, and the CSO's sign-off on every list, the wording and the printed cards.",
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
  {
    id: "art-appointment",
    short: "ART appointment card",
    title: "ART appointment card",
    wave: 0,
    built: APPT,
  },
  {
    id: "tb",
    short: "TB treatment card",
    title: "TB treatment card and patient identity card",
    wave: 0,
    built: TB,
  },
  {
    id: "hypertension",
    short: "Hypertension / CVD card",
    title: "Hypertension / CVD patient card",
    wave: 0,
    built: HTN,
  },
  {
    id: "diabetes",
    short: "Diabetes card or book",
    title: "Diabetes patient card or book",
    wave: 0,
    built: DM,
  },
  {
    id: "opd-book",
    short: "OPD book",
    title: "Patient exercise book / OPD book",
    wave: 0,
    built: OPD,
  },
  {
    id: "epilepsy",
    short: "Epilepsy clinic card",
    title: "Epilepsy clinic card",
    wave: 0,
    built: EPI,
  },
  {
    id: "warfarin",
    short: "Warfarin card",
    title: "Anticoagulation (warfarin) card",
    wave: 0,
    built: WF,
  },
];

export type CardId = (typeof CARDS)[number]["id"];
