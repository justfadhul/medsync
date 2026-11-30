# Symptom pickers

The pieces the patient web (`app/patient/symptoms`), the phone and the desk share over the symptom catalogue (`supabase/functions/_shared/symptom-catalog`, v0.1, a draft awaiting the Clinical Safety Officer's sign-off). Set 8; after the references in `docs/tether-kit/research/symptoms.md`. The kit judges nothing: the catalogue's `classify` gives the tier, and every word comes from the catalogue or the screen.

- **SignTiles:** the audience's danger signs first and apart, as amber tiles with a warning mark; one column until two fit. On the picker each is a toggle (`aria-pressed`) that chooses the sign; on the home (`hrefOf`) each links into the picker. `srNote` reads the tier's words after each label ("Get help now"). `all` is the link to the full list.
- **AreaGrid:** the catalogue's areas as large tiles, an icon in a soft square over the area's name; two, three or four across by the space it is given (a container query). An area holding a choice keeps a ring and says "2 chosen".
- **SymptomList and SymptomRow:** an area's symptoms, opened in a centred dialog (never a side sheet), as large rows to tick: a round tick, the catalogue's words and helper line, and for a get-help-now symptom the one red here, a siren and "Emergency". A ticked row takes a ring, and its follow-up questions open under it.
- **FollowUp:** one of the catalogue's questions under a ticked symptom, its answers as large pills (real radios in a fieldset). The catalogue's rules decide what an answer means (an answer can raise the tier, never lower it).
- **ChosenTray:** hidden until the first choice; the count ("2 selected") opens the list of what you chose, each with a named remove button, beside the one way on (Continue).

The outcome is a `CareCard` in the tier's words: `now` (red) for get help now, `today` for be seen today, `routine` for book a visit, with "Because you chose:" and the catalogue's note.
