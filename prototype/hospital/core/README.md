# Tether Hospital: the shared core

Start here if you have never seen this folder.

This is a prototype of a whole hospital in the browser. Thirteen desks (reception, nursing, doctor, emergency, clinics, theatre, maternity, laboratory, imaging, pharmacy, cashier, the patient's phone, hospital admin) work on **one shared record**. A blood test asked for at one desk appears at the laboratory, and the result comes back to the doctor who asked.

Every patient, member of staff, hospital name and number is invented. It is not part of the app and is not for patient care. Clinical rules on show name their published source and are marked **Draft, not CSO-signed**.

## Open it

There is no build step.

```bash
cd prototype/hospital && python3 -m http.server 8000
```

Open http://localhost:8000/. Use a server, not the file itself, so that every desk shares the same browser storage. Open two desks in two tabs and watch one change the other. **Start the day again** on the front door puts everything back to Tuesday 15 December, 10:30.

## What is here

| File | What it is |
|---|---|
| `../index.html` | The front door: desks, sign in, the six patient walks |
| `../<desk>/index.html` | One folder per desk. A **starter desk** until that desk's own session replaces it |
| `record.js` | The shared record, global `TH`. A list of events in the browser's storage; everything else is worked out from it |
| `contract.md` | **The agreement between desks**: every event, who may send it, what it needs, the 13 hand-offs |
| `cast.js` | The hospital, 89 staff, wards, beds, prices and 150 patients at 10:30, as events |
| `desks.js` | The list of desks (`DESKS`) and the six walks (`WALKS`) |
| `kit.css`, `kit.js` | The look, and the parts every desk shares, global `Kit` |
| `forms.js` | Ready-made buttons with their forms, global `Do` |
| `kit.html` | Every part of the kit on one page, with the code to copy |
| `react.js` | React and ReactDOM 18.3.1 in one local file, for desks built with React (MIT licence) |
| `ADAPTERS.md`, `examples/` | How a desk that already exists joins, with three working examples |
| `checks/` | The checks below |

Load order on every page: `record.js`, `cast.js`, `desks.js`, `kit.js`, `forms.js`, then the desk.

## How it works, in five lines

1. A desk calls `TH.emit("sample.collected", { requestId })`. The record checks who is asking, what is missing and whether it makes sense now, and throws a sentence for staff if it refuses.
2. An accepted event goes on the end of the log in `localStorage`. Nothing is ever changed or deleted: a mistake is put right by another event.
3. The state (`TH.patients()`, `TH.requests()`, …) is the log played through. Reading always gives copies.
4. Other tabs hear of it through the browser's storage event and play it too. If two tabs clash, the earlier one stands and the later one is told.
5. `TH.on("change", …)` tells the desk to draw again. `TH.audit({ patientId })` is the trail: who did what, when, at which desk. Admin has a page for it.

## Checks

They need Node and Playwright (`require("playwright")`), and start their own server. Each takes under a minute.

```bash
node core/checks/walks.js            # the six walks, pressing real buttons. --phone, --walk 3, --shots DIR
node core/checks/health.js           # every page and dialog, wide and narrow, light and dark. --desk lab
node core/checks/rules.js            # menu alignment, corners, contrast, colour, motion. --desk lab
node core/checks/contract-table.js --check   # contract.md matches record.js (without --check it rewrites the table)
```

`walks.js` never touches the record itself, so a step passes only if a person could do it. It finds buttons by `data-do`, `data-patient`, `data-open` and `data-submit`; ADAPTERS.md explains them.

## Who changes what

- Only **Hospital core** changes `core/` and the front door. Desk sessions change only their own folder, on their own branch, and message Hospital core when they need something here.
- **Changing an event:** edit `record.js`, run `contract-table.js`, raise the version in both (`VERSION` and the top of `contract.md`), add a line to the change list, tell the desks it affects. Adding an optional field or a new event raises the middle number. Anything that breaks a desk raises the first number, and every browser then starts the day again.
- **Changing the cast:** raise `CAST_VERSION` in `cast.js`, or open browsers keep the old hospital.
- **Taking in a desk:** merge its branch into `claude/hospital-prototype`, check it changed only its own folder, run the four checks, then publish the folder again as the "Tether Hospital" artifact (`publish_files`, every file at its own path).

## Known limits

- One browser is one hospital. Nothing leaves the browser, and signing in is a demo switch, not security.
- The clock starts at 10:30 and runs in real time from when the day started. `TH.skip(minutes)` moves it.
- Browser storage holds thousands of entries; when it is full the page says so and works until it is closed.
- NEWS2 is scored only for people of 16 and over who are not pregnant. No other score is worked out.
- Allergy checks cover the same name and four families of medicine (listed in `contract.md`). "No clash found" doesn't mean safe.
- Payments are whole charges only. Samples move as one request, not tube by tube.

## Waiting for the Clinical Safety Officer

NEWS2 as a display score, the four allergy families and what belongs in them, whether a penicillin allergy should warn about cephalosporins, the five triage level words, the shortened WHO surgical checklist, whether an intern may give a once-only emergency medicine before the countersignature.
