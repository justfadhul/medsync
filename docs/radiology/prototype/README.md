# Imaging desk: working prototype

A clickable radiology department desk. Every page is driven by one patient record, so work done on one screen shows on the others.

It is a prototype. It is not part of the app, and it is not for patient care.

## Open it

```bash
cd docs/radiology/prototype && python3 -m http.server 8000
```

Then open http://localhost:8000/index.html. The same desk is published privately at https://claude.ai/artifact/MDgctWY5iv5Z9ib31wAfgG.

**Demo → Session for radiologists** is a guided route: eight steps, 20 minutes, then eight questions to ask. Press **Start the day again** first.

**Desktop or mobile view:** the two small buttons in the top bar, or **View** in the menu on a phone. Mobile view on a computer keeps the window's height, so it is a check of the layout, not of a real phone.

## Files

| File             | What it holds                                                        |
| ---------------- | -------------------------------------------------------------------- |
| `index.html`     | The desk: 20 pages, the single-exam view and the Demo page           |
| `read.html`      | Reading room: viewer, reports, vetting, critical calls               |
| `scan.html`      | Rooms: checks before the scan, contrast, ultrasound worksheets       |
| `reception.html` | Check-in, payment, booking times and unknown patients                |
| `request.html`   | The requesting doctor's form                                         |
| `forms.html`     | Paper forms to print for power or network cuts                       |
| `dept.js`        | The shared patient record, who may open what, and the audit trail    |
| `shell.js`       | The menu and top bar around every working screen                     |
| `size.js`        | The desktop and mobile view switch, on every page                    |
| `series.js`      | The compressed images (about 5 MB)                                   |
| `tests/`         | Browser checks. Run `node tests/<name>.js` with Playwright installed |

These files are the source. Edit them directly; there is no build step. They are left out of Prettier and ESLint, so they stay the same as the published copy.

## Limits

- Everything is saved in the browser only. Changing who is signed in is a demo switch, not security.
- The patients, staff, histories and hospital are invented. The images are openly licensed, and are credited in the reading room.
- The images are compressed. Do not use them for diagnosis. New scans arrive without pictures; they can be reported from film, the scanner's screen, a CD or a phone photo.
- AI reviewers tested the desk as a radiologist and as a designer (22 Dec 2026), and their findings were worked through. No practising radiologist has checked it.
- The demo clock starts at 10:40 and pauses when the desk is left for more than half an hour.
- "Open elsewhere" on the worklist is a notice, not a lock.
- Clinical wording, critical findings and time frames, patient advice on fasting and medicines, the policy for internal scans, the contrast limits, the MRI questions, what each priority means, the new report headings and reporting without digital pictures are **not CSO-signed**.
- Not built: mammography, typing in final reports or papers from earlier days, a second room of the same kind, calculated pregnancy dates or weights.

## Before this is used for real patients

Written by the AI radiologist who reviewed the desk (23 Dec 2026).

1. The CSO signs the critical list, time frames, contrast and kidney rules, pregnancy rules, and who must be told and how soon.
2. The CSO decides who may authorise a scan over a positive or unclear pregnancy answer.
3. Real sign-in, so names and roles are proven, not typed or switched.
4. Records kept on a server with an audit nobody can edit, tested across different computers, power cuts and lost network.
5. Full-quality images on suitable screens, linked to the hospital's image store and patient register.
6. Practising radiologists and radiographers test it and approve the wording, reports and normal phrases.
7. A trial beside the paper system, with a safety log, a way to stop, and working paper forms for downtime.
8. Data protection, medical device and radiation rules checked in each country of use.
