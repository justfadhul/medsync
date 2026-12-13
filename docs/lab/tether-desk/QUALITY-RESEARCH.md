# Quality on the Tether Lab Desk: research

What a working clinical laboratory's quality system needs, weighted to public-sector laboratories in Uganda and
East Africa, and what the desk's Quality page does for each need. Sources are listed at the end. Figures are
quoted only where a named source gives them. The desk's QC targets, EQA values and staff are invented for the
demo and the desk says so.

## 1. The frameworks

- **ISO 15189:2022** is the standard for medical laboratories. Clause 7.3.7 covers the validity of results: IQC,
  EQA and comparability. Clause 7.5 covers nonconforming work. Clause 8 covers the management system: risk (8.5),
  nonconformities and corrective action (8.7), quality indicators and internal audit (8.8), and management
  review (8.9). Clause 6.2.2 covers staff competence. The clause text below is quoted from the published FDIS
  (final draft) that NATA hosts.
- **SLIPTA** (WHO AFRO's Stepwise Laboratory Quality Improvement Process Towards Accreditation) is the audit that
  Ugandan public laboratories are rated against. Checklist v2:2015 has 12 sections, 275 points and 0 to 5 stars:
  under 55 % no star, 55–64 % one, 65–74 % two, 75–84 % three, 85–94 % four, 95 % and over five. Ratings rest on an
  on-site audit every two years. SLMTA is the training programme that leads laboratories through it.
- **WHO LQMS handbook (2011)** is organised by the 12 quality system essentials. Its chapters on QC (7, 8), audits
  (9), EQA (10), personnel and competency (12), customer service (13), occurrence management (14) and process
  improvement and indicators (15) are the practical guide behind SLIPTA.
- **CLSI C24 (4th edition, 2016)** is the guideline for statistical QC of quantitative tests. It plans QC from
  patient risk (CLSI EP23) and covers recovery from an out-of-control run. Its full text is paid. Only its scope
  and chapter list were read, from secondary sources.
- **Westgard multirule QC** gives the rule names and their logic (westgard.com).

### Uganda

- CPHL (the Central Public Health Laboratories) runs the national laboratory network (UNHLS). Regional referral
  laboratories are to carry out the national EQA activities in their regions (Human Resources for Health, 2020).
  An undated CPHL page and a 2016 review called IQC and EQA weak and said EQA was not centrally coordinated. The
  national EQA guidelines were said to be still in development.
- A 2016 ASLM audit hosted by CPHL listed regional referral laboratories at 0 to 3 stars. That is a dated
  snapshot, not today's ratings.
- Uganda's participation in named outside schemes (UK NEQAS, OneWorld Accuracy) could **not be confirmed** from
  public sources. The desk names no real provider: its schemes are "Sample … EQA scheme".

## 2. Requirements checklist, and what the desk does

### Internal quality control (ISO 15189 7.3.7.2; SLIPTA 8.9, 8.10)

| Requirement (source)                                                                                                     | The desk                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An IQC procedure with specified acceptability criteria (7.3.7.2 a, f)                                                    | Each plan lists its rejecting and warning rules. The sample plans are labelled sample, not signed.                                                                                       |
| Record data so trends and shifts show; apply statistics (7.3.7.1, 7.3.7.2 e). LJ charts reviewed (SLIPTA 8.10)           | A Levey-Jennings chart per plan and level, with the mean and ±1, 2 and 3 SD lines labelled. The rule that fired is written next to its point, and a rejected point is drawn as a square. |
| Westgard rules: 1-2s warning; 1-3s, 2-2s, R-4s, 4-1s, 10x reject (westgard.com)                                          | Computed on every run (see §3), with a check list of each rule in the run dialog.                                                                                                        |
| Prevent release when IQC fails; re-examine after correction; evaluate results since the last good QC (7.3.7.2 g; 8.10 b) | A failed run holds the test's results. The run dialog counts them. Fix and rerun records the corrective action, and the hold lifts only on a passing rerun. A look-back opens.           |
| Corrective action documented when QC is out (SLIPTA 8.10 a)                                                              | The fix dialog records the cause class, the actions and a note. The rerun is judged by the same rules.                                                                                   |
| Avoid an IQC lot change on the day of a reagent or calibrator change (7.3.7.2 a 2)                                       | The new-lot dialog asks for this to be confirmed.                                                                                                                                        |
| A new control lot: at least 20 values over 20–30 days (WHO LQMS 7-3). Run in parallel with the old lot (Westgard)        | Crossover: new-lot values are logged beside each run, unjudged. Set the target from N values (mean, SD, CV). A provisional target (old CV × new mean, Westgard) is allowed under 20.     |
| Outliers: drop one or two; more than two in 20, the data is not used (WHO LQMS 7-3)                                      | The target dialog counts values beyond 3 SD of the set. With more than two, it refuses the target.                                                                                       |
| IQC data reviewed at regular intervals (7.3.7.2 f)                                                                       | Select plans and record a review (the lead's), shown as "Reviewed" with date and name.                                                                                                   |
| Sigma metrics, (TEa − bias) / CV (Westgard)                                                                              | **Not shown.** Allowable total error is a signed quality goal the desk does not have. Inventing one would look like a real figure.                                                       |

### External quality assessment (ISO 15189 7.3.7.3; SLIPTA 8.14)

| Requirement                                                                                                 | The desk                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Take part in EQA for each examination, POCT included (7.3.7.3 a, b)                                         | Rounds by scheme, with due dates, days left and state. Filters by scheme and state, and search.                                                                               |
| Samples processed by the staff who do routine work, like patient samples (7.3.7.3 c; 8.14 b)                | Submitting asks for this to be confirmed, and for who ran it.                                                                                                                 |
| Where no scheme exists, an alternative such as a sample exchange, with justification (7.3.7.3 f)            | An "alternative assessment" round kind (split samples with a partner laboratory), with its reason.                                                                            |
| Review results against pre-defined criteria (7.3.7.3 g)                                                     | The score is computed as z = (our result − assigned value) / SD for assessment when the scheme gives them. Otherwise the scheme's grade is recorded.                          |
| z-score bands: up to 2 acceptable; between 2 and 3 a warning; 3 and over an action (ISO 13528 via Eurachem) | Each sample shows its z, its band in words, and a strip with marks at ±2 and ±3.                                                                                              |
| Out of criteria: action, clinical significance, look-back, tell users (7.3.7.3 h, i; 8.14 d, e)             | An unacceptable sample opens a nonconformity linked to the round. A questionable one can open one too. Performance is reviewed and discussed (8.14 c) with a recorded review. |

### Nonconforming work and corrective action (ISO 15189 7.5, 8.7; SLIPTA 10, 11; WHO LQMS 14)

| Requirement                                                                                    | The desk                                                                                                                                                            |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Record what happened, when and who; the immediate action; the extent (SLIPTA 10.1 a–c)         | Raise: source, phase, what happened, the immediate action (chips) and the risk grade.                                                                               |
| Halt examinations and withhold results; tell the requester; authorise resumption (7.5 c, f, g) | "Testing halted" and "Requester told" on the record. Resumption is the lead's, after the look-back.                                                                 |
| Errors fall in pre-, analytical and post-examination phases (WHO LQMS 14-2)                    | Each record carries its phase, and indicators count by phase.                                                                                                       |
| Root cause before corrective action (SLIPTA 10.2; 8.7.1 b)                                     | Record the cause: method (five whys, cause-and-effect) and category (people, method, equipment, materials, environment, measurement), then the cause in words.      |
| Corrective and preventive actions, owners, dates (8.7.1 c–d; SLIPTA 10.3, 10.5)                | Actions typed as correction, corrective or preventive, each with an owner and a due date.                                                                           |
| Effectiveness reviewed before closure (8.7.1 e; 8.7.3 b; SLIPTA 10.4)                          | Verify effectiveness: how it was checked, the result. "Not effective" reopens with a new action. Close needs the cause, actions done, effective, look-back decided. |

### Quality indicators (ISO 15189 8.8.2; SLIPTA 11.4–11.6; WHO LQMS 15; IFCC MQI)

- Plan each indicator: objective, method, interpretation, limits, action plan, duration (8.8.2). WHO LQMS 15-4: few
  indicators (five or six at a time), balanced across the phases.
- IFCC MQI examples: the rejected-sample rate (rejected / total samples), TAT at the 90th percentile for urgent
  tests, and the time to notify a critical result.
- **The desk:** an Indicators view computed from today's desk data. It shows the specimen rejection rate
  (pre-examination), QC runs rejected and EQA samples acceptable (examination), and released within the stated
  time, the median and 90th-percentile turnaround and the time from a critical result to the call (post-examination).
  It also shows nonconformities by phase. There are no targets: limits are the lab's to sign, so each tile says
  "Limit not set". Empty means "No data", never 0 % (the live lab's QI-4).

### Competency and internal audit (ISO 15189 6.2.2, 8.8.3; SLIPTA 3, 6; WHO LQMS 9, 12-3)

- Competency methods: direct observation; monitoring the recording and reporting of results; review of work
  records; problem-solving skills; blind or previously tested samples; review of IQC and EQA performance (ISO
  15189 6.2.2 note; SLIPTA section 3 note; WHO LQMS 12-3). CMS (CLIA) lists six required procedures and assesses
  twice in the first year, then yearly.
- Internal audit: a planned programme that puts risk to patients first, uses trained auditors independent of the
  work where possible, and leads to correction without undue delay (8.8.3). The cycle should normally be completed
  in one year (SLIPTA guidance note).
- **The desk (light):** a Staff view lists each technologist's methods assessed this cycle (six chips) and the
  date due. An audit list shows the SLIPTA sections with their points and the last and next audit. A finding
  becomes a nonconformity.

## 3. The Westgard logic the desk implements

All in SD units from the level's target (z), for the plan's levels in a run.

- **1-2s** (warning): any control beyond ±2 SD.
- **1-3s**: any control beyond ±3 SD.
- **2-2s**: two consecutive controls beyond the same 2 SD limit. Within the run, both levels beyond +2 or both
  beyond −2. Across runs, the same level beyond the same limit in this run and the last accepted one.
- **R-4s**: within the run only. One control beyond +2 SD and another beyond −2 SD.
- **4-1s**: four consecutive controls beyond the same 1 SD limit. Either for one level across the last four
  runs, or across levels in the last runs taken together.
- **10x**: ten consecutive controls on the same side of the mean. Either for one level across ten runs, or across
  levels.
- The plan says which rules reject and which warn. A failed run is "rejected". Across-run rules look back over
  accepted runs only. A rejected run's points stay on the chart but are not counted, because the fix and the
  rerun start a new sequence.

## 4. Left out on purpose

- Sigma metrics and QC design from total allowable error: they need signed quality goals.
- Patient-based QC (moving averages), named in 7.3.7.2 c as an alternative: not simulated.
- Measurement uncertainty from IQC data (SLIPTA 1, note on UM): not shown.
- Management review and document control: outside the desk's day.

## Sources

- ISO/FDIS 15189:2022 (final draft text, hosted by NATA): https://nata.com.au/files/2022/09/ISO_FDIS_15189_E.pdf
- NATA, ISO 15189:2022 standard application document:
  https://nata.com.au/files/2025/11/ISO-15189-2022-Standard-Application-Document-Effective-Feb-2026.pdf
- WHO AFRO, SLIPTA checklist v2:2015: https://www.afro.who.int/sites/default/files/2017-06/slipta-checkist0711.pdf
- WHO AFRO, Guide for the SLIPTA in the African Region:
  https://www.afro.who.int/sites/default/files/2017-06/guide-for-the-slipta-in-the-african-region071115.pdf
- WHO, Laboratory quality management system: handbook (2011): https://www.who.int/publications/i/item/9789241548274
  (CDC copy read: https://stacks.cdc.gov/view/cdc/12202)
- Westgard, "Westgard Rules" and multirule QC: https://www.westgard.com/mltirule.htm
- Westgard, FAQ on controls (new lot in parallel, 20 measurements over two to four weeks; old CV × new mean as a
  temporary SD): https://westgard.com/questions/quest9.html and
  https://www.westgard.com/questions-qc-hematology.htm
- CLSI C24 Ed4 (catalogue page): https://clsi.org/shop/standards/c24/. Parvin, JALM commentary:
  https://academic.oup.com/jalm/article/1/5/581/5587376
- Eurachem, "How to understand the evaluation of your PT results" (ISO 13528 score bands):
  https://eurachem.org/images/stories/leaflets/pt/pt_perf_assmnt/PT_Understand_Evaluation_V1_EN.pdf
- Sigma metric formula: Bio-Rad, "Sigma metrics, total error budgets and QC":
  https://www.bio-rad.com/resources/quality-controls/qc-resources/sigma-metrics-total-error-budgets-qc
- IFCC, Quality Indicators of the Total Testing Process:
  https://cms.ifcc.org/media/451527/Quality_Indicators_Total_Testing_Process.pdf, and the 2025 priority panel:
  https://www.degruyterbrill.com/document/doi/10.1515/cclm-2025-1462/html
- CMS, CLIA competency assessment brochure: https://www.cms.gov/Regulations-and-Guidance/Legislation/CLIA/Downloads/CLIA_CompBrochure_508.pdf
- Uganda: UNHLS strategic plan (CPHL):
  https://www.cphl.go.ug/web/sites/default/files/2024-10/UGNHLS%20Strategic%20Plan_%20Signed_Thomas%2C%20Gaspard%2C%20Pizaroh23Mar2018.pdf;
  2016 ASLM audit report:
  https://www.cphl.go.ug/web/sites/default/files/2024-10/ASLM%20AUDIT%20REPORT%2021ST%20TO%2025TH%20NOVEMBER%202016.pdf;
  laboratory workforce and quality, Human Resources for Health (2020):
  https://human-resources-health.biomedcentral.com/track/pdf/10.1186/s12960-020-0454-5; review of Uganda's
  laboratory quality programme: https://pmc.ncbi.nlm.nih.gov/articles/PMC5433824
