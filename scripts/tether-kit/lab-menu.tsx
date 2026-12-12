/**
 * The test menu (the lab canvas's test-menu artboards): whole tests by section, each with the results that come
 * with it, where it is done (in-house, referred, not offered), its hours, the lab's own stated turnaround and its
 * partner; start from the hospital's level to load a full menu in one step; add tests by name, short name or a
 * result inside them; a test's detail; and the hospital's profiles (several tests, one order). Sections are the
 * catalogue's recommendation; a lab changes one only when it runs the test elsewhere. Editing is the lead's.
 * Everything comes from the catalogue proposal (sample, not signed); no range or limit is shown.
 */
import type { CatTest, Level, SectionKey } from "./lab-menu-catalogue";
import type { Hours, MenuEntry, Profile, Where } from "./lab-menu-data";
import { useState } from "react";
import {
  ChevronDownIcon,
  FlaskConicalIcon,
  LayersIcon,
  ListChecksIcon,
  SendIcon,
} from "lucide-react";

import {
  Button,
  Checkbox,
  ChoiceCards,
  Code,
  cx,
  FOCUS,
  ICON,
  Input,
  NUM,
  SearchField,
  Segments,
  Tag,
} from "@/components/tether-kit";
import { ChipPick, Empty } from "./desk-fields";
import { FormDialog, PickField, Views } from "./desk-frame";
import { CARD, DialogCols, Figures, FilterChip, PeekHead, Related, Side } from "./desk-parts";
import { LEAD_ONLY, log, useLab } from "./lab-data";
import { CATALOGUE, LEVELS, SECTIONS } from "./lab-menu-catalogue";
import {
  cat,
  fromLevel,
  HOURS_WORD,
  LEVEL_WORD,
  levelCounts,
  sectionName,
  WHERE_WORD,
} from "./lab-menu-data";
import { byLine, Recorded } from "./lab-parts";

const FIRST = 5;
const sectionOf = (t: CatTest, e?: MenuEntry) => e?.section ?? t.section;
const resultsWord = (t: CatTest) =>
  `${t.results.length} result${t.results.length === 1 ? "" : "s"}`;
const tatWord = (e?: MenuEntry) =>
  !e?.tat
    ? "Not set"
    : Number(e.tat) >= 48
      ? `${Math.round(Number(e.tat) / 24)} days`
      : `${e.tat} h`;
/** Matches a test by its name, a short name or a result inside it. */
const matches = (t: CatTest, q: string) => {
  const k = q.trim().toLowerCase();
  return (
    !k ||
    t.name.toLowerCase().includes(k) ||
    t.short.some((x) => x.toLowerCase().includes(k)) ||
    t.results.some((r) => r[0].toLowerCase().includes(k))
  );
};

/* ─── One test, as a row ──────────────────────────────────────────────────────────────────────────── */

function TestRow({
  t,
  e,
  picked,
  onPick,
  open,
  onOpen,
}: {
  t: CatTest;
  e?: MenuEntry;
  picked: boolean;
  onPick: (on: boolean) => void;
  open: boolean;
  onOpen: () => void;
}) {
  const { s, mut, me, lead, setAsk } = useLab();
  const where: Where = e?.where ?? "off";
  const partner = s.partners.find((p) => p.id === e?.partner)?.name;
  const setWhere = (w: Where) =>
    mut((d) => {
      const cur = d.menu.entries[t.id];
      if (w === "off") delete d.menu.entries[t.id];
      else
        d.menu.entries[t.id] = {
          ...(cur ?? { tat: "", partner: "", hours: "" }),
          where: w,
          hours: w === "in" ? cur?.hours || "24h" : "",
        };
      log(d, me, "Set-up", "Changed where a test is done", `${t.name} · ${WHERE_WORD[w]}`);
    });
  return (
    <li className="flex flex-col">
      <div className="grid grid-cols-[1.25rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 px-4 py-2.5 @4xl:grid-cols-[1.25rem_minmax(0,2.2fr)_minmax(0,1.2fr)_auto_5.5rem_4.5rem_minmax(0,1fr)] @4xl:items-center">
        <Checkbox
          label={<span className="sr-only">Select {t.name}</span>}
          checked={picked}
          onChange={(x) => onPick(x.target.checked)}
        />
        <span className="flex min-w-0 flex-col gap-0.5">
          <button
            type="button"
            onClick={() => setAsk({ kind: "menu_test", id: t.id })}
            className={cx(
              "text-ui text-tk-ink rounded-ctl text-left font-medium hover:underline",
              FOCUS,
            )}
          >
            {t.name}
          </button>
          <span className="text-cap text-tk-ink-3 flex flex-wrap items-center gap-x-1.5">
            {t.short.slice(0, 2).join(", ")}
            {t.short.length ? " · " : ""}
            <button
              type="button"
              aria-expanded={open}
              onClick={onOpen}
              className={cx(
                "rounded-ctl text-tk-ink-2 inline-flex items-center gap-0.5 underline-offset-2 hover:underline",
                FOCUS,
              )}
            >
              {resultsWord(t)}
              <ChevronDownIcon
                {...ICON}
                className={cx(
                  "ease-tk size-3 transition-transform duration-150 motion-reduce:transition-none",
                  open && "rotate-180",
                )}
              />
            </button>
            {t.restricted ? <Tag>Restricted</Tag> : null}
          </span>
        </span>
        <span className="text-cap text-tk-ink-2 col-start-2 @4xl:col-start-auto">
          {sectionName(sectionOf(t, e))}
          <span className="text-tk-ink-3 block">
            {e?.section ? `Changed from ${sectionName(t.section)}` : "Recommended"}
          </span>
        </span>
        <span className="col-start-2 @4xl:col-start-auto">
          {lead ? (
            <Segments<Where>
              label={`Where ${t.name} is done`}
              value={where}
              onChange={setWhere}
              options={(["in", "ref", "off"] as const).map((w) => ({
                value: w,
                label: WHERE_WORD[w],
              }))}
            />
          ) : (
            <Tag>{WHERE_WORD[where]}</Tag>
          )}
        </span>
        <span className={cx("text-cap text-tk-ink-2 col-start-2 @4xl:col-start-auto", NUM)}>
          <span className="text-tk-ink-3 @4xl:hidden">Hours </span>
          {where === "in" ? HOURS_WORD[e?.hours ?? ""] : "—"}
        </span>
        <span className={cx("text-cap text-tk-ink-2 col-start-2 @4xl:col-start-auto", NUM)}>
          <span className="text-tk-ink-3 @4xl:hidden">Turnaround </span>
          {where === "off" ? "—" : tatWord(e)}
        </span>
        <span className="text-cap col-start-2 @4xl:col-start-auto">
          {where === "off" ? (
            <span className="text-tk-ink-3">Not on the menu</span>
          ) : where === "ref" ? (
            <span className="text-tk-ink-2">{partner ?? "Partner not chosen"}</span>
          ) : e?.reagentOut ? (
            <Tag state="doing">Reagent out</Tag>
          ) : (
            <span className="text-tk-ink-2">Available</span>
          )}
        </span>
      </div>
      {open ? (
        <div className="bg-tk-sunk rounded-ctl mx-4 mb-2.5 flex flex-col gap-1.5 px-3 py-2">
          <span className="text-cap text-tk-ink-2">
            {t.results
              .slice(0, 18)
              .map((r) => r[0])
              .join(" · ")}
            {t.results.length > 18 ? ` · and ${t.results.length - 18} more` : ""}
          </span>
          <span className="text-cap text-tk-ink-3">
            These come with the test. Units, codes and ranges are set once in the test catalogue;
            none of them needs a section of its own.
          </span>
        </div>
      ) : null}
    </li>
  );
}

/* ─── The page ────────────────────────────────────────────────────────────────────────────────────── */

type Only = "" | Where | "changed";

export function MenuPage() {
  const { s, mut, me, lead, setAsk, view, setView } = useLab();
  const v = view("menu", "menu") as "menu" | "profiles";
  const [only, setOnly] = useState<Only>("");
  const [section, setSection] = useState<SectionKey | "">("");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [more, setMore] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [bulk, setBulk] = useState<{
    where: Where | "";
    hours: Hours | "";
    tat: string;
    partner: string;
  }>({
    where: "",
    hours: "",
    tat: "",
    partner: "",
  });
  const E = s.menu.entries;
  const on = CATALOGUE.filter((t) => E[t.id]);
  const inHouse = on.filter((t) => E[t.id]!.where === "in").length;
  const changed = on.filter((t) => E[t.id]!.section).length;
  const keep = (t: CatTest) => {
    const e = E[t.id];
    if (
      only === "off" ? !!e : only === "" ? !e : only === "changed" ? !e?.section : e?.where !== only
    )
      return false;
    return (!section || sectionOf(t, e) === section) && matches(t, q);
  };
  const list = CATALOGUE.filter(keep);
  const narrowed = !!q.trim() || !!only || !!section;
  const apply = () => {
    mut((d) => {
      for (const id of picked) {
        const cur = d.menu.entries[id];
        if (bulk.where === "off") {
          delete d.menu.entries[id];
          continue;
        }
        const next: MenuEntry = { ...(cur ?? { where: "in", hours: "24h", tat: "", partner: "" }) };
        if (bulk.where) next.where = bulk.where;
        if (bulk.hours && next.where === "in") next.hours = bulk.hours;
        if (bulk.tat.trim()) next.tat = bulk.tat.trim();
        if (bulk.partner) next.partner = bulk.partner;
        d.menu.entries[id] = next;
      }
      log(d, me, "Set-up", "Changed tests on the menu", `${picked.length} tests`);
    });
    setPicked([]);
    setBulk({ where: "", hours: "", tat: "", partner: "" });
  };
  const empty = on.length === 0;
  return (
    <>
      <Views
        label="Test menu views"
        value={v}
        onChange={(x) => setView("menu", x)}
        tabs={[
          { value: "menu", label: "Tests by section", count: on.length },
          { value: "profiles", label: "Hospital profiles", count: s.menu.profiles.length },
        ]}
      />
      {v === "profiles" ? (
        <Profiles />
      ) : empty ? (
        <div className={CARD}>
          <Empty
            title="No tests on your menu yet"
            why="Start from your level to get a full menu in one step, or add tests one at a time. Each test arrives with its section, specimen and tube already set."
            action={
              <span className="flex flex-wrap gap-1.5">
                <Button
                  size="s"
                  tone="primary"
                  disabledReason={lead ? undefined : LEAD_ONLY}
                  onClick={() => setAsk({ kind: "menu_start" })}
                >
                  Start from your level
                </Button>
                <Button
                  size="s"
                  disabledReason={lead ? undefined : LEAD_ONLY}
                  onClick={() => setAsk({ kind: "menu_add" })}
                >
                  Add tests
                </Button>
              </span>
            }
          />
        </div>
      ) : (
        <>
          <Figures
            cols={4}
            items={[
              {
                label: "Tests on your menu",
                value: on.length,
                note: s.menu.level
                  ? `Started from ${LEVEL_WORD[s.menu.level].toLowerCase()}`
                  : "Added one by one",
                icon: ListChecksIcon,
                open: () => setOnly(""),
                on: only === "",
              },
              {
                label: "In-house",
                value: inHouse,
                note: "Done on this hospital's benches",
                icon: FlaskConicalIcon,
                open: () => setOnly(only === "in" ? "" : "in"),
                on: only === "in",
              },
              {
                label: "Referred",
                value: on.length - inHouse,
                note: "Sent to a partner laboratory",
                icon: SendIcon,
                open: () => setOnly(only === "ref" ? "" : "ref"),
                on: only === "ref",
              },
              {
                label: "Changed sections",
                value: changed,
                note: "0 without a section · catalogue sections kept",
                icon: LayersIcon,
                open: () => setOnly(only === "changed" ? "" : "changed"),
                on: only === "changed",
              },
            ]}
          />
          <div className="flex flex-col gap-2">
            <SearchField
              label="Search tests"
              placeholder="Search by name, short name or a result inside the test"
              value={q}
              onChange={setQ}
              className="max-w-xl"
            />
            <div role="group" aria-label="Section" className="flex flex-wrap gap-1.5">
              <FilterChip
                label="All sections"
                n={on.length}
                on={!section}
                onClick={() => setSection("")}
              />
              {SECTIONS.map((x) => (
                <FilterChip
                  key={x.key}
                  label={x.name}
                  n={on.filter((t) => sectionOf(t, E[t.id]) === x.key).length}
                  on={section === x.key}
                  onClick={() => setSection(section === x.key ? "" : x.key)}
                />
              ))}
            </div>
            <div role="group" aria-label="Show" className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["", "On the menu"],
                  ["in", "In-house"],
                  ["ref", "Referred"],
                  ["off", "Not offered"],
                  ["changed", "Changed sections"],
                ] as const
              ).map(([k, label]) => (
                <FilterChip key={k} label={label} on={only === k} onClick={() => setOnly(k)} />
              ))}
              <span className="text-cap text-tk-ink-3">
                Sections come from the catalogue. Change one only if your lab runs the test
                elsewhere.
              </span>
            </div>
          </div>
          {picked.length ? (
            <div className={cx(CARD, "flex flex-wrap items-end gap-3 p-3")}>
              <span className="text-ui text-tk-ink self-center font-medium">
                {picked.length} selected
              </span>
              <div className="w-40">
                <PickField
                  label="Where"
                  value={bulk.where}
                  onChange={(w) => setBulk({ ...bulk, where: w })}
                  placeholder="Keep"
                  options={(["in", "ref", "off"] as const).map((w) => ({
                    value: w,
                    label: WHERE_WORD[w],
                  }))}
                />
              </div>
              <div className="w-40">
                <PickField
                  label="Hours"
                  value={bulk.hours}
                  onChange={(h) => setBulk({ ...bulk, hours: h })}
                  placeholder="Keep"
                  options={(["24h", "working", "monsat"] as const).map((h) => ({
                    value: h,
                    label: HOURS_WORD[h],
                  }))}
                />
              </div>
              <div className="flex w-36 flex-col gap-1">
                <span className="text-cap text-tk-ink-2 font-medium">Stated turnaround</span>
                <Input
                  aria-label="Stated turnaround, hours"
                  inputMode="numeric"
                  unit="h"
                  value={bulk.tat}
                  onChange={(x) => setBulk({ ...bulk, tat: x.target.value.replace(/\D/g, "") })}
                  className={NUM}
                />
              </div>
              <div className="w-56">
                <PickField
                  label="Referred to"
                  value={bulk.partner}
                  onChange={(p) => setBulk({ ...bulk, partner: p })}
                  placeholder="Keep"
                  options={s.partners.map((p) => ({ value: p.id, label: p.name }))}
                />
              </div>
              <span className="ml-auto flex gap-1.5">
                <Button size="s" tone="ghost" onClick={() => setPicked([])}>
                  Clear
                </Button>
                <Button
                  size="s"
                  tone="primary"
                  disabledReason={
                    !lead
                      ? LEAD_ONLY
                      : !bulk.where && !bulk.hours && !bulk.tat.trim() && !bulk.partner
                        ? "Choose what to change"
                        : undefined
                  }
                  onClick={apply}
                >
                  Apply
                </Button>
              </span>
            </div>
          ) : null}
          <div className={CARD}>
            <div className="text-cap text-tk-ink-3 bg-tk-sunk border-tk-line hidden grid-cols-[1.25rem_minmax(0,2.2fr)_minmax(0,1.2fr)_auto_5.5rem_4.5rem_minmax(0,1fr)] gap-x-3 border-b px-4 py-1.5 font-medium @4xl:grid">
              <span />
              <span>Test</span>
              <span>Section</span>
              <span className="w-[15.5rem]">Where</span>
              <span>Hours</span>
              <span>Turnaround</span>
              <span>Referred to, or now</span>
            </div>
            {list.length ? (
              SECTIONS.map((sec) => {
                const rows = list.filter((t) => sectionOf(t, E[t.id]) === sec.key);
                if (!rows.length) return null;
                const all = narrowed || more.includes(sec.key);
                const shown = all ? rows.slice(0, 60) : rows.slice(0, FIRST);
                const moved = rows.filter((t) => E[t.id]?.section === sec.key).length;
                return (
                  <section key={sec.key} aria-label={sec.name}>
                    <h3 className="text-cap text-tk-ink-3 border-tk-line m-0 flex flex-wrap items-baseline gap-x-2 border-b px-4 pt-3 pb-1.5 font-medium">
                      <span className="text-ui text-tk-ink font-semibold">{sec.name}</span>
                      <span className={NUM}>
                        {rows.length} {only === "off" ? "not offered" : "on your menu"}
                        {moved ? ` (${moved} moved here by your lab)` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPicked((p) => [...new Set([...p, ...rows.map((t) => t.id)])])
                        }
                        className={cx("text-tk-ink-2 rounded-ctl ml-auto hover:underline", FOCUS)}
                      >
                        Select the section
                      </button>
                    </h3>
                    <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                      {shown.map((t) => (
                        <TestRow
                          key={t.id}
                          t={t}
                          e={E[t.id]}
                          picked={picked.includes(t.id)}
                          onPick={(x) =>
                            setPicked((p) => (x ? [...p, t.id] : p.filter((y) => y !== t.id)))
                          }
                          open={open === t.id}
                          onOpen={() => setOpen(open === t.id ? null : t.id)}
                        />
                      ))}
                    </ul>
                    {rows.length > shown.length ? (
                      <button
                        type="button"
                        onClick={() => setMore([...more, sec.key])}
                        className={cx(
                          "text-cap text-tk-ink-2 border-tk-line hover:bg-tk-hover w-full border-t px-4 py-2 text-left",
                          FOCUS,
                        )}
                      >
                        and {rows.length - shown.length} more in {sec.name}
                      </button>
                    ) : null}
                  </section>
                );
              })
            ) : (
              <Empty
                title="No test matches"
                why="Search finds a test by its name, a short name such as FBC, or a result inside it such as ferritin. Tests not on the menu are under Not offered, or add them from the catalogue."
                action={
                  <Button
                    size="s"
                    disabledReason={lead ? undefined : LEAD_ONLY}
                    onClick={() => setAsk({ kind: "menu_add", q })}
                  >
                    Search the catalogue
                  </Button>
                }
              />
            )}
          </div>
        </>
      )}
    </>
  );
}

/* ─── Profiles ────────────────────────────────────────────────────────────────────────────────────── */

function Profiles() {
  const { s, lead, setAsk } = useLab();
  return (
    <>
      <span className="flex flex-wrap items-center gap-2">
        <span className="text-cap text-tk-ink-3 flex-1">
          A profile orders several catalogue tests at once. Each test keeps its own section, results
          and restricted class.
        </span>
        <Button
          size="s"
          disabledReason={lead ? undefined : LEAD_ONLY}
          onClick={() => setAsk({ kind: "menu_profile" })}
        >
          New profile
        </Button>
      </span>
      {s.menu.profiles.length ? (
        <div className="grid items-start gap-3 @3xl:grid-cols-2">
          {s.menu.profiles.map((p) => (
            <section key={p.id} aria-label={p.name} className={cx(CARD, "flex flex-col")}>
              <span className="border-tk-line flex flex-wrap items-baseline gap-2 border-b px-4 py-2.5">
                <h3 className="text-ui text-tk-ink m-0 font-semibold">{p.name}</h3>
                <span className={cx("text-cap text-tk-ink-3", NUM)}>{p.tests.length} tests</span>
                <Button
                  size="s"
                  tone="ghost"
                  disabledReason={lead ? undefined : LEAD_ONLY}
                  aria-label={`Edit ${p.name}`}
                  onClick={() => setAsk({ kind: "menu_profile", id: p.id })}
                >
                  Edit
                </Button>
              </span>
              <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                {p.tests.map((id) => {
                  const t = cat(id);
                  const e = s.menu.entries[id];
                  return (
                    <li
                      key={id}
                      className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 px-4 py-1.5"
                    >
                      <span className="text-ui text-tk-ink min-w-0 flex-1">{t.name}</span>
                      {t.restricted ? <Tag>Restricted</Tag> : null}
                      {!e ? <Tag state="doing">Not on the menu</Tag> : null}
                      <span className="text-cap text-tk-ink-3">
                        {sectionName(sectionOf(t, e))} · {resultsWord(t)}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <span className="text-cap text-tk-ink-3 px-4 py-2">{p.note}</span>
            </section>
          ))}
        </div>
      ) : (
        <div className={CARD}>
          <Empty
            title="No profile yet"
            why="A profile lets doctors order several tests as one line, such as an antenatal first visit. Only tests on your menu can be in a profile."
          />
        </div>
      )}
    </>
  );
}

/* ─── Dialogs ─────────────────────────────────────────────────────────────────────────────────────── */

function DetailDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const t = cat(id);
  const cur = s.menu.entries[id];
  const [where, setWhere] = useState<Where>(cur?.where ?? "in");
  const [section, setSection] = useState<SectionKey>(cur?.section ?? t.section);
  const [hours, setHours] = useState<Hours>(cur?.hours || "24h");
  const [tat, setTat] = useState(cur?.tat ?? "");
  const [partner, setPartner] = useState(cur?.partner ?? "");
  const save = () => {
    mut((d) => {
      if (where === "off") delete d.menu.entries[id];
      else
        d.menu.entries[id] = {
          where,
          section: section === t.section ? undefined : section,
          hours: where === "in" ? hours : "",
          tat: tat.trim(),
          partner,
          reagentOut: cur?.reagentOut,
        };
      log(d, me, "Set-up", "Changed a test on the menu", `${t.name} · ${WHERE_WORD[where]}`);
    });
    say(`${t.name} saved.`);
    onClose();
  };
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={t.name}
      description={`${sectionName(t.section)} · ${cur ? "on your menu" : "not on your menu"} · ${t.short.join(", ") || "no short name"}`}
      submit="Save"
      missing={
        !lead
          ? LEAD_ONLY
          : where === "ref" && !partner
            ? "Choose the partner it is referred to"
            : undefined
      }
      onSubmit={save}
      extra={
        cur ? (
          <Button
            tone="ghost"
            disabledReason={lead ? undefined : LEAD_ONLY}
            onClick={() => {
              mut((d) => {
                delete d.menu.entries[id];
                log(d, me, "Set-up", "Removed a test from the menu", t.name);
              });
              say(`${t.name} removed from the menu.`);
              onClose();
            }}
          >
            Remove from the menu
          </Button>
        ) : undefined
      }
    >
      <DialogCols
        asideLabel="What comes with the test"
        aside={
          <>
            <Side label="Specimen and tube">
              <span className="text-ui text-tk-ink">{t.specimen}</span>
              <span className="text-cap text-tk-ink-3">
                {t.tube || "Tube not named in the catalogue"}
              </span>
              {t.code ? (
                <span className="text-cap text-tk-ink-3">
                  Order code <Code>{t.code}</Code> (LOINC)
                </span>
              ) : null}
            </Side>
            <Side label={`Comes with the test · ${resultsWord(t)}`}>
              <ul className="divide-tk-line border-tk-line m-0 flex max-h-72 list-none flex-col divide-y overflow-y-auto border-y p-0">
                {t.results.map(([name, unit, code]) => (
                  <li key={name} className="text-cap flex items-baseline gap-2 py-1">
                    <span className="text-tk-ink min-w-0 flex-1">{name}</span>
                    <span className="text-tk-ink-3">{unit || "No unit"}</span>
                    <span className={cx("text-tk-ink-3 w-16 text-right", NUM)}>
                      {code || "No code"}
                    </span>
                  </li>
                ))}
              </ul>
              <span className="text-cap text-tk-ink-3">
                Results, units and codes belong to the catalogue and are the same at every hospital.
                Ranges are set by your lab lead in Ranges and cut-offs.
              </span>
            </Side>
          </>
        }
      >
        <ChipPick
          label="Where"
          value={where}
          onChange={setWhere}
          options={(["in", "ref", "off"] as const).map((w) => ({ value: w, label: WHERE_WORD[w] }))}
        />
        <PickField
          label="Section"
          hint="Routes the test to that bench on the worklist. Change it only if your lab runs it elsewhere."
          value={section}
          onChange={setSection}
          options={SECTIONS.map((x) => ({
            value: x.key,
            label: x.key === t.section ? `${x.name} (recommended)` : x.name,
          }))}
        />
        {where === "in" ? (
          <ChipPick
            label="Hours"
            value={hours}
            onChange={setHours}
            options={(["24h", "working", "monsat", "custom"] as const).map((h) => ({
              value: h,
              label: HOURS_WORD[h],
            }))}
          />
        ) : null}
        {where !== "off" ? (
          <div className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-2 font-medium">Stated turnaround</span>
            <Input
              aria-label="Stated turnaround, hours"
              inputMode="numeric"
              unit="hours"
              value={tat}
              onChange={(x) => setTat(x.target.value.replace(/\D/g, ""))}
              className={cx("w-36", NUM)}
            />
            <span className="text-cap text-tk-ink-3">
              Your lab&rsquo;s own figure for doctors. Not a clinical target. Empty until you set
              it.
            </span>
          </div>
        ) : null}
        {where !== "off" ? (
          <PickField
            label={where === "ref" ? "Referred to" : "When it is down, refer to"}
            value={partner}
            onChange={setPartner}
            placeholder="Choose a partner"
            options={s.partners.map((p) => ({ value: p.id, label: p.name }))}
          />
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

function StartDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const [level, setLevel] = useState<Level | "">(s.menu.level ?? "RRH");
  const [hours, setHours] = useState<Hours>("24h");
  const levels = LEVELS.filter((l) => l !== "Reference" && l !== "HC II");
  const next = level ? fromLevel(level, hours === "custom" ? "" : hours) : {};
  const n = Object.keys(next).length;
  const had = Object.keys(s.menu.entries).length;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Start from your level"
      description="Every test arrives with its recommended section, specimen and tube, and where a hospital at your level usually does it. You change only what is different here."
      submit={n ? `Add ${n} tests` : "Add tests"}
      missing={!lead ? LEAD_ONLY : !level ? "Choose your level" : undefined}
      onSubmit={() => {
        mut((d) => {
          const keep = d.menu.entries;
          d.menu.entries = Object.fromEntries(
            Object.entries(next).map(([id, e]) => [id, keep[id] ? { ...e, ...keep[id] } : e]),
          );
          d.menu.level = level as Level;
          log(
            d,
            me,
            "Set-up",
            "Started the menu from a level",
            `${LEVEL_WORD[level as Level]} · ${n} tests`,
          );
        });
        say(`${n} tests on the menu, from ${LEVEL_WORD[level as Level].toLowerCase()}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What arrives"
        aside={
          <>
            <Side label="By section">
              <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
                {SECTIONS.map((sec) => {
                  const ts = CATALOGUE.filter((t) => t.section === sec.key && next[t.id]);
                  return (
                    <li key={sec.key} className="flex flex-col gap-0.5 py-1.5">
                      <span className="text-ui text-tk-ink flex justify-between gap-2">
                        {sec.name}
                        <span className={cx("text-cap text-tk-ink-2", NUM)}>
                          {ts.filter((t) => next[t.id]!.where === "in").length} in ·{" "}
                          {ts.filter((t) => next[t.id]!.where === "ref").length} referred
                        </span>
                      </span>
                      <span className="text-cap text-tk-ink-3">
                        {ts
                          .slice(0, 3)
                          .map((t) => t.name)
                          .join(", ") || "None at this level"}
                        {ts.length > 3 ? "…" : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Side>
            <Recorded
              head={level ? `${n} tests from ${LEVEL_WORD[level]}` : "No level chosen"}
              lines={[
                had
                  ? `Replaces the menu of ${had} tests; your changes to tests in both are kept`
                  : "Your first menu",
                "Stated turnaround starts empty: your lab's own figure, never a clinical target",
                "Referred tests: choose the partner per test later",
                byLine(me),
              ]}
            />
          </>
        }
      >
        <ChoiceCards<Level>
          label="Your level"
          value={level ? [level] : []}
          onChange={(x) => setLevel(x[0] ?? "")}
          options={levels.map((l) => {
            const c = levelCounts(l);
            return { value: l, title: LEVEL_WORD[l], note: `${c.in} in-house · ${c.ref} referred` };
          })}
        />
        <span className="text-cap text-tk-ink-3">
          From your hospital profile: regional referral hospital. Levels follow the national
          standard test menu as the catalogue proposal reads it (sample); a private laboratory
          chooses a level, then adjusts.
        </span>
        <ChipPick
          label="Hours for in-house tests"
          value={hours}
          onChange={setHours}
          options={[
            { value: "24h", label: "24 h" },
            { value: "working", label: "Working hours" },
            { value: "custom", label: "Set later" },
          ]}
          note="One choice for all; change any section afterwards."
        />
      </DialogCols>
    </FormDialog>
  );
}

function AddDialog({ q: first, onClose }: { q?: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const [q, setQ] = useState(first ?? "");
  const [section, setSection] = useState<SectionKey | "">("");
  const [added, setAdded] = useState<string[]>([]);
  const hits = CATALOGUE.filter(
    (t) => (!section || t.section === section) && q.trim() && matches(t, q),
  );
  const hitIds = new Set(hits.map((t) => t.id));
  const withThem = q.trim()
    ? [
        ...new Set(
          s.menu.profiles
            .filter((p) => p.tests.some((id) => hitIds.has(id)))
            .flatMap((p) => p.tests),
        ),
      ]
        .filter((id) => !hitIds.has(id))
        .slice(0, 4)
        .map(cat)
    : [];
  const add = (t: CatTest) => {
    mut((d) => {
      d.menu.entries[t.id] = {
        where: t.route === "in" ? "in" : "ref",
        hours: t.route === "in" ? "24h" : "",
        tat: "",
        partner: "",
      };
      log(d, me, "Set-up", "Added a test to the menu", t.name);
    });
    setAdded([...added, t.id]);
  };
  const row = (t: CatTest) => {
    const on = !!s.menu.entries[t.id];
    return (
      <li key={t.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-2">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-ui text-tk-ink font-medium">{t.name}</span>
          <span className="text-cap text-tk-ink-3">{t.short.slice(0, 3).join(", ")}</span>
          <span className="text-cap text-tk-ink-2">
            {resultsWord(t)}:{" "}
            {t.results
              .slice(0, 4)
              .map((r) => r[0])
              .join(", ")}
            {t.results.length > 4 ? "…" : ""}
          </span>
          <span className="text-cap text-tk-ink-3">
            {sectionName(t.section)} (recommended) · {t.specimen}
            {t.tube ? ` · ${t.tube}` : ""}
          </span>
        </span>
        {on ? (
          <Tag state="done">{added.includes(t.id) ? "Added" : "On your menu"}</Tag>
        ) : (
          <Button
            size="s"
            disabledReason={lead ? undefined : LEAD_ONLY}
            aria-label={`Add ${t.name}`}
            onClick={() => add(t)}
          >
            Add
          </Button>
        )}
      </li>
    );
  };
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Add tests"
      description={`${CATALOGUE.length} tests in the Tether catalogue (proposal, sample). Search by name, short name or a result inside the test.`}
      submit="Done"
      onSubmit={() => {
        if (added.length)
          say(
            `${added.length} test${added.length === 1 ? "" : "s"} added. Each took its recommended section.`,
          );
        onClose();
      }}
    >
      <SearchField
        label="Search the catalogue"
        placeholder="Complement, C3, FBC, ferritin…"
        value={q}
        onChange={setQ}
        autoFocus
      />
      <div role="group" aria-label="Section" className="flex flex-wrap gap-1.5">
        <FilterChip label="All sections" on={!section} onClick={() => setSection("")} />
        {SECTIONS.map((x) => (
          <FilterChip
            key={x.key}
            label={x.name}
            on={section === x.key}
            onClick={() => setSection(section === x.key ? "" : x.key)}
          />
        ))}
      </div>
      {q.trim() ? (
        hits.length ? (
          <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
            {hits.slice(0, 12).map(row)}
          </ul>
        ) : (
          <Empty
            title="Nothing in the catalogue matches"
            why="Try a short name such as LFT, or a result such as ALT."
          />
        )
      ) : (
        <span className="text-cap text-tk-ink-3">
          Type a few letters. A result finds its test: &ldquo;C3&rdquo; finds Complement C3 and C4.
        </span>
      )}
      {withThem.length ? (
        <div className="flex flex-col gap-1">
          <PeekHead>Often ordered with these</PeekHead>
          <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
            {withThem.map(row)}
          </ul>
        </div>
      ) : null}
      <span className="text-cap text-tk-ink-3 flex flex-wrap items-center gap-2">
        Not in the catalogue?
        <Button
          size="s"
          tone="ghost"
          onClick={() => {
            mut((d) =>
              log(
                d,
                me,
                "Set-up",
                "Asked for a test to be added to the catalogue",
                q.trim() || "No name given",
              ),
            );
            say("Asked for the test to be added. The catalogue team answers in Set-up (demo).");
          }}
        >
          Ask for a test to be added
        </Button>
        Added tests take their recommended section.
      </span>
    </FormDialog>
  );
}

function ProfileDialog({ id, onClose }: { id?: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const cur = s.menu.profiles.find((p) => p.id === id);
  const [name, setName] = useState(cur?.name ?? "");
  const [tests, setTests] = useState<string[]>(cur?.tests ?? []);
  const [q, setQ] = useState("");
  const onMenu = CATALOGUE.filter((t) => s.menu.entries[t.id]);
  const hits = onMenu.filter((t) => matches(t, q) && !tests.includes(t.id)).slice(0, 8);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={cur ? `Edit ${cur.name}` : "New profile"}
      description="Several tests, one order. Each keeps its own section, results and restricted class."
      submit="Save profile"
      missing={
        !lead
          ? LEAD_ONLY
          : name.trim().length < 3
            ? "Name the profile"
            : tests.length < 2
              ? "Add at least two tests"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const p: Profile = {
            id: cur?.id ?? `pf${d.seq + 1}`,
            name: name.trim(),
            tests,
            note: cur?.note ?? "Doctors see it as one line in ordering.",
          };
          d.seq += 1;
          d.menu.profiles = cur
            ? d.menu.profiles.map((x) => (x.id === cur.id ? p : x))
            : [...d.menu.profiles, p];
          log(
            d,
            me,
            "Set-up",
            cur ? "Changed a profile" : "Made a profile",
            `${p.name} · ${tests.length} tests`,
          );
        });
        say(`${name.trim()} saved.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="Tests in the profile"
        aside={
          <Side label={`In the profile · ${tests.length}`}>
            <Related
              rows={tests.map((tid) => ({
                key: tid,
                title: cat(tid).name,
                note: `${sectionName(sectionOf(cat(tid), s.menu.entries[tid]))} · ${resultsWord(cat(tid))}`,
                action: (
                  <Button
                    size="s"
                    tone="ghost"
                    aria-label={`Take out ${cat(tid).name}`}
                    onClick={() => setTests(tests.filter((x) => x !== tid))}
                  >
                    Take out
                  </Button>
                ),
              }))}
              empty="No test yet. Add them from the menu on the left."
            />
          </Side>
        }
      >
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">Name</span>
          <Input aria-label="Profile name" value={name} onChange={(x) => setName(x.target.value)} />
        </div>
        <SearchField
          label="Find a test on your menu"
          placeholder="Find a test on your menu"
          value={q}
          onChange={setQ}
        />
        <Related
          rows={hits.map((t) => ({
            key: t.id,
            title: t.name,
            note: `${sectionName(sectionOf(t, s.menu.entries[t.id]))} · ${resultsWord(t)}`,
            action: (
              <Button
                size="s"
                aria-label={`Add ${t.name}`}
                onClick={() => setTests([...tests, t.id])}
              >
                Add
              </Button>
            ),
          }))}
          empty={
            q.trim()
              ? "No test on your menu matches. Tests not on your menu cannot be added to a profile."
              : "Type to find a test."
          }
        />
      </DialogCols>
    </FormDialog>
  );
}

export function MenuDialogs() {
  const { ask, setAsk } = useLab();
  const close = () => setAsk(null);
  if (ask?.kind === "menu_test") return <DetailDialog id={ask.id} onClose={close} />;
  if (ask?.kind === "menu_start") return <StartDialog onClose={close} />;
  if (ask?.kind === "menu_add") return <AddDialog q={ask.q} onClose={close} />;
  if (ask?.kind === "menu_profile") return <ProfileDialog id={ask.id} onClose={close} />;
  return null;
}

/* ─── Set up tests, not results (folded into Set-up) ──────────────────────────────────────────────── */

export function MenuWhy() {
  const rrh = fromLevel("RRH", "24h");
  const results = CATALOGUE.reduce((n, t) => n + t.results.length, 0);
  return (
    <div className="flex flex-col gap-3">
      <span className="text-ui text-tk-ink-2 max-w-prose">
        A results list asks for a section, a place, hours and a turnaround for every result: a full
        blood count alone would be {cat("fbc").results.length} rows. The menu lists what doctors
        order instead. Each test comes from the catalogue with its section, specimen, tube and codes
        already attached.
      </span>
      <div className="grid gap-3 @2xl:grid-cols-2">
        <div className="bg-tk-sunk rounded-ctl flex flex-col gap-1 px-3 py-2">
          <span className="text-ui text-tk-ink font-medium">One row per result</span>
          <span className="text-cap text-tk-ink-2">
            Every code on its own, each needing a section. Easy to miss a test that has no single
            code, such as complement C3 and C4.
          </span>
        </div>
        <div className="bg-tk-sunk rounded-ctl flex flex-col gap-1 px-3 py-2">
          <span className="text-ui text-tk-ink font-medium">
            One row per test: {CATALOGUE.length} tests, {SECTIONS.length} sections
          </span>
          <span className="text-cap text-tk-ink-2">
            Start from your level adds {Object.keys(rrh).length} tests for a regional referral
            hospital in one step. {results} results sit inside those tests and never need a section
            of their own.
          </span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[30rem] border-collapse">
          <caption className="text-cap text-tk-ink-3 pb-1.5 text-left">
            The catalogue by section: tests, and in-house or referred at a regional referral
            hospital (proposal, sample)
          </caption>
          <thead>
            <tr className="text-cap text-tk-ink-3 border-tk-line border-b text-left">
              <th scope="col" className="py-1.5 pr-3 font-medium">
                Section
              </th>
              <th scope="col" className="px-3 py-1.5 text-right font-medium">
                Tests
              </th>
              <th scope="col" className="px-3 py-1.5 text-right font-medium">
                In-house
              </th>
              <th scope="col" className="px-3 py-1.5 text-right font-medium">
                Referred
              </th>
              <th scope="col" className="py-1.5 pl-3 font-medium">
                Examples
              </th>
            </tr>
          </thead>
          <tbody className="divide-tk-line divide-y">
            {SECTIONS.map((sec) => {
              const ts = CATALOGUE.filter((t) => t.section === sec.key);
              return (
                <tr key={sec.key} className="text-cap align-top">
                  <th scope="row" className="text-ui text-tk-ink py-1.5 pr-3 text-left font-medium">
                    {sec.name}
                  </th>
                  <td className={cx("text-tk-ink px-3 py-1.5 text-right", NUM)}>{ts.length}</td>
                  <td className={cx("text-tk-ink px-3 py-1.5 text-right", NUM)}>
                    {ts.filter((t) => rrh[t.id]?.where === "in").length}
                  </td>
                  <td className={cx("text-tk-ink px-3 py-1.5 text-right", NUM)}>
                    {ts.filter((t) => rrh[t.id]?.where === "ref").length}
                  </td>
                  <td className="text-tk-ink-3 py-1.5 pl-3">
                    {ts
                      .slice(0, 4)
                      .map((t) => t.name)
                      .join(", ")}
                    …
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
