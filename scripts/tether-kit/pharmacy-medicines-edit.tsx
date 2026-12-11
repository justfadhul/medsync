/**
 * Set-up › Medicines, the editing half of the grid (after the canvas "Pharmacy Set-up › Medicines": the catalogue
 * picker, a line added by hand, the edit dialog for class, VEN, handling, packs, levels and price, and the rules
 * that apply by handling flag). Rule wordings carry no clinical figure: gaps, temperatures and times are the
 * signed rules' and are not shown in this demo.
 */
import type { PlaceId, Ven } from "./pharmacy-data";
import type { CatalogueEntry, Flag, MedInfo } from "./pharmacy-med-info";
import type { Row } from "./pharmacy-medicines";
import { useState } from "react";

import {
  Button,
  Checkbox,
  cx,
  FOCUS,
  Label,
  NUM,
  SearchField,
  Switch,
} from "@/components/tether-kit";
import { FormDialog, PickField, TextField } from "./desk-frame";
import { PLACES } from "./pharmacy-data";
import { CATALOGUE, FLAG_WORD, SALE_WORD, TYPE_WORD } from "./pharmacy-med-info";

export const CLASSES = [
  "Analgesics",
  "Anti-infectives",
  "Antimalarials",
  "Endocrine",
  "Fluids",
  "Gastrointestinal",
  "Nervous system",
  "Obstetric",
  "Vitamins",
  "Vitamins and minerals",
  "Health supplies",
] as const;

export const FLAG_HINT: Record<Flag, string> = {
  cd: "A register at every place that holds it; every movement out needs a witness on duty.",
  high: "Counted blind at every shift handover with the controlled medicines.",
  cold: "Listed in the fridge it is kept in; an excursion asks what was done with it.",
  freeze: "A freeze excursion asks for a shake test before use.",
  sterile: "Packaging checked at receipt and before use; single use.",
};

export interface RuleSet {
  id: string;
  scope: string;
  flag?: Flag;
  rules: string[];
}
export const RULESETS: RuleSet[] = [
  {
    id: "all",
    scope: "Every medicine",
    rules: [
      "An expiry warning shows ahead of the date",
      "Low when below half the top-up level",
      "Orders cover the supplier's cycle plus a buffer",
      "Over budget: trim Necessary, then Essential, never Vital",
    ],
  },
  {
    id: "cd",
    scope: "Controlled",
    flag: "cd",
    rules: [
      "A register at every place that holds it",
      "Every dose or issue needs a witness on duty",
      "A minimum gap between doses, from the signed rule",
      "The balance is checked at every handover",
    ],
  },
  {
    id: "high",
    scope: "High-risk",
    flag: "high",
    rules: ["Counted blind at every handover", "A count difference opens a case"],
  },
  {
    id: "cold",
    scope: "Cold chain",
    flag: "cold",
    rules: ["Kept in a listed fridge", "Out of range for long enough is an excursion"],
  },
  {
    id: "freeze",
    scope: "Freeze-sensitive",
    flag: "freeze",
    rules: ["Shake test before use after a freeze alarm"],
  },
  {
    id: "sterile",
    scope: "Sterile supplies",
    flag: "sterile",
    rules: [
      "Packaging checked at receipt and before use: a torn, wet or opened pack is rejected",
      "Single use: never re-sterilised or re-used",
    ],
  },
];

const KEPT = PLACES.filter((p) => p.live);
const LOCAL_WHY = [
  "Specialist request",
  "Donation",
  "Not yet on the national list",
  "Bought locally during a stock-out",
  "Other",
] as const;
const FORMS = ["tablet", "capsule", "syrup", "injection", "infusion", "cream", "device"] as const;
const UNIT_BY_FORM: Record<string, string> = {
  tablet: "tablet",
  capsule: "capsule",
  syrup: "bottle",
  injection: "vial",
  infusion: "bag",
  cream: "tube",
  device: "piece",
};
const ROUTES = ["Oral", "Injection", "IV infusion", "Topical", "None"] as const;

/* ─── Rules for a group of lines ────────────────────────────────────────────────────────────────────── */

export function RulesDialog({
  set,
  count,
  onShow,
  onClose,
}: {
  set: RuleSet | null;
  count: number;
  onShow: () => void;
  onClose: () => void;
}) {
  return (
    <FormDialog
      open={!!set}
      onClose={onClose}
      title={`Rules · ${set?.scope ?? ""}`}
      description="A change applies once the in-charge and a second signer sign. Rules are changed under Set-up, Rules."
      extra={
        set?.flag ? (
          <Button onClick={onShow}>
            Show the {count} {count === 1 ? "line" : "lines"}
          </Button>
        ) : undefined
      }
    >
      <ul className="border-tk-line rounded-panel divide-tk-line m-0 list-none divide-y border p-0">
        {(set?.rules ?? []).map((r) => (
          <li key={r} className="text-ui text-tk-ink px-4 py-2.5">
            {r}
          </li>
        ))}
      </ul>
      <p className="text-cap text-tk-ink-3 m-0">
        Gaps, temperatures and times belong to the signed rules and are not shown in this demo.
      </p>
    </FormDialog>
  );
}

/* ─── Add from the catalogue ────────────────────────────────────────────────────────────────────────── */

export function CatalogueDialog({
  open,
  stocked,
  onAdd,
  onLocal,
  onClose,
}: {
  open: boolean;
  /** Names already on the list. */
  stocked: string[];
  onAdd: (picked: CatalogueEntry[]) => void;
  onLocal: (e: CatalogueEntry, why: string) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [cls, setCls] = useState("");
  const [sale, setSale] = useState("");
  const [ticked, setTicked] = useState<string[]>([]);
  const [local, setLocal] = useState(false);
  const [name, setName] = useState("");
  const [form, setForm] = useState<string>("");
  const [route, setRoute] = useState<string>("");
  const [lcls, setLcls] = useState("");
  const [why, setWhy] = useState("");
  const term = q.trim().toLowerCase();
  const hits = CATALOGUE.filter(
    (c) =>
      (!term || c.name.toLowerCase().includes(term) || c.cls.toLowerCase().includes(term)) &&
      (!cls || c.cls === cls) &&
      (!sale || c.sale === sale),
  );
  const reset = () => {
    setQ("");
    setCls("");
    setSale("");
    setTicked([]);
    setLocal(false);
    setName("");
    setForm("");
    setRoute("");
    setLcls("");
    setWhy("");
  };
  const shut = () => {
    reset();
    onClose();
  };
  const dup = stocked.some((n) => n.toLowerCase() === name.trim().toLowerCase());
  if (local)
    return (
      <FormDialog
        open={open}
        onClose={shut}
        wide
        title="Add a medicine that isn't in a catalogue"
        description="It is marked as a local item. The in-charge confirms why it is stocked when they next review the list."
        submit="Add this medicine"
        extra={<Button onClick={() => setLocal(false)}>Back to the catalogue</Button>}
        missing={
          name.trim().length < 3
            ? "Give the generic name"
            : dup
              ? "A line with this name is already on the list"
              : !form
                ? "Choose its form"
                : !route
                  ? "Choose its route"
                  : !lcls
                    ? "Choose its class"
                    : !why
                      ? "Say why it is stocked"
                      : undefined
        }
        onSubmit={() => {
          onLocal(
            {
              name: name.trim(),
              form,
              route: route === "None" ? null : route,
              unit: UNIT_BY_FORM[form] ?? "piece",
              cls: lcls,
              group: "Local line",
              type: form === "device" ? "health_supply" : "medicine",
              sale: form === "device" ? "supply" : "prescription_only",
              flags: [],
            },
            why,
          );
          shut();
        }}
      >
        <div className="grid gap-3 @2xl:grid-cols-2">
          <TextField label="Generic name" value={name} onChange={setName} placeholder="Cefixime" />
          <PickField
            label="Form"
            value={form}
            onChange={setForm}
            placeholder="Choose"
            options={FORMS.map((x) => ({ value: x, label: x }))}
          />
          <PickField
            label="Route"
            value={route}
            onChange={setRoute}
            placeholder="Choose"
            options={ROUTES.map((x) => ({ value: x, label: x }))}
          />
          <PickField
            label="Therapeutic class"
            value={lcls}
            onChange={setLcls}
            placeholder="Choose"
            options={CLASSES.map((x) => ({ value: x, label: x }))}
          />
          <PickField
            label="Why it is stocked"
            value={why}
            onChange={setWhy}
            placeholder="Choose"
            options={LOCAL_WHY.map((x) => ({ value: x, label: x }))}
          />
        </div>
        <p className="text-ui text-tk-ink-2 bg-tk-sunk rounded-panel m-0 px-4 py-3">
          The new line: <b className="text-tk-ink font-semibold">{name.trim() || "Name"}</b>
          {form ? ` · ${form}` : ""}
          {route && route !== "None" ? ` · ${route}` : ""}
          {form ? ` · issued per ${UNIT_BY_FORM[form] ?? "piece"}` : ""}. Strength is not typed in
          this demo; pack sizes, levels and price are set on the line afterwards.
        </p>
      </FormDialog>
    );
  return (
    <FormDialog
      open={open}
      onClose={shut}
      wide
      title="Add from the catalogue"
      description="Generic name first. A different strength, form or route is its own line, with its own stock and price."
      submit={
        ticked.length
          ? `Add ${ticked.length} ${ticked.length === 1 ? "line" : "lines"}`
          : "Add lines"
      }
      missing={ticked.length ? undefined : "Tick at least one"}
      extra={<Button onClick={() => setLocal(true)}>Not in the catalogue? Add it yourself</Button>}
      onSubmit={() => {
        onAdd(CATALOGUE.filter((c) => ticked.includes(c.name)));
        shut();
      }}
    >
      <div className="flex flex-wrap items-end gap-2">
        <SearchField
          label="Find in the catalogue"
          value={q}
          onChange={setQ}
          placeholder="Generic name or class"
          className="w-full max-w-72"
        />
        <PickField
          label="Class"
          value={cls}
          onChange={setCls}
          placeholder="All classes"
          options={[...new Set(CATALOGUE.map((c) => c.cls))]
            .sort()
            .map((x) => ({ value: x, label: x }))}
        />
        <PickField
          label="Sale category"
          value={sale}
          onChange={setSale}
          placeholder="All"
          options={[...new Set(CATALOGUE.map((c) => c.sale))].map((x) => ({
            value: x,
            label: SALE_WORD[x],
          }))}
        />
      </div>
      <ul
        aria-label="Catalogue items"
        className="border-tk-line rounded-panel divide-tk-line m-0 max-h-80 list-none divide-y overflow-y-auto border p-0"
      >
        {hits.map((c) => {
          const have = stocked.includes(c.name);
          const on = ticked.includes(c.name);
          return (
            <li key={c.name}>
              <button
                type="button"
                aria-pressed={on}
                aria-disabled={have || undefined}
                onClick={() =>
                  have
                    ? undefined
                    : setTicked((t) => (on ? t.filter((x) => x !== c.name) : [...t, c.name]))
                }
                className={cx(
                  "flex w-full items-center gap-3 px-4 py-2.5 text-left",
                  have ? "cursor-not-allowed opacity-60" : "hover:bg-tk-hover",
                  on && "bg-tk-accent-tint",
                  FOCUS,
                )}
              >
                <input
                  type="checkbox"
                  tabIndex={-1}
                  readOnly
                  checked={on || have}
                  className="accent-tk-brand size-3.5"
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-ui text-tk-ink font-medium">{c.name}</span>
                  <span className="text-cap text-tk-ink-3">
                    {[c.form, c.route, c.cls, TYPE_WORD[c.type]].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="flex flex-wrap justify-end gap-1">
                  {c.flags.map((f) => (
                    <Label key={f} hue={f === "cd" ? "plum" : f === "high" ? "violet" : "slate"}>
                      {FLAG_WORD[f]}
                    </Label>
                  ))}
                  {have ? <span className="text-cap text-tk-ink-3">Already stocked</span> : null}
                </span>
              </button>
            </li>
          );
        })}
        {hits.length === 0 ? (
          <li className="text-ui text-tk-ink-3 px-4 py-6 text-center">
            Nothing in the catalogue matches. If you stock it anyway, add it yourself.
          </li>
        ) : null}
      </ul>
      <p className={cx("text-cap text-tk-ink-3 m-0", NUM)}>
        {ticked.length} ticked · a short demo catalogue of real generic names, with no strength
      </p>
    </FormDialog>
  );
}

/* ─── Edit one line ─────────────────────────────────────────────────────────────────────────────────── */

export interface LineEdit {
  ven: Ven | null;
  info: Partial<MedInfo>;
}
const PACKS = [1, 10, 20, 24, 28, 30, 100, 480, 1000];
const FLAGS: Flag[] = ["cd", "high", "cold", "freeze", "sterile"];

export function EditDialog({
  row,
  onSave,
  onClose,
}: {
  row: Row;
  onSave: (e: LineEdit) => void;
  onClose: () => void;
}) {
  const { m, i, d } = row;
  const [cls, setCls] = useState(i.cls);
  const [ven, setVen] = useState<Ven | null>(m.ven);
  const [flags, setFlags] = useState<Flag[]>(i.flags);
  const [packs, setPacks] = useState<number[]>(i.packs);
  const [loose, setLoose] = useState(i.loose);
  const [other, setOther] = useState("");
  const [levels, setLevels] = useState<Record<string, string>>(() =>
    Object.fromEntries(KEPT.map((p) => [p.id, i.levels[p.id]?.toString() ?? ""])),
  );
  const [free, setFree] = useState(i.free);
  const [price, setPrice] = useState(i.price?.toString() ?? "");
  const num = (v: string) => (v.trim() === "" ? null : Number(v));
  const bad = Object.values(levels).some((v) => v.trim() !== "" && !(Number(v) > 0));
  const badPrice = !free && price.trim() !== "" && !(Number(price) > 0);
  const store = num(levels.store ?? "");
  const wardAbove = KEPT.some(
    (p) => p.id !== "store" && store != null && (num(levels[p.id] ?? "") ?? 0) > store,
  );
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Edit ${m.name}`}
      description={`Counted in ${i.unit}s · ${row.local ? "added locally" : "from the catalogue"}. Saved changes are logged; the old values stay in the history.`}
      submit="Save changes"
      missing={
        bad
          ? "A level is a whole number above zero, or blank"
          : badPrice
            ? "The price is a number above zero"
            : undefined
      }
      onSubmit={() =>
        onSave({
          ven,
          info: {
            cls,
            flags,
            packs: [...packs].sort((a, b) => a - b),
            loose,
            free,
            price: free ? i.price : num(price),
            levels: Object.fromEntries(
              KEPT.filter((p) => num(levels[p.id] ?? "") != null).map((p) => [
                p.id,
                Number(levels[p.id]),
              ]),
            ) as Partial<Record<PlaceId, number>>,
          },
        })
      }
    >
      <div className="grid items-start gap-4 @2xl:grid-cols-2">
        <PickField
          label="Therapeutic class"
          value={cls}
          onChange={setCls}
          options={[...new Set([...CLASSES, i.cls])].map((x) => ({ value: x, label: x }))}
        />
        <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
          <legend className="text-cap text-tk-ink-2 mb-1.5 p-0 font-medium">VEN class</legend>
          <span
            role="radiogroup"
            aria-label="VEN class"
            className="border-tk-line rounded-ctl inline-flex w-fit border p-0.5"
          >
            {(["Vital", "Essential", "Necessary"] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={ven === v}
                onClick={() => setVen(v)}
                className={cx(
                  "text-ui rounded-mark px-3 py-1",
                  ven === v
                    ? "bg-tk-brand text-tk-on-brand font-medium"
                    : "text-tk-ink-2 hover:bg-tk-hover",
                  FOCUS,
                )}
              >
                {v}
              </button>
            ))}
          </span>
          <span className="text-cap text-tk-ink-3">Budget cuts never touch Vital.</span>
        </fieldset>
      </div>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="text-cap text-tk-ink-2 mb-1.5 p-0 font-medium">Handling</legend>
        <div className="grid gap-2 @2xl:grid-cols-2">
          {FLAGS.map((f) => {
            const locked = f === "cd" && i.nationalControlled;
            return (
              <div key={f} className="bg-tk-sunk rounded-panel px-3 py-2.5">
                <Checkbox
                  label={f === "cd" ? "Controlled" : FLAG_WORD[f]}
                  note={FLAG_HINT[f]}
                  disabledReason={
                    locked ? "On the national controlled list: locked on." : undefined
                  }
                  checked={flags.includes(f)}
                  onChange={(e) =>
                    setFlags((x) => (e.target.checked ? [...x, f] : x.filter((y) => y !== f)))
                  }
                />
              </div>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="text-cap text-tk-ink-2 mb-1.5 p-0 font-medium">
          Pack sizes it arrives in
        </legend>
        <div className="flex flex-wrap items-center gap-1.5">
          {[...new Set([...PACKS, ...packs])]
            .sort((a, b) => a - b)
            .map((p) => {
              const on = packs.includes(p);
              return (
                <button
                  key={p}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPacks((x) => (on ? x.filter((y) => y !== p) : [...x, p]))}
                  className={cx(
                    "text-ui rounded-ctl border px-2.5 py-1",
                    NUM,
                    on
                      ? "border-tk-accent-line bg-tk-accent-tint text-tk-ink font-medium"
                      : "border-tk-line text-tk-ink-2 hover:bg-tk-hover",
                    FOCUS,
                  )}
                >
                  {p}
                </button>
              );
            })}
          <button
            type="button"
            aria-pressed={loose}
            onClick={() => setLoose((x) => !x)}
            className={cx(
              "text-ui rounded-ctl border px-2.5 py-1",
              loose
                ? "border-tk-accent-line bg-tk-accent-tint text-tk-ink font-medium"
                : "border-tk-line text-tk-ink-2 hover:bg-tk-hover",
              FOCUS,
            )}
          >
            Loose
          </button>
          <input
            inputMode="numeric"
            aria-label="Other pack size"
            placeholder="Other size"
            value={other}
            onChange={(e) => setOther(e.target.value.replace(/\D/g, ""))}
            className={cx(
              "border-tk-line rounded-ctl text-ui bg-tk-surface text-tk-ink w-24 border px-2 py-1",
              FOCUS,
            )}
          />
          <Button
            size="s"
            disabledReason={Number(other) > 0 ? undefined : "Type a size first"}
            onClick={() => {
              setPacks((x) => [...new Set([...x, Number(other)])]);
              setOther("");
            }}
          >
            Add size
          </Button>
        </div>
      </fieldset>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="text-cap text-tk-ink-2 mb-1 p-0 font-medium">
          Stock level per place
        </legend>
        <span className="text-cap text-tk-ink-3">
          Top up to = full stock. Low below half. Blank = not kept there.
        </span>
        <div className="border-tk-line rounded-panel overflow-x-auto border">
          <table className="w-full border-collapse [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
            <thead className="bg-tk-sunk border-tk-line border-b">
              <tr>
                {["Place", "On hand now", "Top up to", "Low below"].map((h, n) => (
                  <th
                    key={h}
                    scope="col"
                    className={cx(
                      "text-cap text-tk-ink-3 px-3 py-2 font-medium",
                      n ? "text-right" : "text-left",
                    )}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {KEPT.map((p) => {
                const v = num(levels[p.id] ?? "");
                return (
                  <tr key={p.id} className="border-tk-line border-b last:border-b-0">
                    <th scope="row" className="text-ui text-tk-ink px-3 py-2 text-left font-medium">
                      {p.name}
                    </th>
                    <td className={cx("text-ui text-tk-ink-2 px-3 py-2 text-right", NUM)}>
                      {d.byPlace.find((x) => x.place === p.id)?.have ?? 0}
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      <input
                        inputMode="numeric"
                        aria-label={`Top-up level at ${p.name}, in ${i.unit}s`}
                        placeholder="Not kept"
                        value={levels[p.id] ?? ""}
                        onChange={(e) =>
                          setLevels((x) => ({ ...x, [p.id]: e.target.value.replace(/\D/g, "") }))
                        }
                        className={cx(
                          "border-tk-line rounded-ctl text-ui bg-tk-surface text-tk-ink w-24 border px-2 py-1 text-right",
                          NUM,
                          FOCUS,
                        )}
                      />
                    </td>
                    <td className={cx("text-ui text-tk-ink-3 px-3 py-2 text-right", NUM)}>
                      {v ? Math.ceil(v / 2) : "Not kept"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {wardAbove ? (
          <span className="text-cap text-tk-ink-2">
            A place&rsquo;s level is above the store&rsquo;s: it will show as a check.
          </span>
        ) : null}
      </fieldset>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="text-cap text-tk-ink-2 mb-1.5 p-0 font-medium">
          Price, charged per {i.unit} issued
        </legend>
        <div className="flex flex-wrap items-center gap-4">
          <Switch checked={free} onChange={setFree} label="Free for every payer" />
          {free ? null : (
            <label className="text-ui text-tk-ink-2 inline-flex items-center gap-2">
              UGX
              <input
                inputMode="numeric"
                aria-label={`Cash price in UGX per ${i.unit}`}
                placeholder="Not set"
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))}
                className={cx(
                  "border-tk-line rounded-ctl text-ui bg-tk-surface text-tk-ink w-28 border px-2 py-1 text-right",
                  NUM,
                  FOCUS,
                )}
              />
              per {i.unit}
            </label>
          )}
          {!free && i.cost != null && Number(price) > 0 && Number(price) < i.cost ? (
            <span className="text-cap text-tk-ink-2">
              Below the last cost: it will show as a check.
            </span>
          ) : null}
        </div>
      </fieldset>
    </FormDialog>
  );
}
