---
name: Radiology imaging desk
description: 17 Dec 2026 radiology research, CSO decisions R-01–R-29, v1 spec and working prototype on claude/radiology-imaging-desk
type: project
---

Radiology research session (17 Dec 2026), branch `claude/radiology-imaging-desk`, folder `docs/radiology/`.

- Owner/CSO decisions R-01 to R-29 are in `docs/radiology/signoffs.md`:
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
- Open for the CSO: what each priority means, contrast amount range, how long before a critical call goes to the next person. Open for the owner: moving the desk to the Tide look in `DESIGN-medsync.md`.
- Twelve rounds of AI radiologist review by 23 Dec 2026. The verdict is ready for a guided session with practising radiologists, on invented patients, with the owner driving. It is not ready for real patients. The owner still has to find a radiologist.
- AI review stopped after round 12 on the reviewer's advice. What to avoid, what to ask and what must be fixed before real patients are in `docs/radiology/radiologist-session.md`. Pregnancy, implants and contrast reactions each have one list per patient and one check in `dept.js`, and `exof` says what an exam is now; new screens must use them.
- `size.js` (28 Dec 2026) switches every page between desktop and mobile view on any screen. New pages must load it in `<head>` after their styles, use `SZ.w()` instead of `innerWidth` and `SZ.at(event, element)` for pointer positions, and write `100dvh`/`100vw` as `calc(100*var(--dvh,1dvh))`/`calc(100*var(--vw,1vw))`.
- An intern's emergency CT goes ahead before the co-sign, which stays owed (R-29).
- Nothing is wired into the app. The next step is an ADR set, a GATED migration and an `IMAGING_DESK` flag.

**Why:** the doctor desk's Results tab needs a real source for radiology results.

**How to apply:** read `docs/radiology/README.md` first. Do not re-ask decisions R-01 to R-29.
