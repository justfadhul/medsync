# Radiology critical and urgent findings: draft for CSO signature

**Status: the three alert categories (section 1) are CSO-signed, 2026-12-17. The findings list (section 2) and time frames (section 3) are pending_cso and will be signed by the CSO together with the head of radiology. Until it is, Tether flags no imaging finding as critical, cancer or significant addendum; the reporter's own words are shown as text (as ADR 0136 does for the lab).**

Drafted 2026-12-17 from one source, transcribed rather than paraphrased:
Academy of Medical Royal Colleges / Royal College of Radiologists, _Alerts and notification of imaging reports: recommendations_ (October 2022), https://www.rcr.ac.uk/media/44sfqlbi/rcr-publications_alerts-and-notification-of-imaging-reports-recommendations_october-2022.pdf (Table 1, pp. 16–18; sections 1–3).

The source says its list "is not intended to be definitive and may be subject to adaptation by local governance", and that alerts apply to **new** findings, "depending on severity". It is a UK document. The CSO decides what Tether adopts, for Mulago and as the default for other hospitals.

## How the reporter uses it (design, not clinical content)

- When verifying or issuing a report, the reporter may tick one or more alert categories. **Tether never infers a category from the report text.**
- A ticked alert puts the category word at the top of the report and in the doctor desk's critical lane until acknowledged (ADR 0136 lane, square Tag with the word; red only for CRITICAL, with icon and word).
- Each CRITICAL entry carries a "verbal contact required" setting (signed per entry). When it is on, the report cannot be released until a communication record exists: who told whom, how, when, and the read-back (`critical_result_communications`).
- Hospitals may add local entries; additions also need CSO signature.

## 1. Alert categories (signed by the CSO 2026-12-17)

| Id                     | Code     | Source definition (paraphrased minimally)                                                                                                                                                           | Decision                                 |
| ---------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| REF-RAD-ALERT-CRITICAL | CRITICAL | New critical findings, expected or unexpected, that may result in immediate or acute harm and need immediate or urgent attention                                                                    | **Adopted as written** (CSO, 2026-12-17) |
| REF-RAD-ALERT-CANCER   | CANCER   | Expected or unexpected new cancer diagnosis or newly detected recurrence suspected from imaging. **Excludes** progression of a known cancer                                                         | **Adopted as written** (CSO, 2026-12-17) |
| REF-RAD-ALERT-ADDITION | ADDITION | Significant addendum: a later interpretation of the same exam (after a preliminary or verified report) that may alter management, including one that _reduces_ the significance of the first report | **Adopted as written** (CSO, 2026-12-17) |

## 2. CRITICAL findings list (AoMRC/RCR 2022 Table 1, verbatim)

"Verbal" = whether a direct call is required before release. The source names tension pneumothorax and ruptured aortic aneurysm as examples needing direct verbal communication, and says outpatients may need it too; every other value is for the CSO to set.

| Id                   | Region                 | Finding (source wording)                                                                                          | Include | Verbal             |
| -------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------- | ------- | ------------------ |
| REF-RAD-CRIT-CNS-01  | Central nervous system | Cerebral or spinal haemorrhage                                                                                    | ☐       | ☐                  |
| REF-RAD-CRIT-CNS-02  | Central nervous system | Intracranial mass with significant mass effect                                                                    | ☐       | ☐                  |
| REF-RAD-CRIT-CNS-03  | Central nervous system | Herniation syndrome                                                                                               | ☐       | ☐                  |
| REF-RAD-CRIT-CNS-04  | Central nervous system | Acute stroke                                                                                                      | ☐       | ☐                  |
| REF-RAD-CRIT-CNS-05  | Central nervous system | Intracranial infection / empyema                                                                                  | ☐       | ☐                  |
| REF-RAD-CRIT-CNS-06  | Central nervous system | Unstable spine fracture                                                                                           | ☐       | ☐                  |
| REF-RAD-CRIT-CNS-07  | Central nervous system | Tension pneumocephalus                                                                                            | ☐       | ☐                  |
| REF-RAD-CRIT-CNS-08  | Central nervous system | Spinal cord compression                                                                                           | ☐       | ☐                  |
| REF-RAD-CRIT-NECK-01 | Neck                   | Airway compression or impending obstruction                                                                       | ☐       | ☐                  |
| REF-RAD-CRIT-NECK-02 | Neck                   | Carotid artery dissection                                                                                         | ☐       | ☐                  |
| REF-RAD-CRIT-THX-01  | Thorax                 | Tension pneumothorax                                                                                              | ☐       | ☐ (source example) |
| REF-RAD-CRIT-THX-02  | Thorax                 | Central pulmonary embolism                                                                                        | ☐       | ☐                  |
| REF-RAD-CRIT-THX-03  | Thorax                 | Mediastinal emphysema                                                                                             | ☐       | ☐                  |
| REF-RAD-CRIT-THX-04  | Thorax                 | Large pericardial effusion with suspected tamponade                                                               | ☐       | ☐                  |
| REF-RAD-CRIT-ABD-01  | Abdomen                | Bowel perforation                                                                                                 | ☐       | ☐                  |
| REF-RAD-CRIT-ABD-02  | Abdomen                | Ischaemic bowel                                                                                                   | ☐       | ☐                  |
| REF-RAD-CRIT-ABD-03  | Abdomen                | High grade or closed loop bowel obstruction                                                                       | ☐       | ☐                  |
| REF-RAD-CRIT-ABD-04  | Abdomen                | Portal venous air                                                                                                 | ☐       | ☐                  |
| REF-RAD-CRIT-ABD-05  | Abdomen                | Acute volvulus                                                                                                    | ☐       | ☐                  |
| REF-RAD-CRIT-ABD-06  | Abdomen                | High grade traumatic visceral injury                                                                              | ☐       | ☐                  |
| REF-RAD-CRIT-ABD-07  | Abdomen                | Active intra-abdominal or retroperitoneal haemorrhage                                                             | ☐       | ☐                  |
| REF-RAD-CRIT-UG-01   | Uro-genital            | Ectopic pregnancy                                                                                                 | ☐       | ☐                  |
| REF-RAD-CRIT-UG-02   | Uro-genital            | Placental abruption or placenta praevia                                                                           | ☐       | ☐                  |
| REF-RAD-CRIT-UG-03   | Uro-genital            | Uterine rupture                                                                                                   | ☐       | ☐                  |
| REF-RAD-CRIT-UG-04   | Uro-genital            | Foetal demise                                                                                                     | ☐       | ☐                  |
| REF-RAD-CRIT-UG-05   | Uro-genital            | Testicular or ovarian torsion                                                                                     | ☐       | ☐                  |
| REF-RAD-CRIT-MSK-01  | Musculoskeletal        | Necrotising fasciitis                                                                                             | ☐       | ☐                  |
| REF-RAD-CRIT-MSK-02  | Musculoskeletal        | Suspected physical abuse                                                                                          | ☐       | ☐                  |
| REF-RAD-CRIT-VASC-01 | Vascular               | Acute aortic dissection, injury or ruptured                                                                       | ☐       | ☐                  |
| REF-RAD-CRIT-VASC-02 | Vascular               | Acute aortic aneurysm rupture                                                                                     | ☐       | ☐ (source example) |
| REF-RAD-CRIT-VASC-03 | Vascular               | Suspected impending aortic aneurysm rupture                                                                       | ☐       | ☐                  |
| REF-RAD-CRIT-VASC-04 | Vascular               | Deep vein thrombosis                                                                                              | ☐       | ☐                  |
| REF-RAD-CRIT-GEN-01  | General                | Significant misplacement of line, tube or other implanted devices of immediate clinical concern                   | ☐       | ☐                  |
| REF-RAD-CRIT-GEN-02  | General                | Retained surgical foreign body                                                                                    | ☐       | ☐                  |
| REF-RAD-CRIT-GEN-03  | General                | Foreign body with potential immediate clinical concern                                                            | ☐       | ☐                  |
| REF-RAD-CRIT-GEN-04  | General                | Infection of immediate clinical concern, e.g. open tuberculosis                                                   | ☐       | ☐                  |
| REF-RAD-CRIT-PAED-00 | Paediatrics            | All conditions listed above where relevant                                                                        | ☐       | —                  |
| REF-RAD-CRIT-PAED-01 | Paediatrics            | Significant congenital anomalies                                                                                  | ☐       | ☐                  |
| REF-RAD-CRIT-PAED-02 | Paediatrics            | Rib fracture                                                                                                      | ☐       | ☐                  |
| REF-RAD-CRIT-PAED-03 | Paediatrics            | New fracture on follow up from skeletal survey                                                                    | ☐       | ☐                  |
| REF-RAD-CRIT-PAED-04 | Paediatrics            | Metaphyseal fracture                                                                                              | ☐       | ☐                  |
| REF-RAD-CRIT-PAED-05 | Paediatrics            | Slipped upper femoral epiphysis                                                                                   | ☐       | ☐                  |
| REF-RAD-CRIT-PAED-06 | Paediatrics            | Significant dilatation of the upper urinary tract (requiring a paediatrician to prescribe antibiotic prophylaxis) | ☐       | ☐                  |
| REF-RAD-CRIT-PAED-07 | Paediatrics            | Preoperative radiography changes that may affect surgical planning (e.g. consolidation on a pre-op scoliosis CXR) | ☐       | ☐                  |

Notes on the source wording, for the CSO (not edits):

- "Suspected physical abuse" and the paediatric fracture entries are safeguarding alerts; the receiving team and process may differ from a clinical call.
- "Open tuberculosis" is the source's own example under General; infection-control notification may also apply locally.
- Paediatrics is out of Tether's internal-medicine first wave; listed for completeness.

## 3. Time frames and escalation (source values, NOT adopted)

| Id                         | What                                        | Source says                                                                                                                                                                       | Signed value                                              |
| -------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| REF-RAD-ALERT-TIMING       | When an alert fires                         | "Immediately upon completion of the report" (all three categories)                                                                                                                | ☐                                                         |
| REF-RAD-VERBAL-RULE        | When a call is needed                       | When immediate intervention is required; may be needed for outpatients; documented with receiver's name and time. A radiographer or radiologist may call before the formal report | ☐                                                         |
| REF-RAD-ESCALATE-TIMEFRAME | Unreviewed CANCER/ADDITION alert escalation | "A 48-hour interval before escalation is reasonable but this may vary depending on clinical urgency and should be agreed upon by the healthcare organisation"                     | ☐ (shows no number until signed, like REF-CRIT-TIMEFRAME) |
| REF-RAD-CRIT-ESCALATE      | Unacknowledged CRITICAL escalation          | Not given as a number in the source                                                                                                                                               | ☐                                                         |
| REF-RAD-CONTACT            | Urgent contact on every referral            | "Every imaging referral must include a valid contact detail … including an out of hours' contact"                                                                                 | ☐ make the request form's contact field required          |

## 4. Questions only the CSO can answer

2. Which Table 1 entries to drop or add for Mulago (and as the default for other hospitals)?
3. Which entries require a call before release?
4. Escalation time frames for CRITICAL and for CANCER/ADDITION, and to whom (the R-08 decision: requesting team's lane, lead sees all).
5. ~~Radiographer call before a report~~: answered R-19, allowed and recorded as a communication.
