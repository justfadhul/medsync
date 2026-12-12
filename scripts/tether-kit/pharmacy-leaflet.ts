/**
 * Patient leaflet text for the pharmacy preview: what goes home under "Side effects to watch for", "If a dose is
 * missed" and "How to store it". Drafted in plain words from standard patient information for each medicine. The
 * owner asked the prototype to treat it as signed; it is NOT CSO-signed and must be replaced by the signed leaflet
 * before any real use. No dose, range or limit is written here: amounts come from the prescription's regimen.
 */
export type LeafletTopic = "Side effects to watch for" | "If a dose is missed" | "How to store it";
export type Leaflet = Record<LeafletTopic, string>;

/** Marks every place this text shows. */
export const LEAFLET_MARK = "Leaflet text assumed signed for the prototype";

const WARD_MISSED =
  "A nurse gives this to you. If you think a dose has been missed, tell the nurse; do not ask for two at once.";
const WARD_STORE = "Kept and prepared by the ward. You do not need to store it.";

export const LEAFLET: Record<string, Leaflet> = {
  /* Artemether-lumefantrine */
  a: {
    "Side effects to watch for":
      "You may get a headache, dizziness, tiredness, loss of appetite, feeling sick, or aching joints and muscles. Come back at once if the fever returns, you cannot keep the tablets down, you get a rash or swelling, or you faint or feel your heart racing.",
    "If a dose is missed":
      "Take it as soon as you remember, then carry on at your usual times. Do not take two doses together. If you vomit within an hour of a dose, take that dose again. Finish every tablet, even when you feel better.",
    "How to store it":
      "Keep the tablets in the pack they came in, somewhere cool and dry, out of the sun and out of the reach of children.",
  },
  /* Omeprazole */
  b: {
    "Side effects to watch for":
      "You may get a headache, stomach pain, wind, diarrhoea, constipation or feel sick. Come back at once if you vomit blood, your stools are black or bloody, swallowing becomes hard, you lose weight without trying, or diarrhoea will not stop.",
    "If a dose is missed":
      "Take it as soon as you remember. If it is nearly time for the next dose, skip the missed one. Do not take two doses together.",
    "How to store it":
      "Keep the capsules in the pack they came in, dry and away from heat, out of the reach of children. Swallow them whole; do not crush or chew them.",
  },
  /* Paracetamol syrup, for a child */
  c: {
    "Side effects to watch for":
      "Side effects are uncommon at the dose on the label. Bring the child back at once if they get a rash, swelling of the face or lips, or trouble breathing. If they are given more than the label says, come back at once even if they seem well.",
    "If a dose is missed":
      "Give it when you remember if the child still has pain or fever, then space the next doses as the label says. Never give two doses together, and do not give any other medicine that contains paracetamol.",
    "How to store it":
      "Keep the bottle closed, somewhere cool, out of the sun and out of the sight and reach of children. Shake it before each dose and use the measure that came with it.",
  },
  /* Gentamicin injection */
  d: {
    "Side effects to watch for":
      "Tell the nurse or doctor at once if you hear ringing in your ears, your hearing changes, you feel dizzy or unsteady, you pass much less urine than usual, or you get a rash.",
    "If a dose is missed": WARD_MISSED,
    "How to store it": WARD_STORE,
  },
  /* Vitamin B complex */
  e: {
    "Side effects to watch for":
      "Your urine may turn bright yellow; this is harmless. Some people get a mild stomach upset. Stop and come back if you get a rash or swelling.",
    "If a dose is missed":
      "Skip the missed tablet and take the next one at your usual time. Do not take two together.",
    "How to store it":
      "Keep the tablets in their container, closed, somewhere cool and dry, out of the reach of children.",
  },
  /* Sodium chloride infusion */
  f: {
    "Side effects to watch for":
      "Tell the nurse if the drip site becomes painful, red or swollen, if you feel short of breath, or if your ankles or legs swell.",
    "If a dose is missed": WARD_MISSED,
    "How to store it": WARD_STORE,
  },
  /* Morphine injection */
  x: {
    "Side effects to watch for":
      "You may feel sleepy, dizzy or sick, become constipated, or itch. Tell the nurse at once, or ask someone to, if you become very drowsy or hard to wake, your breathing is slow or shallow, or you feel confused.",
    "If a dose is missed":
      "This is given when you need it, not at set times. Tell the nurse when your pain comes back; do not ask for an extra dose to catch up.",
    "How to store it": "Kept locked by the ward as a controlled medicine. You do not store it.",
  },
  /* Pethidine injection */
  y: {
    "Side effects to watch for":
      "You may feel sleepy, dizzy or sick, sweat, or become constipated. Tell the nurse at once, or ask someone to, if you become very drowsy or hard to wake, your breathing is slow or shallow, you feel confused, or you start shaking or twitching.",
    "If a dose is missed":
      "This is given when you need it, not at set times. Tell the nurse when your pain comes back; do not ask for an extra dose to catch up.",
    "How to store it": "Kept locked by the ward as a controlled medicine. You do not store it.",
  },
};
