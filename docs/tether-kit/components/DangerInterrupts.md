# Danger interrupts

One set of parts for the six-plus danger screens (the reading check, "Something is wrong" in booking, the symptom danger strip, the phone's danger flows), over the one state machine in `packages/patient-core/danger-flow.ts` and the one rules file (Set 8). After the care cards of the NHS and HSE service manuals (three levels of urgency, only the emergency one red) and Apple's Emergency SOS (one deliberate call). Every threshold and word is the CSO's, drafts until signed (`content/patient-app/care.ts`); the kit decides nothing clinical.

- **DangerReading:** the reading that started it, announced at once: when it was seen, the number large with its unit, the engine's words as a critical StatusTag, and the headline in plain words.
- **SignsCheck:** the warning signs as large real checkboxes on a red tint, each with its words. Ticking any is the cue to open help in place (the flow's `warning_sign` event). The "none of these" action sits under the list.
- **CareCard:** what to do, by how soon. `now` (red, announced: "Get help now"), `today` (navy: "Call your nurse today"), `routine` (soft accent). A heading band with the level in words, then what to do and why, then the actions.
- **HelpActions:** one large red action to call for help now (a `tel:` link; one tap, never a timed auto-call), then calm rows (your nurse, share where I am), each with a note.
- **SelfCareStep and RecheckTimer:** a step at home from `nextStep()` ("Step 1 of 3", the instruction, one action) with the way to help always under it; the recheck wait as a real timer on the navy band (`timerText`), named in words, not read every second. No red here: the reading above already says it is serious.
- **CalmPanel:** when what was said points to self-harm, a calm grey panel in place of the red: no alarm, no vibration, no countdown, and someone to talk to.
