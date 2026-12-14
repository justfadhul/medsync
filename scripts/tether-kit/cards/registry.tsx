/**
 * The medical cards being digitised, wave by wave, and everything the workbench and the library need to show a
 * built one. Adding a card is one entry here: its views and data model live beside it (`<card>-card.tsx`,
 * `<card>-data.ts`). Wave 0 is internal medicine, in the owner's inventory order.
 */
import type { FieldDef, SectionDef, Source } from "./card-model";
import type { ReactNode } from "react";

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
  /** Always says it is a sample until the CSO signs it. */
  status: string;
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
    "A4. The 2010 card runs over two A4 pages with the client's slip below a cut line on the second.",
  status: "Sample, not CSO-signed",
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
      name: "HtsSlip",
      file: "cards/hts-client-card.tsx",
      props: "{ client, facility, entry: Entry, shown: boolean, onShow, onHide }",
      note: "One visit's client's slip: only the fields of the 2010 slip; the result hidden until shown.",
    },
    {
      name: "HtsSlips",
      file: "cards/hts-client-card.tsx",
      props: "{ client, facility, entries: Entry[], reveal: Reveal, where: string }",
      note: "Every slip, newest first, or the empty card in words.",
    },
    {
      name: "HtsPaper",
      file: "cards/hts-client-card.tsx",
      props: "{ client, facility, entry: Entry | null, hide: boolean }",
      note: "The card on paper, blank (entry null) or filled; `hide` masks the sensitive answers on screen.",
    },
    {
      name: "useReveal",
      file: "cards/hts-client-card.tsx",
      props: "(by: string) => { isShown, ask, hide, log, dialog }",
      note: "Hidden until shown with a reason; every show and re-hide logged.",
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
    "Which revision to follow: the fields are the 2019 tools as UgandaEMR records them (HMIS ACP 018); the 2019 paper card itself was not found. A scan of the card in use at Mulago would settle the layout and the slip.",
    "The client's slip is the 2010 one (Positive, Negative). The current final result also has INC (HTC); the slip has no box for it. Does the 2019 card still have a slip, and what does it carry?",
    "Accompanied by: ACP 018 shows it for a client aged 12 or under; the 2010 card says below 14. Which age?",
    "Which fields count as showing or implying the result (now 20, including entry reasons, prevention linkage and the recency test), and who may open them.",
    "The reasons offered when opening a result, and whether opening one needs a second person or a PIN.",
    "The CSO's sign-off on the wording and on keeping the result in ink, with no health colour.",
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
  { id: "art-care", short: "ART care card", title: "HIV ART care card", wave: 0 },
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
