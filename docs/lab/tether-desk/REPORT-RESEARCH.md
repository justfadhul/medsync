# The patient lab report: what it must carry

Research for the Tether Lab Desk's report view (`scripts/tether-kit/lab-report.tsx`), December 2026. In Uganda
patients often carry their own results, and clinicians read a cumulative view. Requirements are quoted only where
a source gives them, with the source named. No clinical number comes from this note: ranges, flags and critical
limits stay with `lab-ranges.ts` (a published sample, not CSO-signed).

## 1. Requirements

### What every report carries (ISO 15189:2022 7.4.1.6, SLIPTA 9.3, WHO LQMS 16-6)

- [ ] Unique patient identification, the date of primary sample collection and the date the report was issued,
      **on each page** (ISO 7.4.1.6 a). SLIPTA 9.3 c adds the patient's **location**; WHO LQMS 16-6 adds that some
      tests need **sex and date of birth (or age)**.
- [ ] Identification of the laboratory issuing the report (ISO b; SLIPTA 9.3 b).
- [ ] Name or other unique identifier of the user, that is the requester (ISO c; SLIPTA 9.3 d). WHO LQMS 16-6
      asks for the requester's name and address and the destination of the report.
- [ ] Type of primary sample, and anything needed to describe it (ISO d; SLIPTA 9.3 f).
- [ ] Clear identification of the examinations performed (ISO e; SLIPTA 9.3 a), and of the method where relevant,
      LOINC being an example of electronic identification (ISO f).
- [ ] Results with their units, in SI units or units traceable to SI (ISO g; SLIPTA 9.3 g).
- [ ] Biological reference intervals or clinical decision limits as necessary (ISO h; SLIPTA 9.3 h).
- [ ] Who reviewed the results and authorised the release (ISO j; SLIPTA 9.3 j). SLIPTA 9.2 also wants the
      person who performed the test identified on the report or other records.
- [ ] **Results that are preliminary are identified as such** (ISO k), and a preliminary report is always
      followed by the final one (ISO 7.4.1.4 b).
- [ ] **Critical results are indicated** (ISO l), with the notification documented: date, time, who was told,
      read-back, and any difficulty reaching them (ISO 7.4.1.3 b).
- [ ] Each part is recognisable as part of a complete report, with a clear end, such as "Page 1 of 2" (ISO m;
      SLIPTA 9.3 l).
- [ ] Time of collection when it matters for care (ISO 7.4.1.7 a; SLIPTA 9.3 e), time of release (ISO 7.4.1.7 b;
      SLIPTA 9.3 k), and time of receipt in the laboratory (WHO LQMS 16-6).
- [ ] Results from a referral laboratory carry its name (ISO 7.4.1.7 c; SLIPTA 9.3, the second item c).
- [ ] Space for comments: sample quality, discrepancies between methods or places, unit confusion, and **result
      trends or significant changes over time** (ISO 7.4.1.7 d; SLIPTA 9.3 i). WHO LQMS 17-2 gives "sample
      haemolysed" and "repeat sample" as examples.
- [ ] A lab may report in a simplified way when agreed with the user; what is left out must be readily available
      (ISO 7.4.1.4 a). Results with serious implications (genetic, certain infections) are not given to the
      patient without the chance of counselling (ISO 7.4.1.4 d).
- [ ] Results given by phone are recorded and always followed by a written report (ISO 7.4.1.4 c; WHO LQMS 17-2).

### Amended reports (ISO 15189:2022 7.4.1.8, SLIPTA 9.3 m to o, WHO LQMS 16-6)

- [ ] The reason for the change is recorded and, when relevant, included in the revised report (ISO a).
- [ ] A revised result goes out as an additional document, **clearly identified as revised**, and gives the date
      and the patient's identity of the original report (ISO b; SLIPTA 9.3 m).
- [ ] The user is told of the revision (ISO c; SLIPTA 9.3 m).
- [ ] A completely new report is uniquely identified and traceable to the one it replaces (ISO d).
- [ ] The revised record shows the time and date of the change and who made it (SLIPTA 9.3 n), and the original
      entry stays in the record (SLIPTA 9.3 o). WHO LQMS 16-6: "notation of original and corrected results".

### Format and cumulative reports

- [ ] No guideline says how to format a laboratory report: guidelines list data elements only. Unfiltered tables
      risk overlooked results and juxtaposition errors; single and cumulative reports are hard to format, and
      the evidence is scarce (EFLM WG-POST narrative review, Cadamuro et al. 2021).
- [ ] In a test with 46 physicians, nurses and students, a **cumulative report with sparklines** was read faster
      than the classical table, with the same correctness; an improved single-report table was marginally faster
      (Cadamuro et al. 2022, CCLM).
- [ ] When a critical result is phoned, the message carries the patient's name and date of birth with an
      identifier, the result **with units and the reference range** where relevant, the date and time of the
      request and the requesting clinician (RCPath G158 v2, section 6, May 2026).

## 2. What the desk does for each

- Header: the laboratory and hospital, the section, and the report's state as a neutral tag (Final, Amended,
  Preliminary). A critical result adds a red tag with its icon and word.
- Patient: FAMILY, Given; hospital number; age and sex; ward or clinic; requester. Specimen: lab number, type,
  collected (time, date, by whom), received (time, date, by whom), reported, and the analyser or "Referral
  laboratory" as the method.
- Results: one row per part of the test, read from `partsOf(test)`, each with its value as typed, its unit, the
  range from `rangeFor` with the age or sex band when the source has more than one, and the flag from `flagOf`
  and `critHit` as an icon and a word (High, Low, Critical high, Critical low; In range; Not flagged for a value
  that is not a number or has no range; Not done for a missing value). A part with no range says "Not set". On a
  narrow screen each result becomes a short block; print always uses the table.
- Critical line: who was phoned, when, by whom and whether it was read back, or that the calls have not reached
  anyone yet.
- Amended: the struck old value beside the new one, when, by whom, why, who was told, and that it replaces the
  report released at that time for that patient.
- Comments: referral laboratory, entry from a paper downtime form, a QC override and its reason. Never the working
  diagnosis.
- Signed off: entered by, verified by, authorised and released by, with times.
- Cumulative: the same test for this patient, results as rows and days as columns, oldest left, this report last,
  each value with its flag, and a sparkline from 3 numbers. The bench's invented "last 30 days" points are reused
  and marked "demo"; the patient's recorded earlier result (`last`, or the delta check's previous value) and any
  other result released today are seed values.
- Footer: laboratory contact, the ranges' source, "Sample, not CSO-signed", and "End of report".
- Print: a copy portalled under the page body is the only thing printed, black on white, on A4 or A5. The page
  margins carry the patient, lab number and test at the top and "Page n of N" at the bottom of every page.
- Send to the ward and Copy for SMS write to the audit trail (demo). The SMS gives initials, hospital number,
  sample, values with units and High or Low in words, and "Please discuss it with your clinician". It never
  carries a diagnosis or advice. A critical result, and a test on the hold list (sample: HBV viral load), goes
  without values: the clinician speaks to the patient first (ISO 7.4.1.4 d; the release rule on the Results page).

Not built, on purpose: date of birth (the demo holds age only), LOINC codes on the report, interpretive comments,
and a delivery log per recipient. The owner and the CSO decide whether an SMS may carry values at all.

## 3. Sources

- ISO 15189:2022, clauses 7.4.1.1 to 7.4.1.8 (text of the FDIS as published by NATA; the published standard was
  not read): https://nata.com.au/files/2022/09/ISO_FDIS_15189_E.pdf
- SADCAS F134 (b), vertical assessment checklist for ISO 15189:2022, issue 2 (2024), "Requirements for reports":
  https://www.sadcas.org/sites/default/files/2024-03/SADCAS_F134_%28b%29_-_Vertical_Assessment_ISO_15189_-_2022_for_Medical_Laboratories_%5BIssue_2%5D.pdf
- WHO AFRO, SLIPTA checklist v2:2015, section 9 (9.1 to 9.3) and the "Reporting and Release of Results" item:
  https://www.afro.who.int/sites/default/files/2017-06/slipta-checkist0711.pdf
- WHO, Laboratory quality management system handbook (2011), 16-6 "Test report contents" and 17-2 "Reporting
  systems": https://stacks.cdc.gov/view/cdc/12202/cdc_12202_DS1.pdf
- Royal College of Pathologists, G158 v2, The communication of critical and unexpected pathology results (May
  2026), section 6:
  https://www.rcpath.org/static/bb86b370-1545-4c5a-b5826a2c431934f5/G158-BPR-The-communication-of-critical-and-unexpected-pathology-results.pdf
- Cadamuro J et al. Presentation and formatting of laboratory results: a narrative review on behalf of the EFLM
  WG-POST. Crit Rev Clin Lab Sci 2021;58(5):329-353. doi:10.1080/10408363.2020.1867051 (abstract read)
- Cadamuro J et al. Efficiency, efficacy and subjective user satisfaction of alternative laboratory report
  formats. Clin Chem Lab Med 2022;60(9):1356-1364. doi:10.1515/cclm-2022-0269 (abstract read)

Not verified: RCPath or UK NEQAS guidance on general report layout, amended or cumulative reports (none found in
search); the RCPA SPIA guidelines v4.1 and the NPAAC Requirements for Information Communication and Reporting
(6th ed., 2026), which cover rendering, flagging and previous results, could not be downloaded (the hosts refused
or timed out). The SMS rules above are this desk's proposal, not a published standard.
