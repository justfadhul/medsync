# Radiology (Imaging desk): research, decisions and prototype

Written 2026-12-17 in the radiology research session. Nothing here is built into the app: no route, migration, ADR or schema change. Clinical content is **not CSO-signed** unless `signoffs.md` gives it a decision number.

| File                         | What it is                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `signoffs.md`                | The owner/CSO's design decisions R-01 to R-29                                                                                                                                                                                                                                                                                                                       |
| `v1-spec.md`                 | The first-version specification: surfaces, data, statuses, safety rules, settings, build plan                                                                                                                                                                                                                                                                       |
| `radiologist-session.md`     | How to run the session with practising radiologists: what to avoid, what to ask, what to fix before real patients                                                                                                                                                                                                                                                   |
| `critical-findings-draft.md` | AoMRC/RCR 2022 critical findings list for signature: categories signed (R-13 to R-15); the 45 findings and the time frames are pending, to be signed by the CSO with the head of radiology (R-16)                                                                                                                                                                   |
| `prototype/`                 | The working department desk: 20 pages, the reading room, the scan rooms, reception and the request form, all on one patient record. Start with `prototype/README.md`. It is set in Lubiri Regional Referral Hospital (the made-up hospital the lab desk uses) with invented patients and staff. Private artifact: https://claude.ai/artifact/MDgctWY5iv5Z9ib31wAfgG |

## Recommendation in one paragraph

An **Imaging desk** that mirrors the lab desk, **report first, images optional**: request → vet → book → arrive and pause-and-check → exam record → report (preliminary, final, addendum) → acknowledged in the doctor desk, all without a PACS. Country-neutral: the regulator, modalities, who vets, who reports, payment rule and PACS presence are hospital settings. It reuses what the EMR already has: `ionising` on the test menu and the pregnancy prompt (D-EMR-12), imaging transcription (`lib/emr/read/orders.ts`), versioned `diagnostic_reports`, per-version acknowledgement and `critical_result_communications` (ADR 0136), the FHIR `RAD` category (ADR 0138), the imaging catalogue A.4, the RADIOGRAPHER cadre, the high-cost-imaging co-sign, and the `exchange_*` tables (ADR 0322).

## Research summary (sources checked December 2026)

**Workflow and standards.**

- IHE Scheduled Workflow uses the DICOM modality worklist and MPPS.
- Status vocabularies: HL7 v2 ORC-5 / OBR-25, FHIR ServiceRequest, ImagingStudy and DiagnosticReport. DiagnosticReport distinguishes amended, corrected and appended.
- Justification by a referrer plus a radiological practitioner is set out in IAEA GSR Part 3 §3.151–3.158, IR(ME)R 2017 regs 10–11, and Uganda's Atomic Energy Regulations 2012, regs 46–54 and Schedule 4.

**Safety.**

- Pregnancy enquiry: GSR3 §3.175–3.176 and the SoR inclusive pregnancy guidance.
- Contrast: ACR Manual on Contrast Media; RCR guidance (a 2026 draft is in consultation).
- MRI safety: ACR, MHRA.
- Right patient and right site: SoR "Pause and check".
- Critical results: AoMRC/RCR 2022 (CRITICAL, CANCER, ADDITION; a fail-safe owned by the organisation); the ACR communication practice parameter; Joint Commission NPSG.02.03.01.

**Uganda and other low- and middle-income settings.**

- Mulago and Kiruddu publish imaging volumes in their Ministerial Policy Statements.
- Mulago's baseline for radiology equipment downtime is 60 days, against a target of 15. No PACS or RIS is mentioned.
- Uganda has fewer than about 60 to 75 radiologists; sources disagree.
- CT from regional hospitals is reported at Mulago. A Ministry teleradiology hub was set up in 2023.
- Studies of inappropriate requests: Kawooya 2012; Kisembo 2025.
- Ultrasound by non-radiologists is well documented, including WHO 2022 antenatal guidance.
- Elsewhere:
  - South Africa: few public PACS are fully running.
  - Kenya: imaging and teleradiology were bundled with managed equipment.
  - Open source: Orthanc and dcm4chee with OHIF; Bahmni and OpenMRS radiology use HL7 ORM and a worklist.
  - India: AERB licensing, and the PC-PNDT restrictions on ultrasound.

**Key links:**

- [IAEA GSR Part 3](https://www-pub.iaea.org/MTCD/Publications/PDF/Pub1578_web-57265295.pdf)
- [Uganda AER 2012](https://www.atomiccouncil.go.ug/wp-content/uploads/2023/04/AER-2012-Regulations.pdf)
- [AoMRC/RCR alerts 2022](https://www.rcr.ac.uk/media/44sfqlbi/rcr-publications_alerts-and-notification-of-imaging-reports-recommendations_october-2022.pdf)
- [ACR communication parameter](https://gravitas.acr.org/PPTS/GetDocumentView?docId=74)
- [ACR contrast manual](https://acr.org/-/media/ACR/Files/Clinical-Resources/Contrast_Media.pdf)
- [IR(ME)R reg 11](https://www.legislation.gov.uk/uksi/2017/1322/regulation/11)
- [SoR pause and check](<https://www.sor.org/learning-advice/professional-body-guidance-and-publications/documents-and-publications/posters/have-you-paused-and-checked-ir(me)r-posters>)
- [SoR inclusive pregnancy guidance](https://sor.org/Learning-advice/Professional-body-guidance-and-publications/Documents-and-publications/Policy-Guidance-Document-Library/Inclusive-pregnancy-status-guidelines-for-ionising)
- [FHIR DiagnosticReport status](https://hl7.org/fhir/R4/valueset-diagnostic-report-status.html)
- [DICOM modality worklist](https://dicom.nema.org/medical/Dicom/current/output/chtml/part04/sect_K.6.html)
- [Mulago MPS FY2026/27](https://budget.finance.go.ug/sites/default/files/Sector%20Spending%20Agency%20Budgets%20and%20Performance/Mulago%20National%20Referral%20Hospital_23.pdf)
- [MoH teleradiology hub](https://hejnu.ug/ministry-of-health-establishes-tele-radiology-center-for-ct-scan-interpretation/)
- [Kawooya 2012](https://pmc.ncbi.nlm.nih.gov/articles/PMC3328977)
- [Kisembo 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12573641/)
- [Bahmni PACS](https://bahmni.atlassian.net/wiki/display/BAH/Bahmni+PACS+Roadmap)
- [South Africa public PACS](https://pmc.ncbi.nlm.nih.gov/articles/PMC6859271/)
- [WHO antenatal ultrasound 2022](https://www.who.int/publications/i/item/9789240046009)

**Not verified:** PACS, film versus digital and pay-before-imaging at Mulago and Kiruddu; an official current radiologist count; the medical-exposure rules in Kenya, Tanzania, Rwanda, Ghana and South Africa.

## Still open

- The 45 critical findings, the verbal-call rule and the escalation time frames (CSO with the head of radiology).
- Turnaround targets.
- The Endoscopy desk on the same engine (R-24).
- Wiring into the EMR: an ADR set, a GATED migration for the vetting, booking and exam-performed records, and an `IMAGING_DESK` flag.
