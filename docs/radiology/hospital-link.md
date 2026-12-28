# Imaging in the connected hospital

Written 2026-12-28 for the Hospital core session, from the prototype in `docs/radiology/prototype/` at commit 9772a19. Clinical content is **not CSO-signed** unless `signoffs.md` gives it a number.

## What worked in `dept.js`

1. **One file decides, every screen asks.** The rule for "does this stop the scan?" is one function (`pgstop`, `imstop`, `restop`). When each screen had its own copy, every review found a new way round it.
2. **Safety answers are a list that only grows.** A later "No" never erases an earlier "Yes". Both show, with who, when and where it was said. A decision names the answers it covers, so a new answer needs a new decision.
3. **Save one item, not the whole record.** `putparts(key, [[path, id, value, baseRev]])` writes all the named items or none. It refuses if an item has changed since it was read, and hands back the current one.
4. **Random revisions with a short history.** Each save gets a unique `rv` and keeps the last 12 in `rl`. A plain counter let two windows both write "revision 5" and neither noticed.
5. **Tests that must be able to fail.** The `*-never.js` files try thousands of orders of events and have a `BREAK=` mode that switches the rule off.

## What hurt

1. **Two windows saving in the same instant.** `localStorage` has no lock, so read, change, write can lose a save without any error. Our fix looks again after 120 and 600 ms (`putback`), and shows a notice if the save cannot be rejoined. An append-only log with one key per event would avoid most of this. `navigator.locks` is worth testing too, but we have not tried it.
2. **Deletes came back.** Another window took a deliberate removal for a lost save. We had to keep a marker for each removal (`gone`). Never delete: add a "cancelled" event.
3. **The clock.** `rr-t0` is when the day began and `rr-t1` is the last sign of life. The clock pauses after 30 minutes away. It stops at 23:59, so nothing can cross midnight. Times are saved as "10:40" with no date, so sorting needs a second real-time field. Save a full date and time from the start.
4. **Joining an unknown patient.** The hardest part by far. A join or a separation must not rewrite history. Every answer keeps the name it was given under, and go-aheads not yet used end at the join.
5. **Free text read as a safety answer.** Word lists always miss something. Send safety answers as fields. Free text may add a stop, never remove one.
6. **Staff matched by name.** Use a staff id and a role. We match names, which needed many extra checks.
7. **Seed patients kept apart from saved ones.** Checks had to look in both places. Put the seeds into the log as events on day one.

## What imaging needs to receive

**Request** (doctor desk, emergency, maternity, theatre, clinic)

- Patient id, visit id, where the patient is (ward and bed, or outpatient) and whether they can travel, with the reason and isolation if not.
- Who asked: staff id, role, and a phone number for day and night. A senior who must co-sign, if there is one.
- Exam code from imaging's list, side, clinical question, findings, how soon (Emergency, Immediate, Urgent, Routine) and why. What each priority means is not signed yet.
- Safety answers as fields, each with who, when and how it is known: pregnancy, test and last period; kidney result with unit and date; metformin; earlier contrast reaction; allergies; implants or metal; how awake and blood thinners for a head CT.
- Changes and cancellations as new events on the same request.

**Also**

- Patient registered, corrected, joined or separated, moved or discharged.
- An unknown patient's temporary number, estimated age and sex.
- Paid, waiting or waived, with the receipt number or the name of the person who waived it. Waiting for payment must not stop an emergency.
- Creatinine and pregnancy tests from the lab. Medicines and allergies from the record.
- The asker's answer to a question from radiology. "Seen" on a report, with who and when. A question about a report.
- Staff, roles, who is on call, prices and rooms, from admin.

## What imaging sends

| Event                                                     | Fields                                                                       | Goes to                                 |
| --------------------------------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------- |
| Request accepted, sent back with a question, or declined  | who, when, protocol or reason, exam changed from and to                      | the asker                               |
| Booked, moved, arrived, did not come                      | time, room                                                                   | the asker, ward, patient                |
| Ready for the patient                                     | room, preparation                                                            | ward nurse                              |
| Scan started, finished, incomplete or abandoned           | who, when, reason                                                            | the asker, ward                         |
| Contrast given, and any reaction                          | agent, amount, batch, who gave it, what happened                             | the patient's record, ward nurse        |
| Safety answer learned here (pregnancy, implant, reaction) | the answer, who said it, when                                                | the patient's record                    |
| Charge                                                    | exam, reason if none                                                         | cashier                                 |
| Preliminary report                                        | text, author, "not verified"                                                 | the asker                               |
| Final report                                              | text, answer to the question, who signed, flags (critical, cancer, addition) | the asker, patient's record             |
| Addendum, or report withdrawn                             | text or reason; it needs a new "seen"                                        | the asker, and anyone who saw the first |
| Critical finding call                                     | finding, who was told, read back, time, tries that failed                    | the asker, nurse in charge              |

## What we ask of the contract

1. A report belongs to the request id. It must reach the asker, and whoever has taken over the patient since. A critical finding must never wait for someone who has gone off duty.
2. "Seen" belongs to one version of a report. A withdrawn or changed report clears it.
3. Events carry patient id, visit id, staff id, full time and the desk that sent them. None is edited or deleted.
4. A join event names both ids. Each desk decides what it means for work in progress.
5. Imaging keeps its own record of what happens inside the department. The adapter turns shared events into our requests, and our results into shared events, using event ids so that nothing arrives twice.
