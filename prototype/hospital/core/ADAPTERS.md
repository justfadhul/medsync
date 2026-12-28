# Joining a desk that already exists

You keep your desk. You add one small layer, the **adapter**, between your desk's own state and the shared record. Read `contract.md` first: it says which events your desk owns and what each one needs.

Three working examples, one for each kind of desk. Open them beside any starter desk and press the buttons: both sides change.

| Your desk is | Example | Used by |
|---|---|---|
| One big file with its state in a variable and a draw function | `examples/one-file.html` | Doctor, Emergency |
| Several pages with their own saved record | `examples/own-record.html` | Imaging |
| React | `examples/react.html` | Laboratory, Pharmacy |
| Being written now | `../nursing/index.html`: use the kit and `forms.js` | everyone else |

## The three moves, for every kind

1. **Pull.** Turn what the record knows into your old shape, and overwrite only the fields the record owns: name, hospital number, age, sex, allergies, place, bed, team, requests, results, prescriptions, doses, observations, calls. Your desk's own extras stay yours.
2. **Listen.** `TH.on("change", () => { pull(); draw(); })`. It fires for your own events, other tabs, and "Start the day again".
3. **Push.** Where your desk saves, emit the event first. If the record refuses it throws a sentence made to be read by staff: show it, and leave your state as it was.

Then delete your invented patients. If two lists of patients exist, one of them is wrong.

## Rules that save time

- **One direction at a time.** A pull must never cause a push. Set a flag while pulling (see `busy` in `own-record.html`), or change your state only in pull.
- **Use the record's ids** as your ids. A lookup table is the first thing to break.
- **Don't keep a copy of the truth.** If you can work it out from the record when you draw, don't store it.
- **Desk-only things** (a filter, an open panel, a paper form) go in your own state. If another tab of the same desk needs them, use `TH.save(key, value)` and `TH.saved(key)`.
- **Storage keys:** never use `tether-hospital…`; that is the record's. Prefix yours with your desk's id.
- **The clock:** use `TH.now()`. The day is Tuesday 15 December 2026 and starts at 10:30. Replace your own "now".
- **People:** use `TH.me()` and the kit's staff switcher. Replace your own list of staff.
- **Going back:** your desk must have a way to the other desks. With the kit's frame it is there already. Without it, add a button that calls `Kit.desks()`, and one with `data-signin="1"` that calls `Kit.people()`.
- **Your own look:** you may keep it if it is already the house look. Load `kit.css` only if you use kit parts: it styles `body`, headings and a few short class names. `Kit.desks()`, `Kit.people()`, `Kit.toast()` and `Kit.record(pid)` need it.

## Doctor desk and Emergency desk (one file)

- Put the four script tags at the top of the page's script, then `TH.open("doctor")` (or `"emergency"`).
- `D.pts` is a constant list in the middle of the file, with side lists beside it (notes, observations, results). Leave them. After the last one is defined, run `pull()`, which refills `D.pts` in the same shape and in place: `D.pts.length = 0; D.pts.push(...list)` if other code holds on to the array.
- The same patients are in the cast with the **same ids**: `p1`… on the doctor desk, `e1`… in Emergency. So per-patient detail the record doesn't hold (a long clerking note, a chart) can stay keyed by id. For a patient your lists don't know, show the empty state, never "undefined": a walk will bring you someone new.
- `NOW_T` and `NOW_MIN` are constants. Turn them into values read from `TH.now()` when drawing.
- Find every place the desk changes a patient (search for `.push(` and `=` on `p.`), and send: prescribe `rx.prescribed`, stop `rx.stopped`, order `request.made`, reviewed `result.seen`, note `note.written`, consult `consult.asked`, discharge `discharge.signed`.

## Imaging desk (its own record)

- Your patients keep their old ids after `im-`: patient `im-s1` in the shared record is `s1` in `dept.js` (their request is the one with that `patientId`). A few of yours were already in the hospital under another id, so match on hospital number too. For a new request use the shared request id.
- Build `PT` from `TH.requests({ dept: "imaging" })`, keeping your extra fields (protocol, room, what the patient answers) by old id. A new request has none of them, so each needs a sensible empty state.
- Your pages save through `putpart` and `scanstore`. Don't change them. Listen for the saved state changing: wrap `putparts` once, compare the item's state before and after, and emit `request.accepted`, `request.scheduled`, `request.started`, `result.released`, `result.amended` or `call.phoned`.
- Checks before a scan, contrast and vetting are yours. Keep them in your own record; write what others need into the report or a note.
- The desk's clock (`rr-t0`) starts at 10:40. Make `now()` return `TH.time(TH.now())`.
- "Start the day again" must clear your keys too: `TH.on("reset", () => …)`.

## Laboratory and Pharmacy desks (React)

- Load `core/react.js` before your bundle. It holds React and ReactDOM 18.3.1 in one local file, so the page needs nothing from outside. Remove the two `cdnjs` script tags. Your build already treats React as `window.React`.
- Load the record, cast, desks and kit before your bundle, and declare `declare const TH: any, Kit: any;` once.
- Copy `useTH` from the example. **Return data you worked out from the record, not the record itself**, and keep your components as they are by mapping to your own types (`toSpec` in the example).
- Your `seed()` functions become "read from the record" for patients, requests, samples and prescriptions. Things only your desk has (equipment, quality checks, main store) keep their seed and `useState`.
- Actions that others must hear emit an event instead of calling `setState`; the hook redraws.
- Commit the built page and bundle into your desk's folder, with a `README.md` that says how to build it again. The hospital itself has no build step.

## So the six walks can follow a patient through your desk

`checks/walks.js` presses real buttons. Mark yours:

- a button that records something: `data-do="rx.dispensed" data-patient="<patient id>"` (and `data-key` if there are several of the same kind; the keys the walks use are `lab` and `imaging` for requests, and the part of the checklist for surgery)
- a button or row that opens a patient: `data-open="<patient id>"`
- the button that sends a form: `data-submit`, inside a `<dialog>`, a `<form>` or an element with `data-form`
- fields: a `name` that matches the event's field in `contract.md`, and `data-need="1"` if it must be filled
- a refusal shown on the page: `role="alert"`

`Kit.act`, `Kit.form` and everything in `forms.js` do this already. Page ids in the walks (`#work`, `#board`, `#inbox`…) are in `desks.js`; if yours has another name, tell Hospital core, don't change the file.

## Before you hand in

1. `node core/checks/health.js --desk <yours>` shows nothing wrong.
2. `node core/checks/rules.js --desk <yours>` shows nothing wrong, or you explain why in your README.
3. `node core/checks/walks.js` gets as far as before, or further.
4. Your branch changes only your desk's folder. Anything you need in `core/` is a message to Hospital core.
