import type { DeskPayload } from "@/components/emr/desk/model";
import type { Signoff } from "@/lib/clerking/flags";
import type { NoteContent } from "@/lib/emr/note-rules";

import raw from "@/data/clerking/clerking-history-catalogue.v1.json";
import { parseCatalogue } from "@/lib/clerking/catalogue";
import { getTemplate } from "@/lib/emr/notes";
import { deskTemplateOf } from "@/lib/emr/read/terms";
import { scoreNews2 } from "@/lib/triage/scoring/news2";
import { standardVisitMidway } from "../emr/ui/desk-fixtures";
import { header, patientThree3, THREE3_VITALS } from "./three3";

/** The clerking engines' fixtures. The prototype's patient, Patient Three-3, lives in ./three3. */

export const cat = parseCatalogue(raw);
export const SIGNED: Signoff = { flagRules: "all", referenceEntries: "all", withheld: [] };

export {
  allergies,
  chestPainVariant,
  header,
  medicines,
  patient,
  patientThree3,
  THREE3_VITALS,
} from "./three3";

export const news2 = () => scoreNews2(THREE3_VITALS);

/** A v2 desk payload for Patient Three-3: the standard visit's record and Examination, Impression
 *  and Plan, the v2 template, and the prototype's history, vitals, medicine and allergy. */
export function v2Payload(history = patientThree3()): DeskPayload {
  const base = standardVisitMidway();
  const s = base.draft!.content.sections;
  return {
    ...base,
    patient: { ...base.patient, name: "Patient Three-3" },
    // One consistent synthetic patient: the v1 base fixture is a 34-year-old with no allergies.
    safetyBar: {
      ...base.safetyBar,
      name: "Patient Three-3",
      mrn: "MS-2026-00004",
      ageSex: "76 y · Male",
      allergy: {
        state: "listed",
        text: "Cold",
        tone: "caution",
        items: [
          {
            id: "allergy-cold",
            restricted: false,
            text: "Cold",
            byNameOnly: true,
            hospitalIds: [],
          },
        ],
      },
    },
    template: deskTemplateOf(getTemplate("tpl.clerking.adult_v2"), { sex: "male", ncd: false }),
    fullForm: "tpl.clerking.adult_v2",
    draft: {
      ...base.draft!,
      content: {
        header: { ...header },
        sections: { s11: s.s11!, s13: s.s13!, s14: s.s14! },
        schema: 2,
        catalogueVersion: cat.version,
        history: history as unknown as NoteContent["history"],
      },
    },
    clerking: {
      exam: {
        catalogueUrl: "/api/clerking/exam-catalogue?v=test",
        catalogueVersion: "1.0.1-draft",
        signoff: { flagRules: "all", referenceEntries: "all", classifiers: "all", withheld: [] },
        latest: {
          sbp: 110,
          dbp: 70,
          pulse: 54,
          rr: 12,
          spo2: 95,
          temp: 32.5,
          glucose: null,
          weight: null,
          height: null,
          waist: null,
        },
        set: null,
        pregnant: null,
      },
      catalogueUrl: "/api/clerking/catalogue?v=test",
      catalogueVersion: cat.version,
      sex: "male",
      ageYears: 76,
      vitals: THREE3_VITALS,
      vitalsAt: "2026-09-27T20:00:00.000Z",
      vitalsFromTriage: true,
      medicines: [
        {
          statementId: "m1",
          name: "Amlodipine",
          doseText: "5 mg",
          frequencyCode: "od",
          adherence: "sometimes_misses",
          informant: "medicine_card",
          restricted: false,
          addedHere: false,
        },
      ],
      allergies: {
        status: "listed",
        touchedThisVisit: false,
        items: [
          {
            id: "a1",
            name: "Cold",
            coded: false,
            reactions: [],
            severity: null,
            source: null,
            restricted: false,
            addedHere: true,
          },
        ],
      },
      chartable: ["sym.polyuria", "sym.weight_loss", "sym.chest_pain", "sym.cough", "sym.fever"],
      outbreakMode: false,
      canSeeRestricted: true,
      signoff: SIGNED,
    },
  };
}
