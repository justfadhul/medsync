/**
 * The Tether Kit parts page: every part beyond the first cut, live and usable. Staff side only.
 * Sample data is labelled as sample; scores come from the product's NEWS2 engine; no dose or reference range is invented.
 */
import type {
  Activity,
  AllergyState,
  AuditEntry,
  BodyRegion,
  CheckIn,
  Diagnosis,
  Dob,
  DoseState,
  FluidHour,
  Health,
  IconMeaning,
  Problem,
  Result,
  Step,
  SyncState,
  Ternary,
  VitalEntry,
  WorkState,
} from "@/components/tether-kit";
import type { Acvpu, OxygenStatus } from "@/lib/triage/types";
import type { ReactNode } from "react";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  BellIcon,
  LayoutGridIcon,
  ListIcon,
  PlusIcon,
  PrinterIcon,
  SearchIcon,
  SettingsIcon,
} from "lucide-react";

import {
  ActionQueue,
  ActivityFeed,
  AllergyList,
  ApprovalItem,
  AppShell,
  AssignmentBoard,
  AuditTrail,
  Avatar,
  AvatarStack,
  Banner,
  BarChart,
  Board,
  BodyMap,
  BookingSlotPicker,
  Breadcrumb,
  Button,
  Card,
  CardHead,
  CheckInForm,
  ClinicCard,
  Code,
  CodeField,
  CodeStatus,
  Combobox,
  CommandPalette,
  ConfirmDialog,
  ConsciousnessInput,
  CountStepper,
  CriticalResult,
  cx,
  DataTable,
  DateField,
  DateOfBirthField,
  DiagnosisPicker,
  DiffText,
  Disclosure,
  DoseCell,
  DueClock,
  EMPTY_CHECK_IN,
  EncounterCard,
  ErrorState,
  Field,
  FileDrop,
  FilterBar,
  FlagTiles,
  FloatCard,
  FluidBalance,
  GroupedList,
  HandoverCard,
  Heatmap,
  IC,
  ICON,
  IconButton,
  Input,
  KeyValueGrid,
  Section as KitSection,
  Label,
  LineChart,
  Loading,
  MedicineList,
  Menu,
  Notice,
  NUM,
  NumberInput,
  ObsSetForm,
  OrderLine,
  PageHeader,
  Pager,
  PainScale,
  PatientActions,
  PatientRow,
  PatientSearch,
  PeopleStack,
  PersonChip,
  PhoneField,
  PinConfirm,
  Popover,
  ProblemList,
  QueueRow,
  RadioGroup,
  Rail,
  Receipt,
  ReportTile,
  RestrictedMask,
  ResultCompare,
  ResultPanel,
  RichText,
  RiskTag,
  RoleTag,
  RoomStatus,
  RosterGrid,
  RoundStrip,
  SavedViews,
  ScaleInput,
  ScoreBreakdown,
  ScoreChip,
  Segments,
  ShiftRibbon,
  SideLayout,
  SideNav,
  SignatureLine,
  Skeleton,
  SplitPane,
  StaffRow,
  Stepper,
  StockLine,
  SyncStatus,
  Tag,
  TaskItem,
  Textarea,
  TimeField,
  Timeline,
  ToastRegion,
  Toolbar,
  Tooltip,
  TrendChip,
  TriageTag,
  useToasts,
  VitalInput,
  WaitMeter,
  YesNoUnknown,
} from "@/components/tether-kit";
import { floorData, NEWS2_WORDS, news2Tone, obsData, scoreNews2 } from "./show-data";

const ic = "size-3.5";
const START = Date.now();
const iso = (offset: number) => new Date(START + offset * 864e5).toISOString().slice(0, 10);
const hhmm = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Everything you do on the page is said in a toast and kept in the activity feed at the bottom. */
const Say = createContext<(text: string) => void>(() => {});
const useSay = () => useContext(Say);

function Sec({
  id,
  title,
  lead,
  children,
}: {
  id: string;
  title: string;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="border-tk-line flex scroll-mt-16 flex-col gap-3 border-t pt-8">
      <h2 className="text-head text-tk-ink m-0 font-semibold">{title}</h2>
      {lead ? <p className="text-body text-tk-ink-2 m-0 max-w-2xl">{lead}</p> : null}
      {children}
    </section>
  );
}
function Ex({
  title,
  note,
  children,
  pad = true,
  wide,
}: {
  title: string;
  note?: string;
  children: ReactNode;
  pad?: boolean;
  wide?: boolean;
}) {
  return (
    <figure
      className={cx(
        "rounded-card border-tk-line @container m-0 min-w-0 border",
        wide && "lg:col-span-2",
      )}
    >
      <figcaption className="rounded-t-card border-tk-line bg-tk-sunk flex flex-wrap items-baseline gap-x-2 border-b px-3 py-1.5">
        <span className="text-ui text-tk-ink font-medium">{title}</span>
        {note ? <span className="text-cap text-tk-ink-3 w-full">{note}</span> : null}
      </figcaption>
      <div className={cx("rounded-b-card bg-tk-bg", pad && "p-3")}>{children}</div>
    </figure>
  );
}
const Grid = ({ children }: { children: ReactNode }) => (
  <div className="grid gap-3 lg:grid-cols-2">{children}</div>
);
const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2">{children}</div>
);
const Col = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col gap-3">{children}</div>
);
const Out = ({ children }: { children: ReactNode }) => (
  <p className="text-cap text-tk-ink-3 m-0">{children}</p>
);

/* ─── Foundations ───────────────────────────────────────────────────────────────────────────────────── */

function Foundations() {
  const say = useSay();
  const [picked, setPicked] = useState<IconMeaning>("allergy");
  return (
    <Grid>
      <Ex
        title="Icons by meaning"
        note="One icon per meaning. Press one to see how a screen asks for it."
      >
        <Col>
          <div className="flex flex-wrap gap-1">
            {(Object.keys(IC) as IconMeaning[]).map((k) => {
              const I = IC[k];
              return (
                <Button
                  key={k}
                  size="s"
                  tone={k === picked ? "secondary" : "ghost"}
                  aria-pressed={k === picked}
                  icon={<I {...ICON} className={ic} />}
                  onClick={() => setPicked(k)}
                >
                  {k}
                </Button>
              );
            })}
          </div>
          <Out>
            In code: <Code>{`IC.${picked}`}</Code>
          </Out>
        </Col>
      </Ex>
      <Ex
        title="Print rules"
        note="Paper is always light, drops shadows and anything marked no-print, and keeps a marked block on one page."
      >
        <Col>
          <HandoverCard
            head={
              <span className="text-ui text-tk-ink font-semibold">
                Sample block kept together on paper
              </span>
            }
            empty="Nothing recorded"
            parts={[
              { key: "a", label: "Marked", text: "data-tk-keep" },
              { key: "b", label: "Hidden on paper", text: "data-tk-noprint" },
            ]}
          />
          <div data-tk-noprint>
            <Button
              icon={<PrinterIcon {...ICON} className={ic} />}
              onClick={() => {
                say("Opened the print view");
                window.print();
              }}
            >
              Print this page
            </Button>
          </div>
        </Col>
      </Ex>
    </Grid>
  );
}

/* ─── Controls ──────────────────────────────────────────────────────────────────────────────────────── */

const CLINICS = [
  { value: "med", label: "Medical outpatients", hint: "MOPD" },
  { value: "surg", label: "Surgical outpatients", hint: "SOPD" },
  { value: "dm", label: "Diabetes clinic", hint: "Endocrine" },
  { value: "htn", label: "Hypertension clinic", hint: "Cardiac" },
  { value: "chest", label: "Chest clinic", hint: "Respiratory" },
  { value: "anc", label: "Antenatal clinic", hint: "ANC" },
];
function Controls() {
  const say = useSay();
  const [weight, setWeight] = useState("62");
  const [unit, setUnit] = useState("kg");
  const [beds, setBeds] = useState(4);
  const [clinic, setClinic] = useState<string | null>(null);
  const [historian, setHistorian] = useState<"patient" | "relative" | "notes" | null>("patient");
  const [fasting, setFasting] = useState<Ternary | null>(null);
  const [scale, setScale] = useState<number | null>(null);
  const [date, setDate] = useState(iso(0));
  const [time, setTime] = useState("08:00");
  const [dob, setDob] = useState<Dob>({ day: "", month: "", year: "", estimated: false });
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [html, setHtml] = useState("");
  const [signed, setSigned] = useState<string | null>(null);
  const [files, setFiles] = useState<{ name: string; size: number }[]>([]);
  return (
    <Grid>
      <Ex
        title="NumberInput and CountStepper"
        note="A number carries its unit. Switching the unit converts the value; the steps follow the unit."
      >
        <Col>
          <Field label="Weight" hint="Type, or use the step buttons and arrow keys.">
            {(ids) => (
              <NumberInput
                {...ids}
                label="Weight"
                value={weight}
                onChange={setWeight}
                unit={unit}
                units={["kg", "lb"]}
                step={unit === "kg" ? 0.5 : 1}
                min={0}
                onUnit={(u) => {
                  const n = Number(weight);
                  if (weight && !Number.isNaN(n))
                    setWeight(
                      String(Math.round((u === "lb" ? n * 2.20462 : n / 2.20462) * 10) / 10),
                    );
                  setUnit(u);
                }}
              />
            )}
          </Field>
          <Row>
            <span className="text-ui text-tk-ink-2">Beds to open</span>
            <CountStepper label="Beds to open" value={beds} onChange={setBeds} max={12} />
          </Row>
          <Out>
            Value held: {weight || "nothing"} {unit} · {beds} beds
          </Out>
        </Col>
      </Ex>
      <Ex
        title="Combobox and Menu"
        note="Search by name or short name; arrow keys and Enter work. The menu holds row actions and says why one is unavailable."
      >
        <Col>
          <Field label="Clinic">
            {(ids) => (
              <Combobox
                {...ids}
                options={CLINICS}
                value={clinic}
                onChange={setClinic}
                placeholder="Search clinics"
                empty="No clinic matches"
              />
            )}
          </Field>
          <Row>
            <Menu
              label="More actions"
              onSelect={(id) => say(`Chose “${id}” from the menu`)}
              items={[
                { id: "Transfer", label: "Transfer" },
                { id: "Print wristband", label: "Print wristband" },
                {
                  id: "Discharge",
                  label: "Discharge",
                  disabledReason: "The discharge note is not signed",
                },
              ]}
            />
            <Out>Clinic held: {CLINICS.find((c) => c.value === clinic)?.label ?? "none"}</Out>
          </Row>
        </Col>
      </Ex>
      <Ex
        title="RadioGroup, YesNoUnknown and ScaleInput"
        note="Unknown is a real answer and is kept apart from unanswered. Press a chosen answer again to clear it."
      >
        <Col>
          <RadioGroup
            label="Who gave the history"
            value={historian}
            onChange={setHistorian}
            options={[
              { value: "patient", label: "The patient" },
              { value: "relative", label: "A relative or attendant", note: "Record who" },
              { value: "notes", label: "Referral notes only" },
            ]}
          />
          <YesNoUnknown
            label="Fasting since midnight"
            value={fasting}
            onChange={setFasting}
            words={{ yes: "Yes", no: "No", unknown: "Not known" }}
          />
          <ScaleInput
            label="Sample 0 to 10 scale"
            value={scale}
            onChange={setScale}
            low="None"
            high="Worst"
          />
          <Out>
            Held: fasting {fasting ?? "unanswered"} · scale {scale ?? "unanswered"}
          </Out>
        </Col>
      </Ex>
      <Ex
        title="DateField and TimeField"
        note="Typed or picked, with quick picks for the common answers."
      >
        <Col>
          <Field label="Review date">
            {(ids) => (
              <DateField
                {...ids}
                value={date}
                onChange={setDate}
                picks={[
                  { label: "Today", value: iso(0) },
                  { label: "Tomorrow", value: iso(1) },
                  { label: "In 1 week", value: iso(7) },
                  { label: "In 2 weeks", value: iso(14) },
                ]}
              />
            )}
          </Field>
          <Field label="Time">
            {(ids) => (
              <TimeField
                {...ids}
                value={time}
                onChange={setTime}
                picks={[
                  { label: "Now", value: hhmm() },
                  { label: "08:00", value: "08:00" },
                  { label: "14:00", value: "14:00" },
                  { label: "20:00", value: "20:00" },
                ]}
              />
            )}
          </Field>
          <Out>
            Held: {date || "no date"} at {time || "no time"}
          </Out>
        </Col>
      </Ex>
      <Ex
        title="DateOfBirthField, PhoneField and CodeField"
        note="Three boxes for a date of birth, with the age worked out and an “estimated” mark for when only the year is known."
      >
        <Col>
          <DateOfBirthField
            label="Date of birth"
            value={dob}
            onChange={setDob}
            today={new Date()}
            words={{
              day: "Day",
              month: "Month",
              year: "Year",
              estimated: "Estimated",
              age: (y) => `${y} years old`,
            }}
          />
          <Field label="Phone" hint="Nine digits after the country code.">
            {(ids) => <PhoneField {...ids} value={phone} onChange={setPhone} />}
          </Field>
          <Field label="Sign-in code" hint="Six digits. Paste works.">
            {(ids) => <CodeField {...ids} value={code} onChange={setCode} />}
          </Field>
          <Out>
            Held: phone {phone || "empty"} · code {code || "empty"}
          </Out>
        </Col>
      </Ex>
      <Ex
        title="RichText"
        note="For a clinical note: headings, bold and lists, and nothing else. Select text, then press a tool."
      >
        <Col>
          <RichText
            label="Note"
            defaultHtml="<p>Type here. Select a word and press Bold.</p>"
            onChange={setHtml}
          />
          <Out>
            {html
              ? `${
                  html
                    .replace(/<[^>]+>/g, " ")
                    .trim()
                    .split(/\s+/)
                    .filter(Boolean).length
                } words held`
              : "Not edited yet"}
          </Out>
        </Col>
      </Ex>
      <Ex
        title="PinConfirm"
        note="Signing a consequential action with a PIN. This demo accepts any four digits."
      >
        <Col>
          <PinConfirm
            who="Nurse A (sample)"
            action="Confirm the second check"
            pinLabel="Your PIN"
            onConfirm={() => {
              setSigned(hhmm());
              say("Second check signed");
            }}
          />
          <Out>{signed ? `Signed at ${signed}` : "Not signed"}</Out>
        </Col>
      </Ex>
      <Ex title="FileDrop" note="Drop a file or browse. Nothing leaves your browser here.">
        <Col>
          <FileDrop
            label="Referral letter"
            hint="PDF or a photo"
            browse="Browse"
            files={files}
            onFiles={(f) => {
              setFiles((x) => [...x, ...f.map((y) => ({ name: y.name, size: y.size }))]);
              say(`Added ${f.length} file${f.length === 1 ? "" : "s"}`);
            }}
          />
          {files.length ? (
            <div>
              <Button size="s" tone="ghost" onClick={() => setFiles([])}>
                Remove all
              </Button>
            </div>
          ) : null}
        </Col>
      </Ex>
    </Grid>
  );
}

/* ─── Structure ─────────────────────────────────────────────────────────────────────────────────────── */

const PAGES = [
  { id: "queue", label: "Queue", count: 12 },
  { id: "patients", label: "Patients" },
  { id: "wards", label: "Wards", count: 3 },
  { id: "reports", label: "Reports" },
  { id: "settings", label: "Settings" },
];
const STEPS = ["Complaints", "History", "Examination", "Plan", "Sign"];
function Structure() {
  const say = useSay();
  const f = useMemo(() => floorData(), []);
  const people = f.queue.slice(0, 5);
  const [page, setPage] = useState("queue");
  const [filters, setFilters] = useState<string[]>(["mine"]);
  const [open, setOpen] = useState<string>(people[0]!.id);
  const [at, setAt] = useState(1);
  const [palette, setPalette] = useState(false);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette(true);
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  const steps: Step[] = STEPS.map((label, i) => ({
    id: String(i),
    label,
    state: i < at ? "done" : i === at ? "current" : "todo",
    note: i === at ? "In progress" : undefined,
  }));
  const sel = people.find((p) => p.id === open)!;
  const title = PAGES.find((p) => p.id === page)!.label;
  return (
    <Grid>
      <Ex
        wide
        pad={false}
        title="AppShell, SideNav, PageHeader, Breadcrumb, Toolbar and FilterBar"
        note="A whole workspace frame. Use the navigation and the filters; on a narrow screen the navigation moves above the page."
      >
        <div className="min-h-72">
          <AppShell
            nav={
              <SideNav
                label="Workspace"
                title={<span className="text-ui text-tk-ink font-semibold">Sample hospital</span>}
                current={page}
                onGo={setPage}
                groups={[
                  {
                    items: PAGES.slice(0, 3).map((p, i) => ({
                      ...p,
                      icon: [
                        <ListIcon key="i" {...ICON} className={ic} />,
                        <IC.patient key="i" {...ICON} className={ic} />,
                        <IC.bed key="i" {...ICON} className={ic} />,
                      ][i],
                    })),
                  },
                  {
                    title: "Manage",
                    items: [
                      { ...PAGES[3]!, icon: <LayoutGridIcon {...ICON} className={ic} /> },
                      { ...PAGES[4]!, icon: <SettingsIcon {...ICON} className={ic} /> },
                    ],
                  },
                ]}
              />
            }
          >
            <div className="flex flex-col gap-3 p-3">
              <PageHeader
                title={title}
                crumbs={<Breadcrumb items={["Sample hospital", "Outpatients", title]} />}
                context={<Tag state="live">Open</Tag>}
              >
                <Button
                  icon={<PlusIcon {...ICON} className={ic} />}
                  tone="primary"
                  onClick={() => say(`New item on ${title}`)}
                >
                  New
                </Button>
              </PageHeader>
              <Toolbar
                end={
                  <IconButton label="Notifications" onClick={() => say("Opened notifications")}>
                    <BellIcon {...ICON} className={ic} />
                  </IconButton>
                }
              >
                <FilterBar
                  label="Filters"
                  clear="Clear"
                  active={filters}
                  onChange={setFilters}
                  filters={[
                    { id: "mine", label: "Mine", count: 4 },
                    { id: "waiting", label: "Waiting", count: 7 },
                    { id: "today", label: "Today" },
                  ]}
                />
              </Toolbar>
              <Out>
                Showing {title.toLowerCase()} · filters:{" "}
                {filters.length ? filters.join(", ") : "none"}
              </Out>
            </div>
          </AppShell>
        </div>
      </Ex>
      <Ex
        wide
        pad={false}
        title="SplitPane and Rail"
        note="A list beside the open record, with a rail for what must stay in view. Narrow, the list sits above the detail. Names are from the clinic-floor fixture."
      >
        <SplitPane
          listLabel="Patients"
          detailLabel="Open record"
          list={
            <div className="flex flex-col p-1">
              {people.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-current={p.id === open ? "true" : undefined}
                  onClick={() => setOpen(p.id)}
                  className={cx(
                    "rounded-ctl focus-visible:outline-tk-accent flex flex-col px-2 py-1.5 text-left outline-none focus-visible:outline-2",
                    p.id === open ? "bg-tk-accent-tint" : "hover:bg-tk-hover",
                  )}
                >
                  <span
                    className={cx(
                      "text-ui font-medium",
                      p.id === open ? "text-tk-accent" : "text-tk-ink",
                    )}
                  >
                    {p.name}
                  </span>
                  <span className="text-cap text-tk-ink-3">{p.who}</span>
                </button>
              ))}
            </div>
          }
        >
          <div className="flex flex-wrap gap-3 p-3">
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <PatientRow
                name={sel.name}
                who={sel.who}
                code={sel.code}
                place={sel.clinic}
                tags={<Tag state={sel.stepState}>{sel.stepWords}</Tag>}
              />
              <KitSection title="Reason for coming" aside={<Out>Arrived {sel.arrived}</Out>}>
                <p className="text-ui text-tk-ink m-0">{sel.reason}</p>
              </KitSection>
              <Disclosure title="Earlier visits" summary="None on record">
                <p className="text-cap text-tk-ink-3 m-0">This fixture holds no earlier visits.</p>
              </Disclosure>
            </div>
            <Rail label="Always in view">
              <KeyValueGrid
                items={[
                  { label: "Clinic", value: sel.clinic },
                  { label: "Waited", value: sel.waited },
                  { label: "Triage", value: sel.levelText },
                ]}
              />
            </Rail>
          </div>
        </SplitPane>
      </Ex>
      <Ex
        title="Stepper"
        note="Each step keeps its name and number at every width. Press a step, or move with the buttons."
      >
        <Col>
          <Stepper label="Clerking" steps={steps} onGo={(id) => setAt(Number(id))} />
          <Row>
            <Button
              disabledReason={at === 0 ? "This is the first step" : undefined}
              onClick={() => setAt(at - 1)}
            >
              Back
            </Button>
            <Button
              tone="primary"
              disabledReason={at === STEPS.length - 1 ? "This is the last step" : undefined}
              onClick={() => setAt(at + 1)}
            >
              Next: {STEPS[at + 1] ?? "done"}
            </Button>
          </Row>
        </Col>
      </Ex>
      <Ex
        title="CommandPalette"
        note="Jump anywhere from the keyboard. Press the button, or Ctrl K (⌘ K on a Mac). Type to narrow, arrows to move, Enter to run."
      >
        <Col>
          <div>
            <Button
              icon={<SearchIcon {...ICON} className={ic} />}
              kbd="Ctrl K"
              onClick={() => setPalette(true)}
            >
              Search or jump to
            </Button>
          </div>
          <CommandPalette
            open={palette}
            onClose={() => setPalette(false)}
            placeholder="Search patients, screens and actions"
            empty="Nothing matches"
            onRun={(id) => {
              setPalette(false);
              say(`Ran “${id}”`);
            }}
            commands={[
              ...people.map((p) => ({
                id: `Open ${p.name}`,
                label: p.name,
                group: "Patients",
                hint: p.who,
              })),
              { id: "Go to the queue", label: "Queue", group: "Screens", kbd: "G Q" },
              { id: "Go to the wards", label: "Wards", group: "Screens", kbd: "G W" },
              { id: "Register a patient", label: "Register a patient", group: "Actions" },
              { id: "Record observations", label: "Record observations", group: "Actions" },
            ]}
          />
        </Col>
      </Ex>
    </Grid>
  );
}

/* ─── Data display ──────────────────────────────────────────────────────────────────────────────────── */

const COLS = ["todo", "doing", "done"] as const;
function DataParts() {
  const say = useSay();
  const f = useMemo(() => floorData(), []);
  const o = useMemo(() => obsData(), []);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const per = 5;
  const rows = f.queue.slice((page - 1) * per, page * per);
  const [series, setSeries] = useState(o.rows[0]!.key);
  const strip = o.rows.find((r) => r.key === series)!;
  const [cards, setCards] = useState<{ id: string; title: string; col: (typeof COLS)[number] }[]>([
    { id: "1", title: "Sample task: book the porter", col: "todo" },
    { id: "2", title: "Sample task: call the relative", col: "todo" },
    { id: "3", title: "Sample task: chase the X-ray", col: "doing" },
    { id: "4", title: "Sample task: bed cleaned", col: "done" },
  ]);
  const [after, setAfter] = useState(
    "Came with three weeks of passing a lot of urine, worse at night, and weight loss.",
  );
  const [view, setView] = useState("mine");
  const move = (id: string, by: 1 | -1) =>
    setCards((x) =>
      x.map((c) => (c.id === id ? { ...c, col: COLS[COLS.indexOf(c.col) + by]! } : c)),
    );
  const byClinic = f.clinics.map((c) => ({
    key: c.id,
    title: c.name,
    aside: c.room,
    rows: f.queue.filter((q) => q.clinicIndex === c.index && q.step !== "done").slice(0, 3),
  }));
  return (
    <Grid>
      <Ex
        wide
        pad={false}
        title="DataTable with selection, bulk actions and Pager"
        note="Tick rows and the header becomes the actions. Sort by a column. Rows are the clinic-floor fixture."
      >
        <Card flush>
          <DataTable
            label="Queue"
            rows={rows}
            rowKey={(r) => r.id}
            selection={{
              selected: chosen,
              onChange: setChosen,
              words: {
                all: "Select every row on this page",
                row: (k) => `Select ${f.queue.find((q) => q.id === k)?.name ?? k}`,
                chosen: (n) => `${n} chosen`,
                clear: "Clear",
              },
              bulk: (ids) => (
                <>
                  <Button
                    size="s"
                    onClick={() => {
                      say(`Called ${ids.length} patient${ids.length === 1 ? "" : "s"}`);
                      setChosen(new Set());
                    }}
                  >
                    Call
                  </Button>
                  <Button
                    size="s"
                    onClick={() => {
                      say(`Moved ${ids.length} to another clinic`);
                      setChosen(new Set());
                    }}
                  >
                    Move clinic
                  </Button>
                </>
              ),
            }}
            columns={[
              {
                key: "name",
                head: "Patient",
                primary: true,
                cell: (r) => <span className="text-tk-ink font-medium">{r.name}</span>,
                sort: (a, b) => a.name.localeCompare(b.name),
              },
              { key: "who", head: "Age and sex", cell: (r) => r.who },
              {
                key: "clinic",
                head: "Clinic",
                cell: (r) => r.clinic,
                sort: (a, b) => a.clinic.localeCompare(b.clinic),
              },
              {
                key: "step",
                head: "Step",
                cell: (r) => <Tag state={r.stepState}>{r.stepWords}</Tag>,
              },
              {
                key: "wait",
                head: "Waited",
                align: "right",
                cell: (r) => r.waited,
                sort: (a, b) => a.waitedMs - b.waitedMs,
              },
            ]}
          />
          <div className="border-tk-line border-t px-3 py-1.5">
            <Pager
              page={page}
              pages={Math.ceil(f.queue.length / per)}
              onPage={(p) => {
                setPage(p);
                setChosen(new Set());
              }}
              words={{ prev: "Previous", next: "Next", of: (p, n) => `Page ${p} of ${n}` }}
            />
          </div>
        </Card>
      </Ex>
      <Ex title="SavedViews, PersonChip and AvatarStack" note="One saved view is always current.">
        <Col>
          <SavedViews
            label="Views"
            current={view}
            onChange={setView}
            views={[
              { id: "mine", label: "My patients", count: 4 },
              { id: "due", label: "Due now", count: 2 },
              { id: "all", label: "Whole ward", count: 28 },
            ]}
          >
            <Button
              size="s"
              tone="ghost"
              icon={<PlusIcon {...ICON} className={ic} />}
              onClick={() => say("Saved the current view")}
            >
              Save view
            </Button>
          </SavedViews>
          <Row>
            <PersonChip name="Nurse A" role="Sample" />
            <PersonChip name="Doctor B" role="Sample" />
            <AvatarStack
              names={f.queue
                .slice(0, view === "mine" ? 4 : view === "due" ? 2 : 9)
                .map((q) => q.name)}
            />
          </Row>
          <Out>View held: {view}</Out>
        </Col>
      </Ex>
      <Ex
        title="KeyValueGrid"
        note="Facts in a grid that reflows; the label is small and the value is the ink."
      >
        <KeyValueGrid
          items={[
            { label: "On the floor", value: f.queue.filter((q) => q.step !== "done").length },
            { label: "Longest wait", value: f.longest },
            { label: "Clinics", value: f.clinics.length },
            { label: "Clock", value: f.clock },
          ]}
        />
      </Ex>
      <Ex title="GroupedList" note="Rows under headed groups. A group with nothing says so.">
        <GroupedList
          label="By clinic"
          groups={byClinic}
          rowKey={(r) => r.id}
          empty="Nobody waiting"
          row={(r) => (
            <PatientRow
              name={r.name}
              who={r.who}
              code={r.code}
              tags={<Tag state={r.stepState}>{r.stepWords}</Tag>}
            />
          )}
        />
      </Ex>
      <Ex
        title="Board"
        note="Columns of work. Cards move with their own buttons, so it works from the keyboard and on a phone."
      >
        <Board
          label="Tasks"
          empty="Nothing here"
          columns={COLS.map((c) => ({
            key: c,
            title: { todo: "To do", doing: "Doing", done: "Done" }[c],
            cards: cards.filter((x) => x.col === c),
          }))}
          cardKey={(c) => c.id}
          card={(c) => (
            <div className="flex flex-col gap-1">
              <span className="text-ui text-tk-ink">{c.title}</span>
              <Row>
                {c.col !== "todo" ? (
                  <Button size="s" tone="ghost" onClick={() => move(c.id, -1)}>
                    Back
                  </Button>
                ) : null}
                {c.col !== "done" ? (
                  <Button size="s" onClick={() => move(c.id, 1)}>
                    {c.col === "todo" ? "Start" : "Finish"}
                  </Button>
                ) : null}
              </Row>
            </div>
          )}
        />
      </Ex>
      <Ex
        wide
        title="LineChart"
        note={`${o.name}, from the monitoring fixture. Choose a series; hover or focus a point for its value. A gap in the line is a set that was not recorded.`}
      >
        <Col>
          <Segments
            label="Series"
            value={series}
            onChange={setSeries}
            options={o.rows.slice(0, 4).map((r) => ({ value: r.key, label: r.label }))}
          />
          <LineChart
            label={strip.label}
            unit={strip.unit}
            points={o.times.map((t, i) => ({
              at: t,
              value: typeof strip.values[i] === "number" ? (strip.values[i] as number) : null,
            }))}
          />
        </Col>
      </Ex>
      <Ex
        title="BarChart"
        note="Counts by step, from the clinic-floor fixture. One hue: the bars are compared by length."
      >
        <BarChart
          label="People at each step"
          unit="people"
          bars={f.steps.map((s) => ({ key: s.key, label: s.label, value: s.value }))}
        />
      </Ex>
      <Ex
        title="Heatmap"
        note="Sample counts, to show the part. Darker is more; every cell also carries its number."
      >
        <Heatmap
          label="Arrivals by hour (sample)"
          columns={["08", "09", "10", "11", "12", "13", "14"]}
          rows={[
            { label: "Mon", values: [4, 9, 12, 8, 5, 3, 6] },
            { label: "Tue", values: [3, 7, 10, 9, 4, 2, 5] },
            { label: "Wed", values: [5, 11, 14, 10, 6, 4, 7] },
            { label: "Thu", values: [2, 6, 9, 7, 3, 0, 4] },
          ]}
        />
      </Ex>
      <Ex
        wide
        title="Timeline and DiffText"
        note="Edit the text on the left: the change is marked word by word, added and removed, never by colour alone."
      >
        <div className="grid gap-3 @2xl:grid-cols-2">
          <Col>
            <Field label="Amended note">
              {(ids) => (
                <Textarea
                  {...ids}
                  rows={3}
                  value={after}
                  onChange={(e) => setAfter(e.target.value)}
                />
              )}
            </Field>
            <DiffText
              before="Came with three weeks of passing a lot of urine, worse at night, and weight loss."
              after={after}
            />
          </Col>
          <Timeline
            label="Visit so far"
            events={[
              { key: "1", at: "08:02", title: "Arrived at the desk", by: "Reception" },
              {
                key: "2",
                at: "08:15",
                title: "Triaged",
                by: "Nurse A (sample)",
                detail: "Observations recorded",
              },
              { key: "3", at: "09:05", title: "Called to room 2", by: "Doctor B (sample)" },
            ]}
          />
        </div>
      </Ex>
    </Grid>
  );
}

/* ─── Feedback and overlays ─────────────────────────────────────────────────────────────────────────── */

function Feedback() {
  const say = useSay();
  const [banner, setBanner] = useState(true);
  const [confirm, setConfirm] = useState(false);
  const [load, setLoad] = useState<"idle" | "loading" | "error" | "ready">("idle");
  const [sync, setSync] = useState<SyncState>("saved");
  const [draft, setDraft] = useState("");
  useEffect(() => {
    if (sync !== "saving") return;
    const t = setTimeout(() => setSync("saved"), 900);
    return () => clearTimeout(t);
  }, [sync, draft]);
  const run = (to: "error" | "ready") => {
    setLoad("loading");
    setTimeout(() => setLoad(to), 1200);
  };
  return (
    <Grid>
      <Ex
        title="Tooltip and Popover"
        note="A tooltip repeats or explains; it is never the only place a fact lives. A popover holds a small task."
      >
        <Row>
          <Tooltip text="Sends the request to the lab">
            {(p) => (
              <Button {...p} onClick={() => say("Sent to the lab")}>
                Hover or focus me
              </Button>
            )}
          </Tooltip>
          <Popover label="Snooze" trigger={(p) => <Button {...p}>Snooze reminder</Button>}>
            {(close) => (
              <div className="flex flex-col gap-1">
                {["15 minutes", "1 hour", "Until the next round"].map((t) => (
                  <Button
                    key={t}
                    tone="ghost"
                    onClick={() => {
                      say(`Snoozed for ${t.toLowerCase()}`);
                      close();
                    }}
                  >
                    {t}
                  </Button>
                ))}
              </div>
            )}
          </Popover>
        </Row>
      </Ex>
      <Ex
        title="Toast"
        note="A toast confirms and goes. It never carries something that needs action."
      >
        <Row>
          <Button onClick={() => say("Saved")}>Save</Button>
          <Button onClick={() => say("Sent to pharmacy")}>Send to pharmacy</Button>
          <Button onClick={() => say("Copied the patient number")}>Copy number</Button>
        </Row>
      </Ex>
      <Ex
        title="Banner and Notice"
        note="A banner stays until it is dealt with. A notice is a quiet line in place."
      >
        <Col>
          {banner ? (
            <Banner
              tone="accent"
              title="The lab link is down"
              action={
                <Button
                  size="s"
                  onClick={() => {
                    setBanner(false);
                    say("Retried the lab link");
                  }}
                >
                  Retry
                </Button>
              }
            >
              Results will not arrive until it is back. Orders are still being queued.
            </Banner>
          ) : (
            <div>
              <Button size="s" tone="ghost" onClick={() => setBanner(true)}>
                Show the banner again
              </Button>
            </div>
          )}
          <Notice>Sample data. Nothing on this page is a real patient.</Notice>
        </Col>
      </Ex>
      <Ex
        title="ConfirmDialog"
        note="For a consequence that must be answered: it closes only by its two buttons."
      >
        <Col>
          <div>
            <Button onClick={() => setConfirm(true)}>Discharge the patient</Button>
          </div>
          <ConfirmDialog
            open={confirm}
            title="Discharge this patient?"
            body="The bed is released and the visit is closed. The record stays."
            confirm="Discharge"
            cancel="Keep admitted"
            onConfirm={() => {
              setConfirm(false);
              say("Discharged (sample)");
            }}
            onCancel={() => {
              setConfirm(false);
              say("Kept admitted");
            }}
          />
        </Col>
      </Ex>
      <Ex
        title="Skeleton, Loading and ErrorState"
        note="Loading keeps the shape of what is coming. An error says what happened and offers the way out."
      >
        <Col>
          <Row>
            <Button onClick={() => run("ready")}>Load well</Button>
            <Button onClick={() => run("error")}>Load and fail</Button>
            {load === "loading" ? <Loading>Loading results</Loading> : null}
          </Row>
          {load === "loading" ? <Skeleton lines={4} label="Loading results" /> : null}
          {load === "error" ? (
            <ErrorState
              title="The results could not be loaded"
              body="The connection dropped. Nothing was lost."
              action={<Button onClick={() => run("ready")}>Try again</Button>}
            />
          ) : null}
          {load === "ready" ? (
            <KeyValueGrid
              items={[
                { label: "Sample result A", value: "Loaded" },
                { label: "Sample result B", value: "Loaded" },
              ]}
            />
          ) : null}
          {load === "idle" ? <Out>Press a button.</Out> : null}
        </Col>
      </Ex>
      <Ex
        title="SyncStatus"
        note="Type: it shows saving, then saved. Switch to offline to see work held on the device."
      >
        <Col>
          <Row>
            <Segments
              label="Connection"
              value={sync === "offline" ? "offline" : "online"}
              onChange={(v) => setSync(v === "offline" ? "offline" : "saved")}
              options={[
                { value: "online", label: "Online" },
                { value: "offline", label: "Offline" },
              ]}
            />
            <SyncStatus
              state={sync}
              words={{
                saved: "All changes saved",
                saving: "Saving",
                offline: "Offline. Kept on this device",
              }}
            />
          </Row>
          <Input
            aria-label="Draft"
            placeholder="Type to save"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (sync !== "offline") setSync("saving");
            }}
          />
        </Col>
      </Ex>
    </Grid>
  );
}

/* ─── Clinical parts ────────────────────────────────────────────────────────────────────────────────── */

const RESULTS: Result[] = [
  {
    key: "a",
    name: "Sample test A",
    value: 14,
    unit: "units",
    range: { low: 10, high: 20 },
    previous: { value: 15, at: "Yesterday" },
  },
  {
    key: "b",
    name: "Sample test B",
    value: 27,
    unit: "units",
    range: { low: 10, high: 20 },
    flag: { tone: "caution", word: "High" },
    previous: { value: 22, at: "Yesterday" },
  },
  {
    key: "c",
    name: "Sample test C",
    value: 4,
    unit: "units",
    range: { low: 10, high: 20 },
    flag: { tone: "critical", word: "Critical low" },
  },
  { key: "d", name: "Sample test D", value: null, pending: "In the lab" },
];
const STAGES: { state: WorkState; words: string }[] = [
  { state: "todo", words: "Requested" },
  { state: "doing", words: "Sample taken" },
  { state: "live", words: "In the lab" },
  { state: "done", words: "Resulted" },
];
function ClinicalLists() {
  const say = useSay();
  const f = useMemo(() => floorData(), []);
  const [allergy, setAllergy] = useState<AllergyState["state"]>("listed");
  const [problems, setProblems] = useState<Problem[]>([
    { key: "1", name: "Type 2 diabetes", since: "2019", state: "active" },
    { key: "2", name: "Hypertension", since: "2015", state: "active", note: "On treatment" },
    { key: "3", name: "Fractured wrist", since: "2012", state: "resolved" },
  ]);
  const [ack, setAck] = useState<string | null>(null);
  const [stage, setStage] = useState(0);
  const [tasks, setTasks] = useState([
    {
      id: "1",
      title: "Repeat observations",
      due: "10:00",
      late: "20 min late",
      owner: "Nurse A",
      done: false,
    },
    { id: "2", title: "Send blood sample", due: "10:30", owner: "Nurse A", done: false },
    { id: "3", title: "Update the relative", due: "12:00", owner: "Doctor B", done: true },
  ]);
  const allergies: AllergyState =
    allergy === "listed"
      ? {
          state: "listed",
          items: [
            {
              substance: "Sample substance A",
              reaction: "Rash",
              severity: "Mild",
              confirmed: "Confirmed by the patient",
            },
            { substance: "Sample substance B", reaction: null },
          ],
        }
      : {
          state: allergy,
          words: {
            none_known: "No known allergies. Asked this visit.",
            not_recorded: "Allergies not recorded",
            unable_to_assess: "Unable to assess allergies",
          }[allergy],
        };
  return (
    <Grid>
      <Ex
        title="PatientRow"
        note="Always the name and a second identifier. Press a row. Names are from the clinic-floor fixture."
      >
        <div className="flex flex-col gap-2">
          {f.queue.slice(0, 4).map((q) => (
            <PatientRow
              key={q.id}
              name={q.name}
              who={q.who}
              code={q.code}
              place={q.clinic}
              onOpen={() => say(`Opened ${q.name}`)}
              tags={<Tag state={q.stepState}>{q.stepWords}</Tag>}
              score={<TriageTag level={q.level}>{q.levelText}</TriageTag>}
            />
          ))}
        </div>
      </Ex>
      <Ex
        title="AllergyList"
        note="“None known” and “not recorded” are different facts and never look alike. Switch the state."
      >
        <Col>
          <Segments
            label="Allergy state"
            value={allergy}
            onChange={setAllergy}
            options={[
              { value: "listed", label: "Listed" },
              { value: "none_known", label: "None known" },
              { value: "not_recorded", label: "Not recorded" },
              { value: "unable_to_assess", label: "Unable" },
            ]}
          />
          <AllergyList allergies={allergies} />
        </Col>
      </Ex>
      <Ex title="ProblemList" note="Active first. Mark one resolved or bring it back.">
        <Col>
          <ProblemList
            problems={problems}
            empty="No problems recorded"
            words={{ active: "Active", resolved: "Resolved" }}
          />
          <Row>
            {problems.map((p) => (
              <Button
                key={p.key}
                size="s"
                tone="ghost"
                onClick={() =>
                  setProblems((x) =>
                    x.map((y) =>
                      y.key === p.key
                        ? { ...y, state: y.state === "active" ? "resolved" : "active" }
                        : y,
                    ),
                  )
                }
              >
                {p.state === "active" ? "Resolve" : "Reopen"} {p.name.toLowerCase()}
              </Button>
            ))}
          </Row>
        </Col>
      </Ex>
      <Ex
        title="MedicineLine and MedicineList"
        note="Name, dose, route, frequency, duration: the same order every time. Names are from the monitoring fixture, which holds no doses, so the lines say so."
      >
        <MedicineList
          empty="None recorded"
          groups={[
            {
              key: "now",
              title: "Current",
              items: [
                {
                  key: "1",
                  name: "Ringer’s lactate",
                  dose: "1000 mL",
                  route: "IV",
                  duration: "over 8 h",
                },
                { key: "2", name: "Ceftriaxone", dose: null, route: "IV", frequency: "daily" },
                {
                  key: "3",
                  name: "Paracetamol",
                  dose: null,
                  route: "Oral",
                  frequency: "every 6 h",
                },
              ],
            },
            {
              key: "home",
              title: "From home",
              items: [
                {
                  key: "4",
                  name: "Amlodipine",
                  dose: null,
                  frequency: "once daily",
                  note: "Sometimes misses doses",
                  tag: <Tag state="doing">To review</Tag>,
                },
              ],
            },
            { key: "stopped", title: "Stopped", items: [] },
          ]}
        />
      </Ex>
      <Ex
        wide
        title="ResultRow and ResultPanel"
        note="Sample tests with sample ranges, not clinical reference values. The bar shows where the value sits in its range; the flag carries the judgement."
      >
        <ResultPanel
          title="Sample panel"
          collected="Collected 07:40"
          results={RESULTS}
          flagged={(n) => `${n} flagged`}
        />
      </Ex>
      <Ex title="CriticalResult" note="It must be acknowledged, and then says who did.">
        <Col>
          <CriticalResult
            result={RESULTS[2]!}
            word="Critical result"
            told="Phoned to the ward at 07:52"
            acknowledged={ack ?? undefined}
            action={
              <Button
                tone="primary"
                onClick={() => {
                  setAck(`Acknowledged at ${hhmm()}`);
                  say("Critical result acknowledged");
                }}
              >
                Acknowledge
              </Button>
            }
          />
          {ack ? (
            <div>
              <Button size="s" tone="ghost" onClick={() => setAck(null)}>
                Reset
              </Button>
            </div>
          ) : null}
        </Col>
      </Ex>
      <Ex title="OrderLine" note="An order and where it has got to. Move it along.">
        <Col>
          <OrderLine
            what="Sample test panel"
            urgency="Urgent"
            why="Requested on the ward round"
            by="Doctor B (sample)"
            stage={STAGES[stage]!}
          />
          <OrderLine what="Chest X-ray" why="Sample request" stage={STAGES[0]!} />
          <Row>
            <Button
              size="s"
              disabledReason={stage === STAGES.length - 1 ? "Already resulted" : undefined}
              onClick={() => setStage(stage + 1)}
            >
              Next stage
            </Button>
            <Button size="s" tone="ghost" onClick={() => setStage(0)}>
              Reset
            </Button>
          </Row>
        </Col>
      </Ex>
      <Ex
        title="TaskItem"
        note="Late is said in words and weight, not red: it is the work that is late, not the patient."
      >
        <div>
          {tasks.map((t) => (
            <TaskItem
              key={t.id}
              title={t.title}
              due={t.due}
              late={t.late}
              owner={t.owner}
              done={t.done}
              onDone={(done) => {
                setTasks((x) => x.map((y) => (y.id === t.id ? { ...y, done } : y)));
                say(done ? `Done: ${t.title}` : `Reopened: ${t.title}`);
              }}
            />
          ))}
        </div>
      </Ex>
    </Grid>
  );
}

const EMPTY: VitalEntry = { value: "" };
const REASONS = [
  { value: "refused", label: "Patient declined" },
  { value: "equipment", label: "No working equipment" },
  { value: "away", label: "Patient off the ward" },
];
const ROUND: { time: string; state: DoseState; word: string; by?: string; reason?: string }[] = [
  { time: "06:00", state: "given", word: "Given", by: "NA" },
  { time: "10:00", state: "late", word: "Late" },
  { time: "14:00", state: "due", word: "Due" },
  { time: "18:00", state: "due", word: "Due" },
];
const REGION_NAMES: Record<BodyRegion, string> = {
  head: "Head",
  chest: "Chest",
  abdomen: "Abdomen",
  pelvis: "Pelvis",
  right_arm: "Right arm",
  left_arm: "Left arm",
  right_leg: "Right leg",
  left_leg: "Left leg",
};
function Recording() {
  const say = useSay();
  const [v, setV] = useState<Record<"rr" | "spo2" | "sbp" | "pulse" | "temp", VitalEntry>>({
    rr: EMPTY,
    spo2: EMPTY,
    sbp: EMPTY,
    pulse: EMPTY,
    temp: EMPTY,
  });
  const [acvpu, setAcvpu] = useState<Acvpu | null>(null);
  const [oxygen, setOxygen] = useState<OxygenStatus | "unset">("unset");
  const [recorded, setRecorded] = useState<string | null>(null);
  const [pain, setPain] = useState<number | null>(null);
  const [hours, setHours] = useState<FluidHour[]>([
    { hour: "06:00", inMl: 125, outMl: null },
    { hour: "07:00", inMl: 125, outMl: 200 },
    { hour: "08:00", inMl: null, outMl: null },
    { hour: "09:00", inMl: 125, outMl: null },
  ]);
  const [fl, setFl] = useState({ hour: "10:00", inMl: "", outMl: "" });
  const [round, setRound] = useState(ROUND);
  const [dx, setDx] = useState<Diagnosis[]>([]);
  const [sites, setSites] = useState<BodyRegion[]>([]);
  const num = (e: VitalEntry) =>
    e.unable != null || e.value.trim() === "" || Number.isNaN(Number(e.value))
      ? null
      : Number(e.value);
  const result = scoreNews2({
    respiratoryRate: num(v.rr),
    spo2: num(v.spo2),
    spo2Scale: "scale1",
    oxygen: oxygen === "unset" ? null : oxygen,
    systolicBp: num(v.sbp),
    pulse: num(v.pulse),
    consciousness: acvpu,
    temperature: num(v.temp),
  });
  const any = result.parameters.some((p) => p.present);
  const tone: Health | undefined = any
    ? result.hasSingleParameterThree
      ? "critical"
      : news2Tone(result.total)
    : undefined;
  const words = { unable: "Unable to measure", site: "Site", reason: "Reason" };
  const set = (k: keyof typeof v) => (e: VitalEntry) => setV((x) => ({ ...x, [k]: e }));
  return (
    <Grid>
      <Ex
        wide
        title="VitalInput, ConsciousnessInput and ObsSetForm"
        note="Type a set of observations. The score underneath is the product’s NEWS2 engine working on what you type; the part itself computes nothing. A missing value is never treated as normal."
      >
        <ObsSetForm
          title="New set of observations"
          record="Record the set"
          disabledReason={any ? undefined : "Nothing has been entered"}
          onRecord={() => {
            setRecorded(hhmm());
            say(`Observations recorded${result.provisional ? ", incomplete" : ""}`);
          }}
          score={
            <span className="flex flex-wrap items-center gap-2">
              <ScoreChip value={any ? result.total : null} tone={tone} label="NEWS2" />
              <span className="text-cap text-tk-ink-2">
                NEWS2
                {any && result.provisional
                  ? ` · provisional, ${result.missing.length} not recorded`
                  : ""}
                {recorded ? ` · last recorded ${recorded}` : ""}
              </span>
            </span>
          }
        >
          <VitalInput
            label="Respiratory rate"
            unit="/min"
            entry={v.rr}
            onChange={set("rr")}
            reasons={REASONS}
            words={words}
          />
          <VitalInput
            label="SpO₂"
            unit="%"
            entry={v.spo2}
            onChange={set("spo2")}
            reasons={REASONS}
            words={words}
          />
          <VitalInput
            label="Systolic BP"
            unit="mmHg"
            entry={v.sbp}
            onChange={set("sbp")}
            reasons={REASONS}
            words={words}
            sites={[
              { value: "left", label: "Left arm" },
              { value: "right", label: "Right arm" },
            ]}
          />
          <VitalInput
            label="Pulse"
            unit="/min"
            entry={v.pulse}
            onChange={set("pulse")}
            reasons={REASONS}
            words={words}
          />
          <VitalInput
            label="Temperature"
            unit="°C"
            step={0.1}
            entry={v.temp}
            onChange={set("temp")}
            reasons={REASONS}
            words={words}
            sites={[
              { value: "axilla", label: "Axilla" },
              { value: "oral", label: "Oral" },
              { value: "ear", label: "Ear" },
            ]}
          />
          <div className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-2 font-medium">Air or oxygen</span>
            <Segments
              label="Air or oxygen"
              value={oxygen}
              onChange={setOxygen}
              options={[
                { value: "unset", label: "Not recorded" },
                { value: "air", label: "Air" },
                { value: "oxygen", label: "Oxygen" },
              ]}
            />
          </div>
          <div className="@md:col-span-2 @2xl:col-span-3">
            <ConsciousnessInput
              label="Consciousness (ACVPU)"
              value={acvpu}
              onChange={setAcvpu}
              levels={[
                { value: "A", label: "Alert" },
                { value: "C", label: "Confusion", note: "New" },
                { value: "V", label: "Voice", note: "Responds to" },
                { value: "P", label: "Pain", note: "Responds to" },
                { value: "U", label: "Unresponsive" },
              ]}
            />
          </div>
        </ObsSetForm>
      </Ex>
      <Ex
        title="ScoreBreakdown"
        note="The same score, opened up: each input, its value and its points, straight from the engine above."
      >
        <ScoreBreakdown
          name="NEWS2"
          total={any ? result.total : null}
          tone={tone}
          incomplete={
            !any
              ? "Nothing entered yet. Type in the form."
              : result.provisional
                ? `Provisional: ${result.missing.length} not recorded`
                : undefined
          }
          inputs={result.parameters.map((p) => ({
            key: p.parameter,
            label: NEWS2_WORDS[p.parameter]?.[0] ?? p.parameter,
            value:
              p.present && p.value != null
                ? `${p.value}${NEWS2_WORDS[p.parameter]?.[1] ? ` ${NEWS2_WORDS[p.parameter]![1]}` : ""}`
                : null,
            points: p.present ? p.points : null,
          }))}
        />
      </Ex>
      <Ex title="PainScale" note="Press a number; press it again to clear.">
        <Col>
          <PainScale
            value={pain}
            onChange={setPain}
            words={{ label: "Pain now", none: "No pain", worst: "Worst pain" }}
          />
          <Out>Held: {pain ?? "not asked"}</Out>
        </Col>
      </Ex>
      <Ex
        wide
        title="FluidBalance"
        note="An hour with no entry says so and is not counted as zero. Add an hour. The first row is the fixture’s fluid (1000 mL over 8 h); outputs are sample numbers."
      >
        <Col>
          <FluidBalance
            hours={hours}
            words={{
              hour: "Hour",
              in: "In",
              out: "Out",
              balance: "Balance",
              total: "Total",
              none: "No entry",
            }}
          />
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setHours((h) => [
                ...h,
                {
                  hour: fl.hour,
                  inMl: fl.inMl === "" ? null : Number(fl.inMl),
                  outMl: fl.outMl === "" ? null : Number(fl.outMl),
                },
              ]);
              setFl({
                hour: `${String((Number(fl.hour.slice(0, 2)) + 1) % 24).padStart(2, "0")}:00`,
                inMl: "",
                outMl: "",
              });
              say(`Fluid entry added for ${fl.hour}`);
            }}
          >
            <Field label="Hour" className="w-28">
              {(ids) => (
                <TimeField {...ids} value={fl.hour} onChange={(hour) => setFl({ ...fl, hour })} />
              )}
            </Field>
            <Field label="In" className="w-32">
              {(ids) => (
                <NumberInput
                  {...ids}
                  label="In"
                  unit="mL"
                  step={25}
                  min={0}
                  value={fl.inMl}
                  onChange={(inMl) => setFl({ ...fl, inMl })}
                />
              )}
            </Field>
            <Field label="Out" className="w-32">
              {(ids) => (
                <NumberInput
                  {...ids}
                  label="Out"
                  unit="mL"
                  step={25}
                  min={0}
                  value={fl.outMl}
                  onChange={(outMl) => setFl({ ...fl, outMl })}
                />
              )}
            </Field>
            <Button type="submit">Add hour</Button>
          </form>
        </Col>
      </Ex>
      <Ex
        title="DoseCell"
        note="A round for one medicine, as cool fills and edges with a word in each. Press a due or late dose to give it. No dose amounts are shown: none are signed."
      >
        <Col>
          <div className="flex flex-wrap gap-1">
            {round.map((d, i) => (
              <button
                key={d.time}
                type="button"
                disabled={d.state === "given"}
                onClick={() => {
                  setRound((r) =>
                    r.map((x, j) =>
                      j === i ? { ...x, state: "given", word: "Given", by: "You" } : x,
                    ),
                  );
                  say(`Dose at ${d.time} marked given`);
                }}
                className="rounded-ctl focus-visible:outline-tk-accent outline-none focus-visible:outline-2"
              >
                <DoseCell {...d} />
              </button>
            ))}
            <DoseCell time="22:00" state="omitted" word="Omitted" reason="Nil by mouth" />
            <DoseCell time="02:00" state="cosign" word="Needs 2nd check" />
            <DoseCell time="Now" state="running" word="Running" />
          </div>
          <div>
            <Button size="s" tone="ghost" onClick={() => setRound(ROUND)}>
              Reset the round
            </Button>
          </div>
        </Col>
      </Ex>
      <Ex
        title="DiagnosisPicker"
        note="Search, add, and say how sure. A short sample list stands in for the coded one."
      >
        <DiagnosisPicker
          value={dx}
          onChange={setDx}
          words={{
            search: "Search diagnoses",
            empty: "No diagnosis matches",
            remove: "Remove",
            none: "No diagnosis chosen yet",
          }}
          certainties={[
            { value: "working", label: "Working" },
            { value: "confirmed", label: "Confirmed" },
          ]}
          options={[
            { value: "dm2", label: "Type 2 diabetes mellitus", hint: "Sample code A" },
            { value: "htn", label: "Hypertension", hint: "Sample code B" },
            { value: "cap", label: "Community-acquired pneumonia", hint: "Sample code C" },
            { value: "mal", label: "Malaria", hint: "Sample code D" },
            { value: "uti", label: "Urinary tract infection", hint: "Sample code E" },
          ]}
        />
      </Ex>
      <Ex
        title="BodyMap"
        note="The figure faces you. Press a region, or tab to it and press Space. The sites are also listed in words."
      >
        <BodyMap
          label="Sites marked"
          value={sites}
          onChange={setSites}
          names={REGION_NAMES}
          none="No site marked"
        />
      </Ex>
    </Grid>
  );
}

function Reading({
  audit,
  log,
}: {
  audit: AuditEntry[];
  log: (what: string, from?: string, to?: string) => void;
}) {
  const say = useSay();
  const [signed, setSigned] = useState<string | null>(null);
  const [code, setCode] = useState(false);
  const [risks, setRisks] = useState<string[]>(["isolation", "falls"]);
  const [plan, setPlan] = useState("");
  const RISKS = [
    {
      id: "isolation",
      kind: "isolation" as const,
      tone: "caution" as const,
      words: "Isolation: contact",
    },
    { id: "falls", kind: "falls" as const, tone: "caution" as const, words: "Falls risk" },
    { id: "pregnancy", kind: "pregnancy" as const, tone: "info" as const, words: "Pregnant" },
  ];
  return (
    <Grid>
      <Ex
        title="HandoverCard"
        note="Four named parts. Leave one empty and the card says so, so a gap is seen. Type the plan."
      >
        <Col>
          <HandoverCard
            head={<PatientRow name="Patient Three-3" who="76 y · Male" place="Sample bed 4" />}
            empty="Nothing recorded"
            parts={[
              { key: "s", label: "Situation", text: "Sample text: admitted this morning." },
              { key: "b", label: "Background", text: "Sample text: two long-term conditions." },
              { key: "a", label: "Assessment", text: null },
              { key: "r", label: "Plan for the shift", text: plan.trim() || null },
            ]}
          />
          <Field label="Plan for the shift">
            {(ids) => (
              <Input
                {...ids}
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
                placeholder="Type to fill the fourth part"
              />
            )}
          </Field>
        </Col>
      </Ex>
      <Ex title="EncounterCard" note="One visit at a glance. Sample visits.">
        <Col>
          <EncounterCard
            when="Today 08:02"
            where="Medical outpatients"
            clinician="Doctor B (sample)"
            reason="Passing a lot of urine"
            outcome={{ state: "live", words: "In progress" }}
            open="Open"
            onOpen={() => say("Opened today’s visit")}
          />
          <EncounterCard
            when="Sample earlier date"
            where="Medical ward"
            reason="Sample earlier admission"
            outcome={{ state: "done", words: "Discharged" }}
            open="Open"
            onOpen={() => say("Opened the earlier visit")}
          />
        </Col>
      </Ex>
      <Ex
        title="RiskTag"
        note="A standing risk on the patient: the kit’s one icon for it and the word. Switch them on and off."
      >
        <Col>
          <Row>
            {RISKS.filter((r) => risks.includes(r.id)).map((r) => (
              <RiskTag key={r.id} kind={r.kind} tone={r.tone}>
                {r.words}
              </RiskTag>
            ))}
            {risks.length ? null : <Out>No standing risks recorded</Out>}
          </Row>
          <Row>
            {RISKS.map((r) => (
              <Button
                key={r.id}
                size="s"
                tone="ghost"
                aria-pressed={risks.includes(r.id)}
                onClick={() => {
                  const on = risks.includes(r.id);
                  setRisks(on ? risks.filter((x) => x !== r.id) : [...risks, r.id]);
                  log(
                    on ? "removed a risk" : "added a risk",
                    on ? r.words : undefined,
                    on ? undefined : r.words,
                  );
                }}
              >
                {risks.includes(r.id) ? "Remove" : "Add"} {r.words.toLowerCase()}
              </Button>
            ))}
          </Row>
        </Col>
      </Ex>
      <Ex
        title="CodeStatus"
        note="Not recorded is its own state and never reads as a decision. Sample wording."
      >
        <Col>
          <CodeStatus
            label="Resuscitation status"
            status={
              code
                ? {
                    state: "recorded",
                    words: "Sample decision recorded",
                    by: `Doctor B (sample) · ${hhmm()}`,
                  }
                : { state: "not_recorded", words: "Not recorded" }
            }
          />
          <div>
            <Button
              size="s"
              onClick={() => {
                setCode(!code);
                log(
                  code ? "cleared the resuscitation status" : "recorded the resuscitation status",
                );
              }}
            >
              {code ? "Clear" : "Record a decision"}
            </Button>
          </div>
        </Col>
      </Ex>
      <Ex
        title="SignatureLine"
        note="Who signed, in what role and when, or that a signature is still owed."
      >
        <Col>
          <SignatureLine
            kind="Written by"
            name="Doctor B (sample)"
            role="Medical officer"
            at="09:40"
          />
          <SignatureLine
            kind="Countersigned by"
            name={signed ? "You" : undefined}
            role={signed ? "Consultant" : undefined}
            at={signed ?? undefined}
            awaiting="Awaiting the consultant"
          />
          <div>
            <Button
              size="s"
              tone={signed ? "ghost" : "primary"}
              onClick={() => {
                const next = signed ? null : hhmm();
                setSigned(next);
                log(next ? "countersigned the note" : "withdrew the countersignature");
              }}
            >
              {signed ? "Withdraw" : "Countersign"}
            </Button>
          </div>
        </Col>
      </Ex>
      <Ex
        title="RestrictedMask"
        note="A restricted item is shown to exist and opens only with a reason, which is recorded."
      >
        <RestrictedMask
          title="Sample restricted note"
          reasons={[
            { value: "Direct care", label: "Direct care" },
            { value: "Emergency", label: "Emergency" },
            { value: "Audit", label: "Audit" },
          ]}
          words={{
            restricted: "Restricted.",
            open: "Open",
            reason: "Reason for opening",
            recorded: "Opening it is recorded.",
          }}
          onOpen={(reason) => {
            log("opened a restricted note", undefined, reason);
            say("Restricted note opened and recorded");
          }}
        >
          <p className="text-ui text-tk-ink m-0">
            Sample restricted content. Your opening is now in the audit trail beside this.
          </p>
        </RestrictedMask>
      </Ex>
      <Ex
        wide
        title="AuditTrail"
        note="Append-only. It grows as you add a risk, record a status, sign or open the restricted note in the examples above."
      >
        <AuditTrail label="Audit trail" entries={audit} />
      </Ex>
    </Grid>
  );
}

/* ─── Operations parts ──────────────────────────────────────────────────────────────────────────────── */

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const KINDS = [
  { id: "d", code: "D", label: "Day" },
  { id: "n", code: "N", label: "Night" },
  { id: "l", code: "L", label: "Leave" },
  { id: "off", code: "", label: "Off", off: true },
];
const STAFF = [
  { id: "a", name: "Nurse A", role: "Sample" },
  { id: "b", name: "Nurse B", role: "Sample" },
  { id: "c", name: "Nurse C", role: "Sample" },
];
const ROOM: { state: WorkState; words: string }[] = [
  { state: "todo", words: "Free" },
  { state: "live", words: "In use" },
  { state: "doing", words: "Cleaning" },
  { state: "done", words: "Closed" },
];
function Ops({ feed }: { feed: Activity[] }) {
  const say = useSay();
  const f = useMemo(() => floorData(), []);
  const waiting = useMemo(
    () => f.queue.filter((q) => q.step === "line" || q.step === "triage").slice(0, 5),
    [f],
  );
  const [called, setCalled] = useState<string[]>([]);
  const [checkIn, setCheckIn] = useState<CheckIn>({ ...EMPTY_CHECK_IN, payer: "self" });
  const [arrived, setArrived] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [slot, setSlot] = useState<{ day: string; time: string } | null>(null);
  const [booked, setBooked] = useState(14);
  const [rooms, setRooms] = useState([1, 0, 2]);
  const [rota, setRota] = useState<Record<string, string[]>>({
    a: ["d", "d", "d", "off", "off", "n", "n"],
    b: ["n", "n", "off", "off", "d", "d", "d"],
    c: ["off", "d", "d", "d", "l", "l", "off"],
  });
  const [assign, setAssign] = useState<Record<string, string | null>>({});
  const [decided, setDecided] = useState<{ state: WorkState; words: string; note?: string } | null>(
    null,
  );
  const [paid, setPaid] = useState(0);
  const [stock, setStock] = useState(26);
  const hits = q.trim()
    ? f.queue
        .filter((p) => `${p.name} ${p.code}`.toLowerCase().includes(q.trim().toLowerCase()))
        .slice(0, 5)
    : [];
  const charges = [
    { key: "1", item: "Sample consultation fee", amount: 20000 },
    { key: "2", item: "Sample test", qty: 2, amount: 30000 },
    { key: "3", item: "Sample file fee", amount: 5000, waived: "Waived" },
  ];
  const total = 50000;
  return (
    <Grid>
      <Ex
        wide
        title="QueueRow and WaitMeter"
        note="The line for a clinic, from the clinic-floor fixture. The 30-minute target is a sample. Call the next patient."
      >
        <div>
          {waiting.map((p, i) => {
            const isCalled = called.includes(p.id);
            return (
              <QueueRow
                key={p.id}
                position={i + 1}
                name={p.name}
                who={p.who}
                code={p.code}
                triage={<TriageTag level={p.level}>{p.levelText}</TriageTag>}
                wait={
                  <WaitMeter
                    minutes={Math.round(p.waitedMs / 60000)}
                    target={30}
                    words={{ waited: (m) => `${m} min`, over: (m) => `${m} min over target` }}
                  />
                }
                step={
                  isCalled
                    ? { state: "doing", words: "Called" }
                    : { state: p.stepState, words: p.stepWords }
                }
                action={
                  <Button
                    size="s"
                    tone={isCalled ? "ghost" : "secondary"}
                    onClick={() => {
                      setCalled(isCalled ? called.filter((x) => x !== p.id) : [...called, p.id]);
                      say(isCalled ? `Returned ${p.name} to the line` : `Called ${p.name}`);
                    }}
                  >
                    {isCalled ? "Undo" : "Call"}
                  </Button>
                }
              />
            );
          })}
        </div>
      </Ex>
      <Ex
        title="CheckInForm"
        note="Submit it empty to see what it asks for. A filled form joins the list underneath."
      >
        <Col>
          <CheckInForm
            value={checkIn}
            onChange={setCheckIn}
            today={new Date()}
            payers={[
              { value: "self", label: "Paying for self" },
              { value: "insurance", label: "Insurance" },
              { value: "waiver", label: "Waiver" },
            ]}
            onSubmit={(v) => {
              setArrived((a) => [`${v.name} · ${hhmm()}`, ...a]);
              setCheckIn({ ...EMPTY_CHECK_IN, payer: "self" });
              say(`Checked in ${v.name}`);
            }}
            words={{
              name: "Full name",
              dob: "Date of birth",
              phone: "Phone",
              reason: "Reason for coming",
              payer: "Who pays",
              submit: "Check in",
              needName: "Enter the patient’s name.",
              needReason: "Say why they came, in their words.",
              day: "Day",
              month: "Month",
              year: "Year",
              estimated: "Estimated",
              age: (y) => `${y} years old`,
            }}
          />
          {arrived.length ? <Out>Checked in: {arrived.join("; ")}</Out> : null}
        </Col>
      </Ex>
      <Ex
        title="PatientSearch"
        note="Search the clinic-floor fixture by name or number. Try a letter, then something that matches nobody."
      >
        <PatientSearch
          query={q}
          onQuery={setQ}
          hits={hits.map((p) => ({
            id: p.id,
            name: p.name,
            who: p.who,
            code: p.code,
            note: p.clinic,
          }))}
          onPick={(id) => say(`Opened ${f.queue.find((p) => p.id === id)?.name}`)}
          onRegister={(name) => {
            setCheckIn({ ...checkIn, name });
            say(`Started a registration for “${name}”`);
          }}
          words={{
            label: "Find a patient",
            placeholder: "Name or patient number",
            start: "Type a name or a number.",
            none: (x) => `Nobody matches “${x}”.`,
            register: "Register as a new patient",
            found: (n) => `${n} found`,
          }}
        />
      </Ex>
      <Ex title="BookingSlotPicker" note="A taken slot stays in place and says so. Sample times.">
        <Col>
          <BookingSlotPicker
            label="Appointment time"
            none="Clinic closed"
            value={slot}
            onChange={setSlot}
            days={[
              {
                key: "Mon",
                label: "Monday",
                slots: [
                  { time: "08:00", taken: "Taken" },
                  { time: "08:30" },
                  { time: "09:00" },
                  { time: "09:30", taken: "Taken" },
                ],
              },
              {
                key: "Tue",
                label: "Tuesday",
                slots: [{ time: "08:00" }, { time: "08:30" }, { time: "10:00" }],
              },
              { key: "Wed", label: "Wednesday", slots: [] },
            ]}
          />
          <Row>
            <Button
              tone="primary"
              disabledReason={slot ? undefined : "Choose a time first"}
              onClick={() => {
                say(`Booked ${slot!.day} at ${slot!.time}`);
                setBooked((b) => Math.min(20, b + 1));
                setSlot(null);
              }}
            >
              Book {slot ? `${slot.day} ${slot.time}` : ""}
            </Button>
          </Row>
        </Col>
      </Ex>
      <Ex
        title="ClinicCard and RoomStatus"
        note="Booking above fills the clinic. Press a room to move it through its states."
      >
        <Col>
          <ClinicCard
            name={f.clinics[0]!.name}
            room={f.clinics[0]!.room}
            lead={f.clinics[0]!.doctors[0]}
            booked={booked}
            capacity={20}
            state={
              booked >= 20 ? { state: "done", words: "Full" } : { state: "live", words: "Open" }
            }
            words={{ booked: (b, c) => `${b} of ${c} booked (sample capacity)` }}
          />
          <div>
            {rooms.map((r, i) => (
              <RoomStatus
                key={i}
                name={`Room ${i + 1}`}
                state={ROOM[r]!}
                who={r === 1 ? "Doctor B (sample)" : undefined}
                action={
                  <Button
                    size="s"
                    tone="ghost"
                    onClick={() =>
                      setRooms(rooms.map((x, j) => (j === i ? (x + 1) % ROOM.length : x)))
                    }
                  >
                    Change
                  </Button>
                }
              />
            ))}
          </div>
        </Col>
      </Ex>
      <Ex
        title="StaffRow and RoleTag"
        note="A role is a place label in a cool hue, never a health colour."
      >
        <div>
          <StaffRow
            name="Nurse A"
            role={<RoleTag hue="sky">Nurse</RoleTag>}
            place="Sample ward"
            shift={{ state: "live", words: "On shift" }}
            action={
              <Button size="s" tone="ghost" onClick={() => say("Paged Nurse A")}>
                Page
              </Button>
            }
          />
          <StaffRow
            name="Doctor B"
            role={<RoleTag hue="violet">Doctor</RoleTag>}
            place="Medical outpatients"
            shift={{ state: "live", words: "On shift" }}
            action={
              <Button size="s" tone="ghost" onClick={() => say("Paged Doctor B")}>
                Page
              </Button>
            }
          />
          <StaffRow
            name="Clerk C"
            role={<RoleTag hue="plum">Reception</RoleTag>}
            place="Front desk"
            shift={{ state: "todo", words: "Off" }}
          />
        </div>
      </Ex>
      <Ex
        wide
        title="RosterGrid"
        note="Press a cell to step through day, night, leave and off. The count on duty each day follows."
      >
        <RosterGrid
          label="Ward rota"
          days={DAYS}
          staff={STAFF}
          kinds={KINDS}
          value={rota}
          onChange={(id, day, kind) =>
            setRota((r) => ({ ...r, [id]: r[id]!.map((x, i) => (i === day ? kind : x)) }))
          }
          words={{
            staff: "Staff",
            onDuty: "On duty",
            cell: (n, d, s) => `${n}, ${d}: ${s}. Press to change.`,
          }}
        />
      </Ex>
      <Ex
        wide
        title="AssignmentBoard"
        note="Share patients between nurses with each card’s own list: no dragging. A load over the sample limit of 2 is said in bold."
      >
        <AssignmentBoard
          label="Assignments"
          people={STAFF.map((s) => ({ ...s, limit: 2 }))}
          items={f.queue.slice(0, 6).map((p) => ({
            id: p.id,
            title: p.name,
            note: p.who,
            tag: <TriageTag level={p.level}>{p.levelText}</TriageTag>,
          }))}
          value={assign}
          onAssign={(id, person) => setAssign((a) => ({ ...a, [id]: person }))}
          words={{
            unassigned: "Unassigned",
            moveTo: (t) => `Assign ${t} to`,
            none: "Nobody yet",
            load: (n, limit) => (limit != null ? `${n} of ${limit}` : `${n}`),
          }}
        />
      </Ex>
      <Ex title="ApprovalItem" note="Approving is one press. Rejecting asks for the reason first.">
        <Col>
          <ApprovalItem
            title="Sample request: join as a nurse"
            by="Nurse D (sample)"
            at="Today 07:30"
            facts={[
              { label: "Licence", value: <Code>SAMPLE-0001</Code> },
              { label: "Ward asked for", value: "Sample ward" },
            ]}
            decided={decided ?? undefined}
            onApprove={() => {
              setDecided({ state: "done", words: "Approved" });
              say("Request approved");
            }}
            onReject={(reason) => {
              setDecided({ state: "todo", words: "Rejected", note: `Reason given: ${reason}` });
              say("Request rejected");
            }}
            words={{
              approve: "Approve",
              reject: "Reject",
              reason: "Reason for rejecting",
              needReason: "Give a reason. The person who asked will read it.",
              confirmReject: "Reject with this reason",
              back: "Back",
            }}
          />
          {decided ? (
            <div>
              <Button size="s" tone="ghost" onClick={() => setDecided(null)}>
                Reset
              </Button>
            </div>
          ) : null}
        </Col>
      </Ex>
      <Ex
        title="PaymentLine and Receipt"
        note="Sample charges. The part adds up the lines; a waived line counts as nothing. Take a payment."
      >
        <Receipt
          title="Sample receipt"
          number="SAMPLE-RCT-001"
          lines={charges}
          paid={paid}
          method={paid ? "Cash" : undefined}
          words={{ total: "Total", paid: "Paid", due: "Still to pay", settled: "Settled" }}
          action={
            <Row>
              <Button
                size="s"
                disabledReason={paid >= total ? "Nothing left to pay" : undefined}
                onClick={() => {
                  setPaid(Math.min(total, paid + 20000));
                  say("Took 20,000 UGX");
                }}
              >
                Take 20,000
              </Button>
              <Button
                size="s"
                tone="primary"
                disabledReason={paid >= total ? "Nothing left to pay" : undefined}
                onClick={() => {
                  setPaid(total);
                  say("Paid in full");
                }}
              >
                Pay in full
              </Button>
              <Button size="s" tone="ghost" onClick={() => setPaid(0)}>
                Reset
              </Button>
            </Row>
          }
        />
      </Ex>
      <Ex
        title="StockLine"
        note="Sample items against a sample reorder level. Issue some and watch the line change its words."
      >
        <div>
          <StockLine
            item="Sample item A"
            unit="boxes"
            onHand={stock}
            reorderAt={10}
            expiry="Sample expiry"
            words={{ low: "Low", out: "Out of stock", reorderAt: (n) => `Reorder at ${n}` }}
            action={
              <Row>
                <Button
                  size="s"
                  disabledReason={stock <= 0 ? "None left to issue" : undefined}
                  onClick={() => {
                    setStock(Math.max(0, stock - 8));
                    say("Issued 8 boxes");
                  }}
                >
                  Issue 8
                </Button>
                <Button size="s" tone="ghost" onClick={() => setStock(26)}>
                  Restock
                </Button>
              </Row>
            }
          />
          <StockLine
            item="Sample item B"
            unit="packs"
            onHand={7}
            reorderAt={10}
            words={{ low: "Low", out: "Out of stock", reorderAt: (n) => `Reorder at ${n}` }}
          />
          <StockLine
            item="Sample item C"
            unit="units"
            onHand={0}
            reorderAt={5}
            words={{ low: "Low", out: "Out of stock", reorderAt: (n) => `Reorder at ${n}` }}
          />
        </div>
      </Ex>
      <Ex
        title="ReportTile"
        note="Counts from the clinic-floor fixture; the trend lines are sample shapes."
      >
        <div className="grid gap-3 @md:grid-cols-2">
          <ReportTile
            title="On the floor now"
            value={f.queue.filter((p) => p.step !== "done").length}
            unit="people"
            period="This morning"
            trend={[3, 6, 9, 12, 10, 13, 15]}
            open="Open report"
            onOpen={() => say("Opened the floor report")}
          />
          <ReportTile
            title="Longest wait"
            value={f.longest}
            period="This morning"
            trend={[10, 14, 12, 20, 26, 24, 31]}
            open="Open report"
            onOpen={() => say("Opened the waits report")}
          />
        </div>
      </Ex>
      <Ex
        wide
        title="ActivityFeed"
        note="Live: this is everything you have done on this page, newest first."
      >
        <ActivityFeed label="Activity" items={feed} empty="Nothing yet. Press something above." />
      </Ex>
    </Grid>
  );
}

/* ─── The page ──────────────────────────────────────────────────────────────────────────────────────── */

/* ─── Glance parts ──────────────────────────────────────────────────────────────────────────────────── */

const clock = (m: number) => `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, "0")}`;

function GlanceParts() {
  const say = useSay();
  const [queue, setQueue] = useState([
    {
      key: "a",
      group: "Sample · co-sign",
      title: "Nurse B’s entry, 10:20",
      sub: "Waiting for a second signature",
    },
    {
      key: "b",
      group: "Sample · porter job",
      title: "Bed 4 to X-ray",
      sub: "Asked 10:05 by Nurse A",
    },
    {
      key: "c",
      group: "Sample · approval",
      title: "Leave request, Doctor C",
      sub: "Two days next week",
    },
  ]);
  const [round, setRound] = useState(2);
  const stops = ["Bed 1", "Bed 2", "Bed 3", "Bed 4", "Bed 5", "Room 6"].map((code, i) => ({
    id: code,
    code,
    name: `Sample patient ${i + 1}`,
    state: (i < round ? "done" : i === round ? "now" : "todo") as "done" | "now" | "todo",
  }));
  const rooms = ["Clinic room 1", "Clinic room 2", "Clinic room 3", "Clinic room 4"].map(
    (code, i) => ({
      id: code,
      code: `R${i + 1}`,
      name: code,
      state: (i === 0 ? "done" : i === 1 ? "now" : "todo") as "done" | "now" | "todo",
    }),
  );
  const people = [
    {
      id: "1",
      name: "Nurse A",
      role: "Sample · ward nurse",
      hue: "sky" as const,
      status: { words: "On shift", live: true },
    },
    {
      id: "2",
      name: "Nurse B",
      role: "Sample · nurse in charge",
      hue: "sky" as const,
      status: { words: "On shift", live: true },
    },
    {
      id: "3",
      name: "Doctor C",
      role: "Sample · medical officer",
      hue: "violet" as const,
      status: { words: "Ward round", live: true },
    },
    {
      id: "4",
      name: "Doctor D",
      role: "Sample · consultant",
      hue: "violet" as const,
      status: { words: "On call tonight" },
    },
    { id: "5", name: "Porter E", role: "Sample · porter", hue: "slate" as const },
  ];
  return (
    <Grid>
      <Ex
        title="FloatCard · a bed"
        note="Rest on it or press it: it unfolds over its neighbours. A flagged patient fills with the flag."
      >
        <div className="grid grid-cols-2 gap-2">
          {[
            {
              bed: "Bed 3",
              name: "Sample patient 1",
              tone: "critical" as const,
              word: "Emergency review",
              news: 7,
            },
            { bed: "Bed 5", name: "Sample patient 2", tone: null, word: "Routine", news: 1 },
          ].map((b) => (
            <FloatCard
              key={b.bed}
              tone={b.tone}
              label={`${b.bed}, ${b.name}`}
              glance={
                <span className="flex flex-col gap-0.5">
                  <span className="text-ui font-semibold">
                    {b.bed} · {b.name}
                  </span>
                  <span className="text-cap">
                    NEWS2 {b.news} · {b.word}
                  </span>
                </span>
              }
              facts={[
                { label: "Nurse", value: "Nurse A (sample)" },
                { label: "Next vitals", value: "12:00" },
                { label: "Tests pending", value: "None" },
              ]}
              actions={
                <Button size="s" tone="primary" onClick={() => say(`Opened ${b.bed}`)}>
                  Open
                </Button>
              }
            />
          ))}
        </div>
      </Ex>
      <Ex
        title="FloatCard · a person and an order"
        note="The same part for anything with a short and a long form."
      >
        <div className="grid grid-cols-2 gap-2">
          <FloatCard
            label="Doctor C"
            glance={
              <span className="flex items-center gap-2">
                <Avatar name="Doctor C" size="s" hue="violet" />
                <span className="flex flex-col">
                  <span className="text-ui font-medium">Doctor C</span>
                  <span className="text-cap text-tk-ink-3">Sample · ward round</span>
                </span>
              </span>
            }
            facts={[
              { label: "Bleep", value: "Sample 214" },
              { label: "Until", value: "17:00" },
            ]}
            actions={
              <Button size="s" onClick={() => say("Calling Doctor C")}>
                Call
              </Button>
            }
          />
          <FloatCard
            label="X-ray order"
            glance={
              <span className="flex flex-col">
                <span className="text-ui font-medium">Chest X-ray</span>
                <span className="text-cap text-tk-ink-3">Sample order · waiting for porter</span>
              </span>
            }
            facts={[
              { label: "Asked", value: "10:05 by Doctor C" },
              { label: "Where", value: "Radiology" },
            ]}
          />
        </div>
      </Ex>
      <Ex
        title="PeopleStack"
        note="Who is on duty, who is in a room, who has read a note. Press to unfold."
      >
        <Row>
          <PeopleStack words={`${people.length} on duty`} people={people} align="start" />
          <PeopleStack words="2 read this note" people={people.slice(2, 4)} align="start" />
        </Row>
      </Ex>
      <Ex
        title="FlagTiles"
        note="Vitals from the NEWS2 engine; a non-clinical tally uses the same tiles unflagged."
      >
        <Col>
          <FlagTiles
            label="Sample vitals"
            items={[
              {
                label: "Breathing",
                value: "24",
                flag: "critical",
                word: "high",
                was: "was 20 at 06:00",
              },
              {
                label: "SpO₂",
                value: "94%",
                flag: "caution",
                word: "low",
                was: "was 96% at 06:00",
              },
              { label: "Pulse", value: "88", was: "was 90 at 06:00" },
              { label: "Temp", value: "37.1°" },
            ]}
          />
          <FlagTiles
            label="Sample shift tally"
            cols={3}
            items={[
              { label: "Admitted", value: "3" },
              { label: "Discharged", value: "2" },
              { label: "Transfers out", value: "1" },
            ]}
          />
        </Col>
      </Ex>
      <Ex
        title="TrendChip"
        note="A value, its direction in words, the one before and a small line. The arrow never means better or worse."
      >
        <Row>
          <TrendChip
            label="Breathing"
            unit="/min"
            value={24}
            prev={20}
            prevAt="06:00"
            series={[18, 19, 20, 22, 24]}
            flag="critical"
            word="high"
          />
          <TrendChip
            label="Weight · sample"
            unit="kg"
            value={70.5}
            prev={72}
            prevAt="Mon"
            series={[73, 72.4, 72, 71.2, 70.5]}
          />
          <TrendChip label="Queue · sample" value={9} prev={9} prevAt="10:00" />
        </Row>
      </Ex>
      <Ex
        title="DueClock"
        note="Fills through its interval; late is said in words and weight, not red."
      >
        <Row>
          <DueClock label="Vitals" nowMin={690} dueMin={720} everyMin={240} clock={clock} />
          <DueClock
            label="Turn the patient"
            nowMin={690}
            dueMin={690}
            everyMin={120}
            clock={clock}
          />
          <DueClock label="Dose" nowMin={690} dueMin={660} everyMin={360} clock={clock} />
          <DueClock label="Next clinic" nowMin={690} dueMin={840} everyMin={240} clock={clock} />
        </Row>
      </Ex>
      <Ex
        title="RoundStrip"
        note="A ward round, a drug round, a clinic list. Press Next to move the round."
      >
        <Col>
          <RoundStrip
            label="Sample ward round"
            stops={stops}
            current={stops[round]?.id}
            onPick={(id) => say(`Went to ${id}`)}
          />
          <Row>
            <Button size="s" onClick={() => setRound((r) => Math.min(stops.length, r + 1))}>
              Next
            </Button>
            <Button size="s" tone="ghost" onClick={() => setRound(0)}>
              Start again
            </Button>
          </Row>
          <RoundStrip label="Sample clinic rooms" stops={rooms} />
        </Col>
      </Ex>
      <Ex
        title="ShiftRibbon"
        note="One person's or one room's day on a line, with the now line and the same in words."
      >
        <Col>
          <ShiftRibbon
            label="Sample doctor's day"
            from={8}
            to={20}
            now={690}
            clock={clock}
            items={[
              { id: "a", start: 480, end: 510, title: "Handover", hue: "cyan" },
              { id: "b", start: 540, end: 780, title: "Ward round", hue: "violet" },
              { id: "c", start: 840, end: 900, title: "Teaching", hue: "sky" },
              { id: "d", start: 1020, end: 1200, title: "On call", hue: "plum" },
            ]}
          />
          <ShiftRibbon
            label="Sample theatre"
            from={8}
            to={18}
            now={690}
            clock={clock}
            items={[
              { id: "a", start: 510, end: 630, title: "List 1" },
              { id: "b", start: 660, end: 780, title: "List 2" },
              { id: "c", start: 840, end: 960, title: "List 3" },
            ]}
          />
        </Col>
      </Ex>
      <Ex
        title="ResultCompare"
        note="A value beside the one before it. Sample values; no reference range is invented."
      >
        <Col>
          <ResultCompare
            test="Weight · sample"
            unit="kg"
            now={{ value: 70.5, at: "Today 08:00" }}
            before={{ value: 72, at: "Mon 08:00" }}
          />
          <ResultCompare
            test="Fluid balance · sample"
            unit="ml"
            now={{ value: 650, at: "Today" }}
            before={{ value: 650, at: "Yesterday" }}
          />
          <ResultCompare test="Pain score · sample" now={{ value: 3, at: "11:00" }} />
        </Col>
      </Ex>
      <Ex
        title="PatientActions"
        note="The main actions with their keys. Press C, P or O on this page to try them."
      >
        <PatientActions
          label="Actions for a sample patient"
          actions={[
            {
              id: "chart",
              label: "Open chart",
              key: "c",
              primary: true,
              onAct: () => say("Opened the chart"),
            },
            { id: "rx", label: "Prescribe", key: "p", onAct: () => say("Opened Prescribe") },
            { id: "order", label: "Order", key: "o", onAct: () => say("Opened Order") },
            {
              id: "up",
              label: "Call up",
              key: "u",
              disabledReason: "Nobody above you is on duty",
              onAct: () => say("Called up"),
            },
          ]}
        />
      </Ex>
      <Ex
        title="SideLayout and ActionQueue"
        note="Wide, the side panel stays in view and scrolls on its own. Each queue item has one button."
        wide
      >
        <SideLayout
          sideLabel="Sample queue"
          width="18rem"
          main={
            <Card>
              <p className="text-ui text-tk-ink-2 m-0">
                The main column: a list or a table goes here.
              </p>
            </Card>
          }
          side={
            <Card flush>
              <CardHead title="Waiting for you" count={queue.length} />
              <ActionQueue
                label="Waiting for you"
                empty="Nothing is waiting for you"
                items={queue.map((q) => ({
                  ...q,
                  action: (
                    <Button
                      size="s"
                      onClick={() => {
                        setQueue((x) => x.filter((y) => y.key !== q.key));
                        say(`Done: ${q.title}`);
                      }}
                    >
                      Done
                    </Button>
                  ),
                }))}
              />
            </Card>
          }
        />
      </Ex>
    </Grid>
  );
}

const NAV: [string, string][] = [
  ["foundations", "Foundations"],
  ["controls", "Controls"],
  ["structure", "Structure"],
  ["data", "Data display"],
  ["feedback", "Feedback"],
  ["lists", "Clinical lists"],
  ["recording", "Recording"],
  ["reading", "Reading and safety"],
  ["ops", "Operations"],
  ["glance", "Glance"],
];
type Theme = "auto" | "light" | "dark";

export function PartsSite() {
  const [theme, setTheme] = useState<Theme>("auto");
  const toasts = useToasts();
  const [feed, setFeed] = useState<Activity[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([
    { key: "0", at: "Sample", who: "Doctor B (sample)", what: "wrote the note" },
  ]);
  useEffect(() => {
    if (theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);
  const say = (text: string) => {
    toasts.push(text);
    setFeed((x) =>
      [
        {
          key: String(Date.now() + Math.random()),
          who: "You",
          what: text.charAt(0).toLowerCase() + text.slice(1),
          at: hhmm(),
        },
        ...x,
      ].slice(0, 30),
    );
  };
  const log = (what: string, from?: string, to?: string) => {
    setAudit((x) => [...x, { key: String(x.length), at: hhmm(), who: "You", what, from, to }]);
    say(`Audit: ${what}`);
  };
  return (
    <Say.Provider value={say}>
      <div className="bg-tk-bg font-tk text-ui text-tk-ink min-h-dvh antialiased">
        <header
          data-tk-noprint
          className="border-tk-line bg-tk-surface sticky top-0 z-20 flex flex-wrap items-center gap-x-4 gap-y-1 border-b px-4 py-2"
        >
          <span className="text-body text-tk-ink font-semibold">Tether Kit parts</span>
          <Label>Staff · prototype</Label>
          <nav aria-label="Sections" className="flex flex-wrap gap-x-3 gap-y-1">
            {NAV.map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                className="rounded-mark text-ui text-tk-ink-2 hover:text-tk-ink no-underline"
              >
                {label}
              </a>
            ))}
          </nav>
          <span className="ml-auto">
            <Segments
              label="Theme"
              value={theme}
              onChange={setTheme}
              options={[
                { value: "auto", label: "Auto" },
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
            />
          </span>
        </header>
        <main className="mx-auto flex max-w-7xl flex-col gap-8 px-4 pt-8 pb-24">
          <div className="flex flex-col gap-2">
            <h1 className="text-fig text-tk-ink m-0 font-semibold">Every part, live</h1>
            <p className="text-body text-tk-ink-2 m-0 max-w-2xl">
              The staff-side parts built after the first cut: controls, structure, data display,
              feedback, clinical parts and operations parts. Nothing here is a picture. Type, press,
              tick, sort and sign; what you do is confirmed in a toast and kept in the activity feed
              at the bottom. Patient names come from the product&apos;s fixtures, the NEWS2 score
              from its engine, and anything else is marked as a sample.
            </p>
            <p className={cx("text-cap text-tk-ink-3 m-0", NUM)}>
              92 parts · staff side only · clinical systems are not in this set
            </p>
          </div>
          <Sec id="foundations" title="Foundations">
            <Foundations />
          </Sec>
          <Sec
            id="controls"
            title="Controls"
            lead="What staff type and choose with. Each shows the value it is holding underneath."
          >
            <Controls />
          </Sec>
          <Sec
            id="structure"
            title="Structure"
            lead="The frame of a staff screen: navigation, headers, panes and steps."
          >
            <Structure />
          </Sec>
          <Sec
            id="data"
            title="Data display"
            lead="Dense reading: tables, lists, boards and charts."
          >
            <DataParts />
          </Sec>
          <Sec id="feedback" title="Feedback and overlays" lead="How the screen answers back.">
            <Feedback />
          </Sec>
          <Sec
            id="lists"
            title="Clinical parts: lists and lines"
            lead="The record’s repeating lines. Each says when something is missing, and health colour appears only on the patient’s state."
          >
            <ClinicalLists />
          </Sec>
          <Sec
            id="recording"
            title="Clinical parts: recording"
            lead="Entering observations, fluids, doses and findings."
          >
            <Recording />
          </Sec>
          <Sec
            id="reading"
            title="Clinical parts: reading and safety"
            lead="Handover, visits, standing risks, signatures and the audit trail."
          >
            <Reading audit={audit} log={log} />
          </Sec>
          <Sec
            id="ops"
            title="Operations parts"
            lead="Front desk, rooms, rota, approvals, money and stock."
          >
            <Ops feed={feed} />
          </Sec>
          <Sec
            id="glance"
            title="Glance parts"
            lead="Parts first built in the ward desk, kept general: each is shown in more than one use."
          >
            <GlanceParts />
          </Sec>
        </main>
        <ToastRegion items={toasts.items} onDismiss={toasts.dismiss} />
      </div>
    </Say.Provider>
  );
}
