/**
 * What the real Medicines and supplies grid knows about a line (lib/pharmacy/derive/medicines.ts, `Line`), for the
 * demo's nine lines. Names are real generics; there is no strength, no dose and no reference range anywhere. Pack
 * sizes, prices, costs, use and top-up levels are invented demo figures, money in UGX per issue unit.
 * The derived figures (status per place, cover, checks, waste before expiry) follow the real derive rules.
 */
import type { Batch, PlaceId, Ven } from "./pharmacy-data";

export type ItemType = "medicine" | "health_supply";
export type Sale =
  | "controlled"
  | "prescription_only"
  | "pharmacy_only"
  | "over_the_counter"
  | "supply";
export type Flag = "cd" | "high" | "cold" | "freeze" | "sterile";

export interface MedInfo {
  route: string | null;
  unit: string;
  cls: string;
  group: string;
  sale: Sale;
  type: ItemType;
  flags: Flag[];
  packs: number[];
  loose: boolean;
  /** UGX per issue unit for cash payers; null = not set. */
  price: number | null;
  free: boolean;
  /** Last received cost, UGX per issue unit. */
  cost: number | null;
  /** Issued to patients, per day, over the last 90 days. */
  usePerDay: number;
  lastMovedDays: number;
  reviewedDays: number;
  brands: { name: string; maker: string }[];
  /** Top-up level per place; a place without one is not kept there. */
  levels: Partial<Record<PlaceId, number>>;
  /** On the national controlled list. */
  nationalControlled: boolean;
}

export const INFO: Record<string, MedInfo> = {
  a: {
    route: "Oral",
    unit: "tablet",
    cls: "Antimalarials",
    group: "Artemisinin combinations",
    sale: "prescription_only",
    type: "medicine",
    flags: [],
    packs: [24, 480],
    loose: false,
    price: 150,
    free: false,
    cost: 120,
    usePerDay: 60,
    lastMovedDays: 0,
    reviewedDays: 30,
    brands: [
      { name: "Brand A", maker: "Maker one" },
      { name: "Brand B", maker: "Maker two" },
    ],
    levels: { store: 3000, disp: 600, wardA: 200 },
    nationalControlled: false,
  },
  b: {
    route: "Oral",
    unit: "capsule",
    cls: "Gastrointestinal",
    group: "Proton pump inhibitors",
    sale: "prescription_only",
    type: "medicine",
    flags: [],
    packs: [28, 100],
    loose: true,
    price: 200,
    free: false,
    cost: 230,
    usePerDay: 8,
    lastMovedDays: 1,
    reviewedDays: 120,
    brands: [
      { name: "Brand C", maker: "Maker three" },
      { name: "Brand D", maker: "Maker one" },
      { name: "Brand E", maker: "Maker four" },
    ],
    levels: { store: 500, disp: 150, wardA: 60, wardB: 40 },
    nationalControlled: false,
  },
  c: {
    route: "Oral",
    unit: "bottle",
    cls: "Analgesics",
    group: "Non-opioid analgesics",
    sale: "over_the_counter",
    type: "medicine",
    flags: [],
    packs: [1],
    loose: false,
    price: 2500,
    free: false,
    cost: 1800,
    usePerDay: 4,
    lastMovedDays: 0,
    reviewedDays: 12,
    brands: [{ name: "Brand F", maker: "Maker two" }],
    levels: { store: 60, disp: 20, wardA: 10 },
    nationalControlled: false,
  },
  d: {
    route: "Injection",
    unit: "vial",
    cls: "Anti-infectives",
    group: "Aminoglycosides",
    sale: "prescription_only",
    type: "medicine",
    flags: ["sterile"],
    packs: [10],
    loose: true,
    price: 1200,
    free: false,
    cost: 900,
    usePerDay: 6,
    lastMovedDays: 0,
    reviewedDays: 40,
    brands: [],
    levels: { store: 150, disp: 40, wardB: 20 },
    nationalControlled: false,
  },
  e: {
    route: "Oral",
    unit: "tablet",
    cls: "Vitamins and minerals",
    group: "Vitamin B",
    sale: "over_the_counter",
    type: "medicine",
    flags: [],
    packs: [1000],
    loose: true,
    price: 20,
    free: false,
    cost: 15,
    usePerDay: 5,
    lastMovedDays: 3,
    reviewedDays: 60,
    brands: [],
    levels: { store: 600, disp: 100 },
    nationalControlled: false,
  },
  f: {
    route: "IV infusion",
    unit: "bag",
    cls: "Fluids and electrolytes",
    group: "Crystalloids",
    sale: "prescription_only",
    type: "medicine",
    flags: ["sterile"],
    packs: [20],
    loose: true,
    price: 3500,
    free: false,
    cost: 2800,
    usePerDay: 12,
    lastMovedDays: 6,
    reviewedDays: 20,
    brands: [],
    levels: { store: 200, disp: 20, wardA: 40, wardB: 30 },
    nationalControlled: false,
  },
  x: {
    route: "Injection",
    unit: "ampoule",
    cls: "Analgesics",
    group: "Opioid analgesics",
    sale: "controlled",
    type: "medicine",
    flags: ["cd", "high", "sterile"],
    packs: [10],
    loose: true,
    price: 4000,
    free: false,
    cost: 3000,
    usePerDay: 1.5,
    lastMovedDays: 1,
    reviewedDays: 15,
    brands: [],
    levels: { store: 50, disp: 10, wardA: 4 },
    nationalControlled: true,
  },
  y: {
    route: "Injection",
    unit: "ampoule",
    cls: "Analgesics",
    group: "Opioid analgesics",
    sale: "controlled",
    type: "medicine",
    flags: ["cd", "high", "sterile"],
    packs: [10],
    loose: true,
    price: null,
    free: false,
    cost: 2600,
    usePerDay: 0.3,
    lastMovedDays: 2,
    reviewedDays: 15,
    brands: [],
    levels: { wardA: 5 },
    nationalControlled: true,
  },
  g: {
    route: null,
    unit: "box",
    cls: "Health supplies",
    group: "Gloves",
    sale: "supply",
    type: "health_supply",
    flags: [],
    packs: [10],
    loose: true,
    price: 0,
    free: true,
    cost: 18000,
    usePerDay: 0.6,
    lastMovedDays: 4,
    reviewedDays: 95,
    brands: [{ name: "Brand G", maker: "Maker five" }],
    levels: { store: 40, wardA: 4, wardB: 4 },
    nationalControlled: false,
  },
};

export const FLAG_WORD: Record<Flag, string> = {
  cd: "CD",
  high: "High-risk",
  cold: "Cold chain",
  freeze: "Freeze-sensitive",
  sterile: "Sterile",
};
export const SALE_WORD: Record<Sale, string> = {
  controlled: "Controlled",
  prescription_only: "Prescription only",
  pharmacy_only: "Pharmacy only",
  over_the_counter: "Over the counter",
  supply: "Supply",
};
export const TYPE_WORD: Record<ItemType, string> = {
  medicine: "Medicine",
  health_supply: "Health supply",
};

/* ─── Derived, after lib/pharmacy/derive/medicines.ts ─────────────────────────────────────────────── */

export type PlaceStatus = "out" | "low" | "ok" | "over";
/** Low is below half the top-up level, as in the real grid. */
export const placeStatus = (have: number, level: number | undefined): PlaceStatus | null =>
  level == null
    ? null
    : have <= 0
      ? "out"
      : have < level / 2
        ? "low"
        : have > level
          ? "over"
          : "ok";
export const STATUS_WORD: Record<PlaceStatus, string> = {
  out: "Out",
  low: "Low",
  ok: "OK",
  over: "Over",
};

export interface Derived {
  have: number;
  byPlace: { place: PlaceId; have: number; level?: number; status: PlaceStatus | null }[];
  pct: number | null;
  cover: number | null;
  out: number;
  low: number;
  /** Days to the nearest expiry of a live batch with stock. */
  exp: number | null;
  /** Units that will expire before they are used, first expiry first out. */
  waste: number;
  checks: { text: string; severe: boolean }[];
}

const DAYS_PER_MONTH = 30;

export function derive(
  id: string,
  ven: Ven | null,
  batches: Batch[],
  i: MedInfo = INFO[id]!,
  local: string | null = null,
): Derived {
  const live = batches.filter((b) => b.med === id && !b.recalled);
  const places = new Set<PlaceId>([
    ...(Object.keys(i.levels) as PlaceId[]),
    ...live.map((b) => b.place),
  ]);
  const byPlace = [...places].map((place) => {
    const have = live.filter((b) => b.place === place).reduce((n, b) => n + b.units, 0);
    const level = i.levels[place];
    return { place, have, level, status: placeStatus(have, level) };
  });
  const have = byPlace.reduce((n, p) => n + p.have, 0);
  const levels = Object.values(i.levels).reduce((n, l) => n + (l ?? 0), 0);
  const held = live.filter((b) => b.units > 0);
  const exp = held.length ? Math.min(...held.map((b) => b.months * DAYS_PER_MONTH)) : null;
  /* Waste: batches in expiry order each meet the use until they expire; what is left over is lost. */
  let waste = 0;
  let used = 0;
  for (const b of [...held].sort((x, y) => x.months - y.months)) {
    const canUse = Math.max(0, i.usePerDay * b.months * DAYS_PER_MONTH - used);
    const take = Math.min(b.units, canUse);
    used += take;
    waste += b.units - take;
  }
  const checks: Derived["checks"] = [];
  if (!ven) checks.push({ text: "VEN class not set", severe: false });
  if (!Object.keys(i.levels).length)
    checks.push({ text: "No top-up level anywhere", severe: false });
  if (i.type === "medicine" && !i.free && i.price == null)
    checks.push({ text: "No cash price", severe: false });
  if (i.nationalControlled && !i.flags.includes("cd"))
    checks.push({ text: "On the national controlled list but not flagged", severe: true });
  if (i.price != null && i.cost != null && !i.free && i.price < i.cost)
    checks.push({ text: "Cash price is below the last cost", severe: true });
  if (waste > 0)
    checks.push({
      text: `${waste.toLocaleString("en-US")} ${i.unit}s will expire before use`,
      severe: true,
    });
  const storeLevel = i.levels.store;
  if (storeLevel && i.usePerDay > 0) {
    const days = storeLevel / i.usePerDay;
    if (days < 7 || days > 90)
      checks.push({
        text: `Store top-up covers ${Math.round(days)} days (aim 7 to 90)`,
        severe: false,
      });
  }
  for (const [p, l] of Object.entries(i.levels))
    if (p !== "store" && storeLevel != null && (l ?? 0) > storeLevel)
      checks.push({ text: "A ward level is above the store level", severe: false });
  if (i.free && i.price != null)
    checks.push({ text: "Marked free but still has a cash price", severe: false });
  if (local)
    checks.push({ text: `Local line, not in the national catalogue: ${local}`, severe: false });
  if (i.lastMovedDays >= 90) checks.push({ text: "Not moved in 90 days", severe: false });
  if (i.reviewedDays > 90) checks.push({ text: "Review due", severe: false });
  return {
    have,
    byPlace,
    pct: levels ? Math.round((have / levels) * 100) : null,
    cover: i.usePerDay > 0 ? Math.floor(have / i.usePerDay) : null,
    out: byPlace.filter((p) => p.status === "out").length,
    low: byPlace.filter((p) => p.status === "low").length,
    exp,
    waste,
    checks,
  };
}

export const ugx = (n: number) => `UGX ${Math.round(n).toLocaleString("en-US")}`;

/** A few real generics from the national list, for "Add from the catalogue". No strength: the formulary holds it. */
export interface CatalogueEntry {
  name: string;
  form: string;
  route: string | null;
  unit: string;
  cls: string;
  group: string;
  type: ItemType;
  sale: Sale;
  flags: Flag[];
  nationalControlled?: boolean;
}
export const CATALOGUE: CatalogueEntry[] = [
  {
    name: "Amoxicillin",
    form: "capsule",
    route: "Oral",
    unit: "capsule",
    cls: "Anti-infectives",
    group: "Penicillins",
    type: "medicine",
    sale: "prescription_only",
    flags: [],
  },
  {
    name: "Ceftriaxone",
    form: "injection",
    route: "Injection",
    unit: "vial",
    cls: "Anti-infectives",
    group: "Cephalosporins",
    type: "medicine",
    sale: "prescription_only",
    flags: ["sterile"],
  },
  {
    name: "Metronidazole",
    form: "tablet",
    route: "Oral",
    unit: "tablet",
    cls: "Anti-infectives",
    group: "Nitroimidazoles",
    type: "medicine",
    sale: "prescription_only",
    flags: [],
  },
  {
    name: "Oxytocin",
    form: "injection",
    route: "Injection",
    unit: "ampoule",
    cls: "Obstetric",
    group: "Uterotonics",
    type: "medicine",
    sale: "prescription_only",
    flags: ["cold", "high"],
  },
  {
    name: "Insulin, soluble",
    form: "injection",
    route: "Injection",
    unit: "vial",
    cls: "Endocrine",
    group: "Insulins",
    type: "medicine",
    sale: "prescription_only",
    flags: ["cold", "freeze", "high"],
  },
  {
    name: "Metformin",
    form: "tablet",
    route: "Oral",
    unit: "tablet",
    cls: "Endocrine",
    group: "Biguanides",
    type: "medicine",
    sale: "prescription_only",
    flags: [],
  },
  {
    name: "Oral rehydration salts",
    form: "sachet",
    route: "Oral",
    unit: "sachet",
    cls: "Fluids",
    group: "Oral rehydration",
    type: "medicine",
    sale: "over_the_counter",
    flags: [],
  },
  {
    name: "Zinc sulphate",
    form: "dispersible tablet",
    route: "Oral",
    unit: "tablet",
    cls: "Vitamins and minerals",
    group: "Minerals",
    type: "medicine",
    sale: "pharmacy_only",
    flags: [],
  },
  {
    name: "Diazepam",
    form: "injection",
    route: "Injection",
    unit: "ampoule",
    cls: "Nervous system",
    group: "Benzodiazepines",
    type: "medicine",
    sale: "controlled",
    flags: ["cd", "sterile"],
    nationalControlled: true,
  },
  {
    name: "Ringer's lactate",
    form: "infusion",
    route: "IV infusion",
    unit: "bag",
    cls: "Fluids",
    group: "IV infusion",
    type: "medicine",
    sale: "prescription_only",
    flags: ["sterile"],
  },
  {
    name: "Cannula, IV",
    form: "device",
    route: null,
    unit: "piece",
    cls: "Health supplies",
    group: "IV access",
    type: "health_supply",
    sale: "supply",
    flags: ["sterile"],
  },
  {
    name: "Syringe, 5 mL",
    form: "device",
    route: null,
    unit: "piece",
    cls: "Health supplies",
    group: "Syringes and needles",
    type: "health_supply",
    sale: "supply",
    flags: ["sterile"],
  },
];

/** A new line starts with nothing set: no level, no price, no pack, so its checks say what to fill in. */
export function blankInfo(
  e: Pick<CatalogueEntry, "route" | "unit" | "cls" | "group" | "type" | "sale" | "flags"> & {
    nationalControlled?: boolean;
  },
): MedInfo {
  return {
    route: e.route,
    unit: e.unit,
    cls: e.cls,
    group: e.group,
    sale: e.sale,
    type: e.type,
    flags: e.flags,
    packs: [],
    loose: true,
    price: null,
    free: false,
    cost: null,
    usePerDay: 0,
    lastMovedDays: 0,
    reviewedDays: 0,
    brands: [],
    levels: {},
    nationalControlled: !!e.nationalControlled,
  };
}
