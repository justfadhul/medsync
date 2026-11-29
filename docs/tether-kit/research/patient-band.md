# Patient band: research

Owner request (29 Nov 2026): "research from ui libraries or any place you can refer to and make this better". Two strands: patient banner guidance and real-world clinical headers (a research agent, from search extracts; several sites were blocked, so items marked "recall" must be checked before anyone cites them), and visual references (Pinterest public "ideas" pages: healthcare patient dashboard, hospital patient dashboard, electronic medical records, healthcare dashboard, healthcare software, doctor dashboard; about 1,100 pins, 48 on sheets, 6 at full size).

## What changed in `PatientBand`, and why

| Change                                                                                            | Source                                                                                                                       |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Date of birth as the second person-specific identifier, "Born 08-Jan-1992 (34y)", age in brackets | WHO Patient Safety Solution 2 (two identifiers; ward or bed never one); NHS CUI date and age display (via gregoryschmidt.ca) |
| Family name in capitals: "NAKATO, Amina (Ms)", by style so screen readers read a word             | NHS CUI patient name display (via gregoryschmidt.com); name order varies in Uganda                                           |
| Every identifier labelled and in full, grouped by the engine, in mono; never truncated            | ISB 1504 / CUI NHS number display                                                                                            |
| A photo slot, square with soft corners; initials only as a fallback                               | Wrong-patient orders fell with banner photos (PMC7658731; AHRQ, Adelman trial)                                               |
| Two zones, identity tinted and safety white, with an edge: never mistaken for the page            | CUI: the banner is distinct from the workspace (recall); VA clinical design header                                           |
| `sticky`                                                                                          | VA clinical header stays fixed; Epic Storyboard is always visible                                                            |
| Alerts line (isolation; what else belongs there is the CSO's)                                     | Epic Storyboard keeps code status and isolation in every activity                                                            |
| Allergies: when reviewed and by whom; "Unable to assess" as its own state                         | Oracle Health patient panel (review status); Epic ED allergy states; the coroner's NKDA case                                 |
| Strip: name, date of birth, an identifier and allergies, "+N more", never cut to nothing          | CUI micro banner (recall)                                                                                                    |
| Restricted hides contact and place, never identifiers                                             | PDS sensitive flag guidance                                                                                                  |
| Deceased flag carries its date ("Died 2 Dec 2026")                                                | NHS number procedure (date of death shown)                                                                                   |

## Visual references

Sheet: [01-patient-profiles.jpg](band/01-patient-profiles.jpg).

Patient-profile headers in the references put a large photo beside the name, the identity facts as tidy label and value pairs, and the "anamnesis" (allergies, chronic conditions) as its own block. Most Pinterest dashboards are decorative (glows, gradients, 3D bodies) and were not used.

## Not in the band

Ward or bed as an identifier; non-clinical FYI flags; workflow navigation; address or contact on restricted records; shortened identifiers; meaning by colour alone.

## For the Clinical Safety Officer

Whether date of birth is mandatory and how an estimated one is shown (common in Uganda; the band shows "estimated"); age bands (months and weeks for children); "No known drug allergies" or "No known allergies", and "Unable to assess"; whether code status and isolation go in Alerts; sex or gender; how old a weight may be before it turns amber; pregnancy gestation from LMP or EDD; patient photos and consent.
