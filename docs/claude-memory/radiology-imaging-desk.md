---
name: Radiology imaging desk
description: 17 Dec 2026 radiology research, CSO decisions R-01–R-27, v1 spec and working prototype on claude/radiology-imaging-desk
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
- The prototype is `docs/radiology/prototype/` (start at `index.html`; read its README). Since 22 Dec 2026 it works end to end: 20 desk pages plus the reading room, scan rooms, reception and request form, all on one patient record, saved in the browser. It is plain HTML and JavaScript in the doctor desk's Harbour design, not tether-kit React. The files there are the source; there is no build step. Private artifact: https://claude.ai/artifact/MDgctWY5iv5Z9ib31wAfgG
- The owner wants new work built inside this desk, not as separate pages, with realistic names and no 'sample' labels.
- A second AI review (radiologist and designer, 22 Dec 2026) found 62 problems, 8 of them safety. They were worked through the same day. No practising radiologist has checked the desk.
- Open for the CSO: whether a named radiologist may allow an MRI by phone when an implant is found in the room, what each priority means, contrast amount range, how long before a critical call goes to the next person. Open for the owner: moving the desk to the Tide look in `DESIGN-medsync.md`.
- Open question for the owner: may an intern's emergency CT go ahead without a co-sign? The prototype lets it go, marked "Co-sign owed".
- Nothing is wired into the app. The next step is an ADR set, a GATED migration and an `IMAGING_DESK` flag.

**Why:** the doctor desk's Results tab needs a real source for radiology results.

**How to apply:** read `docs/radiology/README.md` first. Do not re-ask decisions R-01 to R-27.
