---
name: Radiology imaging desk
description: 17 Dec 2026 radiology research, CSO decisions R-01–R-24, v1 spec and HTML prototype on claude/radiology-imaging-desk
type: project
---

Radiology research session (17 Dec 2026), branch `claude/radiology-imaging-desk`, folder `docs/radiology/`.

- Owner/CSO decisions R-01 to R-27 are in `docs/radiology/signoffs.md`:
  - all modalities are in v1;
  - each hospital sets who vets;
  - pregnancy is prompted at request and recorded at the machine, using the signed REF-PREG-AGE of 12–50;
  - preliminary reports go to the doctor;
  - images are read inside Tether (R-25, 2026-12-22; replaces "no PACS in v1");
  - the AoMRC/RCR alert categories CRITICAL, CANCER and ADDITION are signed.
- The 45-finding critical list and its time frames are pending. They are to be signed by the CSO with the head of radiology.
- The prototype is `docs/radiology/prototype/radiology-desk.html`, a full department desk with 20 pages in the doctor desk's Harbour design. It is one HTML file, not tether-kit React, because the owner asked for the doctor desk's look. It is set in Lubiri Regional Referral Hospital with realistic names, and has one demo notice; the owner asked for no 'sample' labels. Private artifact: https://claude.ai/artifact/MDgctWY5iv5Z9ib31wAfgG
- Nothing is wired into the app. The next step is an ADR set, a GATED migration and an `IMAGING_DESK` flag.

**Why:** the doctor desk's Results tab needs a real source for radiology results.

**How to apply:** read `docs/radiology/README.md` first. Do not re-ask decisions R-01 to R-24.
