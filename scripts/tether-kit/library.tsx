import type { AccordionItem, DateRange, Signature, TreeNode } from "@/components/tether-kit";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import {
  BedDoubleIcon,
  Building2Icon,
  CalendarDaysIcon,
  ChevronDownIcon,
  ClipboardListIcon,
  CloudOffIcon,
  FileTextIcon,
  InboxIcon,
  LayoutGridIcon,
  ListIcon,
  PlusIcon,
  RefreshCwIcon,
  StethoscopeIcon,
  UserRoundIcon,
  UsersRoundIcon,
} from "lucide-react";

import {
  Accordion,
  ApprovalItem,
  AuditTrail,
  Avatar,
  Banner,
  Breadcrumb,
  Button,
  Calendar,
  Card,
  CardHead,
  Checkbox,
  Chip,
  ChoiceCards,
  Combobox,
  Composer,
  ContextMenu,
  CopyLine,
  Count,
  CountStepper,
  DataTable,
  DatePicker,
  DateRangePicker,
  Dialog,
  Disclosure,
  Divider,
  EmptyState,
  Field,
  FlagTiles,
  Grid,
  ICON,
  IconButton,
  Label,
  LineChart,
  ListRow,
  Menu,
  NodeCanvas,
  NumberInput,
  PasswordField,
  PeopleStack,
  RadioGroup,
  Receipt,
  RecordPager,
  ReportTile,
  ResultPanel,
  RoundStrip,
  Row,
  RowList,
  SearchField,
  Segments,
  Select,
  SheetTable,
  SignaturePad,
  Skeleton,
  Slider,
  SpanChart,
  Stack,
  Stat,
  StatRow,
  Switch,
  Tabs,
  Tag,
  Textarea,
  TextLink,
  ToastRegion,
  TokenInput,
  Tooltip,
  TreeNav,
  useToasts,
  ViewToggle,
  VoiceInput,
} from "@/components/tether-kit";

/**
 * The library edition's page: the general parts added in components/tether-kit/layout.tsx and library.tsx, and the
 * existing parts that were upgraded. Every name, place and message here is a sample; nothing is clinical.
 * Build: node scripts/tether-kit/build-previews.mjs <out> library
 */

function Ex({ title, use, children }: { title: string; use: string; children: ReactNode }) {
  return (
    <Card flush>
      <CardHead title={title} />
      <div className="flex flex-col gap-3 p-3">
        {children}
        <p className="text-cap text-tk-ink-3 m-0">{use}</p>
      </div>
    </Card>
  );
}
function Part({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-16 flex-col gap-3">
      <h2 className="text-title text-tk-ink m-0 font-semibold">{title}</h2>
      <div className="grid gap-3 md:grid-cols-2">{children}</div>
    </section>
  );
}
const Box = ({ children }: { children: ReactNode }) => (
  <span className="rounded-ctl border-tk-line bg-tk-sunk text-cap text-tk-ink-2 border px-2 py-1">
    {children}
  </span>
);

const TREE: TreeNode[] = [
  {
    id: "block-a",
    label: "Block A (sample)",
    icon: <Building2Icon {...ICON} />,
    count: 3,
    children: [
      { id: "ward-1", label: "Ward 1 (sample)", icon: <BedDoubleIcon {...ICON} />, count: 12 },
      { id: "ward-2", label: "Ward 2 (sample)", icon: <BedDoubleIcon {...ICON} />, count: 128 },
      {
        id: "clinics",
        label: "Clinics (sample)",
        icon: <StethoscopeIcon {...ICON} />,
        children: [
          { id: "clinic-am", label: "Morning clinic (sample)" },
          { id: "clinic-pm", label: "Afternoon clinic (sample)" },
        ],
      },
    ],
  },
  { id: "staff", label: "Staff (sample)", icon: <UsersRoundIcon {...ICON} />, count: 40 },
  { id: "documents", label: "Documents (sample)", icon: <FileTextIcon {...ICON} /> },
];

const SECTIONS: AccordionItem[] = [
  {
    id: "who",
    title: "Who can see this (sample)",
    icon: <UsersRoundIcon {...ICON} />,
    summary: "3 roles",
    body: <p className="text-ui text-tk-ink-2 m-0">Sample text for the first section.</p>,
  },
  {
    id: "when",
    title: "Opening hours (sample)",
    icon: <CalendarDaysIcon {...ICON} />,
    summary: "Set",
    body: <p className="text-ui text-tk-ink-2 m-0">Sample text for the second section.</p>,
  },
  {
    id: "forms",
    title: "Forms (sample)",
    icon: <ClipboardListIcon {...ICON} />,
    body: null,
    disabledReason: "Sample reason: set the opening hours first",
  },
];

type Theme = "auto" | "light" | "dark";
const NAV: [string, string][] = [
  ["layout", "Layout"],
  ["controls", "Controls"],
  ["inputs", "Inputs"],
  ["navigation", "Navigation"],
  ["lists", "Lists"],
  ["feedback", "Feedback"],
  ["composites", "Composites"],
  ["more", "Second set"],
  ["states", "More states"],
];
const TODAY = "2026-12-09";

export function LibrarySite() {
  const [theme, setTheme] = useState<Theme>("auto");
  useEffect(() => {
    if (theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);
  const [q, setQ] = useState("");
  const [pin, setPin] = useState("");
  const [day, setDay] = useState("2026-12-11");
  const [pick, setPick] = useState("");
  const [place, setPlace] = useState("ward-1");
  const [row, setRow] = useState("b");
  const [msg, setMsg] = useState("");
  const [sent, setSent] = useState<string | undefined>();
  const [about, setAbout] = useState([
    { id: "bed", label: "Bed 4 (sample)", icon: <BedDoubleIcon {...ICON} /> },
    { id: "who", label: "Patient A (sample)", icon: <UserRoundIcon {...ICON} /> },
  ]);
  const [at, setAt] = useState(3);
  const [seg, setSeg] = useState("day");
  const [tab, setTab] = useState("all");
  const [banner, setBanner] = useState(true);
  const [on, setOn] = useState(true);
  const toasts = useToasts();
  const [view, setView] = useState("rows");
  const [bareQ, setBareQ] = useState("");
  const [combo, setCombo] = useState<string | null>("a");
  const [range, setRange] = useState<DateRange>({ from: "2026-12-07", to: "2026-12-11" });
  const [choice, setChoice] = useState<string[]>(["walk"]);
  const [many, setMany] = useState<string[]>(["a"]);
  const [zoom, setZoom] = useState(14);
  const [node, setNode] = useState("desk");
  const [said, setSaid] = useState("");
  const [sig, setSig] = useState<Signature>(null);
  const [sig2, setSig2] = useState<Signature>({ kind: "typed", name: "Person A (sample)" });
  const [last, setLast] = useState("Nothing chosen yet (sample)");
  const [n, setN] = useState(2);
  const [num, setNum] = useState("12");
  const [radio, setRadio] = useState<string | null>("a");
  return (
    <div className="bg-tk-bg font-tk text-ui text-tk-ink min-h-dvh antialiased">
      <header className="border-tk-line bg-tk-surface sticky top-0 z-20 flex flex-wrap items-center gap-x-4 gap-y-1 border-b px-4 py-2">
        <span className="text-body text-tk-ink font-semibold">Tether Library</span>
        <Label>Staff · first edition · sample content</Label>
        <nav aria-label="Sections" className="flex flex-wrap gap-x-3 gap-y-1">
          {NAV.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className="text-ui text-tk-ink-2 hover:text-tk-ink no-underline"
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
      <main className="mx-auto flex max-w-6xl flex-col gap-6 p-4">
        <Part id="layout" title="Layout primitives">
          <Ex
            title="Stack, Row and Divider"
            use="New. Every screen: gaps come from the 4 px grid, never from a one-off margin."
          >
            <Stack gap={2}>
              <Row>
                <Box>Row</Box>
                <Box>wraps</Box>
                <Divider upright />
                <Box>when narrow</Box>
              </Row>
              <Divider label="Earlier today (sample)" />
              <Row justify="between">
                <Box>Start</Box>
                <Box>End</Box>
              </Row>
              <Divider />
              <Box>Stack: one under another</Box>
            </Stack>
          </Ex>
          <Ex
            title="Grid"
            use="New. Stat tiles, cards and panels that drop to fewer columns with no breakpoints."
          >
            <Grid min="s" gap={2}>
              {["One", "Two", "Three", "Four", "Five"].map((x) => (
                <Box key={x}>{x} (sample)</Box>
              ))}
            </Grid>
            <p className="text-ui text-tk-ink-2 m-0">
              A link in text: <TextLink href="#layout">back to the top</TextLink> or{" "}
              <TextLink href="#layout" external="opens in a new tab">
                the guide (sample)
              </TextLink>
              .
            </p>
          </Ex>
        </Part>

        <Part id="controls" title="Controls (upgraded)">
          <Ex
            title="Button and IconButton"
            use="Upgraded. A trailing icon, a full-width button, and an icon button that can be busy or say why it is off."
          >
            <Row>
              <Button tone="primary" icon={<PlusIcon {...ICON} className="size-3.5" />}>
                Add (sample)
              </Button>
              <Button trail={<ChevronDownIcon {...ICON} className="size-3.5" />}>Options</Button>
              <Button disabledReason="Sample reason: nothing is selected">Assign</Button>
              <IconButton label="Refresh" tone="secondary">
                <RefreshCwIcon {...ICON} className="size-3.5" />
              </IconButton>
              <IconButton label="Refresh" tone="secondary" busy>
                <RefreshCwIcon {...ICON} className="size-3.5" />
              </IconButton>
              <IconButton
                label="Refresh"
                tone="secondary"
                disabledReason="Sample reason: you are offline"
              >
                <RefreshCwIcon {...ICON} className="size-3.5" />
              </IconButton>
              <Menu
                label="More actions"
                onSelect={() => {}}
                items={[
                  { id: "a", label: "Rename (sample)" },
                  { id: "b", label: "Move (sample)" },
                  {
                    id: "c",
                    label: "Archive (sample)",
                    disabledReason: "Sample reason: still in use",
                  },
                ]}
              />
            </Row>
            <Button block tone="secondary">
              A full-width action (sample)
            </Button>
          </Ex>
          <Ex
            title="Choosing"
            use="Upgraded. Arrow keys move inside Segments, Tabs and Menu; a tick box, switch or chip that is off says why."
          >
            <Row>
              <Segments
                label="Range"
                value={seg}
                onChange={setSeg}
                options={[
                  { value: "day", label: "Day" },
                  { value: "week", label: "Week" },
                  { value: "month", label: "Month" },
                ]}
              />
              <Switch label="Notify me (sample)" checked={on} onChange={setOn} />
              <Switch
                label="Locked (sample)"
                checked={false}
                onChange={() => {}}
                disabledReason="Sample reason: set by your hospital"
              />
            </Row>
            <Tabs
              label="Sample views"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: "all", label: "All", count: 24 },
                { value: "mine", label: "Mine", count: 3 },
                { value: "done", label: "Done" },
              ]}
            />
            <Row align="start" gap={4}>
              <Checkbox
                label="Send a copy (sample)"
                note="A line that says what ticking it means."
              />
              <Checkbox
                label="Share outside (sample)"
                disabledReason="Sample reason: not allowed for this role"
              />
              <Chip selected={false} disabledReason="Sample reason: no slots left">
                Friday (sample)
              </Chip>
            </Row>
          </Ex>
        </Part>

        <Part id="inputs" title="Inputs">
          <Ex
            title="SearchField and PasswordField"
            use="New. Search on every list and desk; the password field on sign-in and PIN set-up."
          >
            <SearchField
              label="Search the sample list"
              placeholder="Search (sample)"
              value={q}
              onChange={setQ}
              shortcut="/"
              results={q ? "3 sample results" : undefined}
            />
            <SearchField label="Searching" value="ward" onChange={() => {}} busy />
            <Field label="Password (sample)" hint="Press the eye to check what you typed.">
              {(ids) => (
                <PasswordField {...ids} value={pin} onChange={(e) => setPin(e.target.value)} />
              )}
            </Field>
          </Ex>
          <Ex
            title="Calendar and DatePicker"
            use="New. Booking, rostering and leave: the weekday and the days around it matter. A typed date stays with DateField."
          >
            <Row align="start" gap={4}>
              <Calendar
                label="Sample day"
                value={day}
                onChange={setDay}
                today={TODAY}
                min="2026-12-03"
                unavailable={(iso) => (iso === "2026-12-25" ? "Sample reason: closed" : undefined)}
              />
              <Stack gap={2}>
                <Field label="Appointment day (sample)" hint="Opens a calendar under the button.">
                  {(ids) => (
                    <DatePicker
                      {...ids}
                      label="Appointment day"
                      placeholder="Choose a day"
                      value={pick}
                      onChange={setPick}
                      today={TODAY}
                      min={TODAY}
                    />
                  )}
                </Field>
                <Field label="With an error (sample)" error="Choose a day to go on.">
                  {(ids) => (
                    <DatePicker
                      {...ids}
                      label="Day"
                      placeholder="Choose a day"
                      value=""
                      onChange={() => {}}
                      today={TODAY}
                    />
                  )}
                </Field>
              </Stack>
            </Row>
          </Ex>
        </Part>

        <Part id="navigation" title="Navigation">
          <Ex
            title="TreeNav"
            use="New. Places inside places: wards in a block, clinics in a department, folders of documents. Arrow keys open, close and move."
          >
            <div className="max-w-xs">
              <TreeNav
                label="Sample places"
                nodes={TREE}
                current={place}
                onGo={setPlace}
                defaultExpanded={["block-a"]}
              />
            </div>
          </Ex>
          <Ex
            title="Accordion and Breadcrumb"
            use="Accordion is new: settings and long forms where one section is read at a time. Breadcrumb is upgraded: crumbs can be links."
          >
            <Breadcrumb
              items={[
                { label: "Sample hospital", onGo: () => {} },
                { label: "Wards", href: "#navigation" },
                "Ward 1",
              ]}
            />
            <Accordion label="Sample settings" items={SECTIONS} defaultOpen={["who"]} />
          </Ex>
        </Part>

        <Part id="lists" title="Lists">
          <Ex
            title="RowList and ListRow"
            use="New. Inboxes, settings, pick lists and any list of things that are opened rather than compared."
          >
            <RowList label="Sample rows" bordered>
              <ListRow
                lead={<Avatar name="Sample A" size="s" />}
                title="Person A (sample)"
                note="A line under the title"
                meta="09:30"
                onGo={() => setRow("a")}
                selected={row === "a"}
              />
              <ListRow
                lead={<InboxIcon {...ICON} className="size-3.5" />}
                title="Requests (sample)"
                meta={<Count max={99}>128</Count>}
                onGo={() => setRow("b")}
                selected={row === "b"}
              />
              <ListRow
                lead={<FileTextIcon {...ICON} className="size-3.5" />}
                title="Report (sample)"
                onGo={() => {}}
                disabledReason="Sample reason: still being prepared"
              />
              <ListRow
                title="Reminders (sample)"
                note="A row with its own control"
                action={<Switch label="Reminders" hideLabel checked={on} onChange={setOn} />}
              />
            </RowList>
          </Ex>
          <Ex
            title="DataTable while loading, and Skeleton shapes"
            use="Upgraded. A skeleton takes the shape of what is coming: rows, a card or lines."
          >
            <DataTable
              label="Sample table"
              loading="Loading the sample list"
              rows={[] as { id: string }[]}
              rowKey={(r) => r.id}
              columns={[{ key: "id", head: "Name", cell: (r) => r.id }]}
            />
            <Grid min="s" gap={2}>
              <Skeleton shape="card" label="Loading a card" />
              <Skeleton lines={3} label="Loading text" />
            </Grid>
          </Ex>
        </Part>

        <Part id="feedback" title="Feedback (upgraded)">
          <Ex
            title="Banner and EmptyState"
            use="Upgraded. A banner can carry its own icon and be dismissed; an empty state can carry an icon."
          >
            {banner ? (
              <Banner
                title="Offline (sample)."
                icon={<CloudOffIcon {...ICON} />}
                onDismiss={() => setBanner(false)}
              >
                What you write is kept on this device.
              </Banner>
            ) : (
              <Button onClick={() => setBanner(true)}>Show the banner again</Button>
            )}
            <EmptyState
              icon={<InboxIcon {...ICON} className="size-3.5" />}
              title="Nothing waiting (sample)"
              body="New requests will appear here."
              action={<Button>Refresh</Button>}
            />
          </Ex>
          <Ex
            title="Count"
            use="Upgraded. A count can be capped so it never widens its row; the full number is still read out."
          >
            <Row>
              <Tag state="doing">In progress (sample)</Tag>
              <Count>7</Count>
              <Count max={99} label="waiting">
                {128}
              </Count>
            </Row>
          </Ex>
        </Part>

        <Part id="composites" title="Composites">
          <Ex
            title="Composer"
            use="New. A handover message, a note to the ward, a reply to a request. Ctrl and Enter sends."
          >
            <Composer
              label="Message to the ward (sample)"
              placeholder="Write a message (sample)"
              value={msg}
              onChange={setMsg}
              onSend={(v) => {
                setSent(`Sent (sample): ${v.length} characters`);
                setMsg("");
              }}
              status={sent}
              context={about}
              onRemoveContext={(id) => setAbout((x) => x.filter((c) => c.id !== id))}
              onAttach={() => {}}
            />
            <Composer
              label="Sending (sample)"
              value="A sample message that is on its way."
              onChange={() => {}}
              onSend={() => {}}
              status="Sending (sample)"
              busy
            />
          </Ex>
          <Ex
            title="RecordPager in a dialog"
            use="New. Stepping through requests or results one at a time, in a centred dialog (never a side sheet)."
          >
            <Dialog
              inline
              open
              onClose={() => {}}
              title="Request (sample)"
              description="A detail dialog with its own pager."
              actions={
                <>
                  <Button>Decline</Button>
                  <Button tone="primary">Approve</Button>
                </>
              }
            >
              <Row justify="between">
                <span className="text-ui text-tk-ink-2">Sample request {at}</span>
                <RecordPager
                  index={at}
                  total={12}
                  onGo={setAt}
                  words={{
                    prev: "Previous request",
                    next: "Next request",
                    of: (i, t) => `${i} of ${t}`,
                    first: "This is the first request",
                    last: "This is the last request",
                  }}
                />
              </Row>
            </Dialog>
          </Ex>
        </Part>
        <Part id="more" title="Second set (new)">
          <Ex
            title="SpanChart"
            use="New. Things that last for days, one row each: leave on a roster, a rota month. A kind is a cool hue with a legend, never a state."
          >
            <SpanChart
              label="Sample fortnight"
              from="2026-12-07"
              days={14}
              today={TODAY}
              rows={[
                { id: "a", name: "Person A (sample)", note: "Sample role" },
                { id: "b", name: "Person B (sample)" },
                { id: "c", name: "Person C (sample)" },
              ]}
              spans={[
                {
                  id: "1",
                  row: "a",
                  start: "2026-12-08",
                  end: "2026-12-11",
                  title: "Days",
                  kind: "day",
                },
                {
                  id: "2",
                  row: "a",
                  start: "2026-12-10",
                  end: "2026-12-12",
                  title: "Course",
                  kind: "course",
                },
                {
                  id: "3",
                  row: "a",
                  start: "2026-12-15",
                  end: "2026-12-18",
                  title: "Nights",
                  kind: "night",
                },
                {
                  id: "4",
                  row: "b",
                  start: "2026-12-03",
                  end: "2026-12-09",
                  title: "Leave",
                  kind: "leave",
                },
                {
                  id: "5",
                  row: "b",
                  start: "2026-12-14",
                  end: "2026-12-24",
                  title: "Days",
                  kind: "day",
                },
              ]}
              kinds={{
                day: { label: "Day shifts (sample)", hue: "sky" },
                night: { label: "Night shifts (sample)", hue: "violet" },
                leave: { label: "Leave (sample)", hue: "slate" },
                course: { label: "Course (sample)", hue: "cyan" },
              }}
              onSpan={(id) => setLast(`Opened span ${id} (sample)`)}
            />
          </Ex>
          <Ex
            title="DateRangePicker and Slider"
            use="New. A report's period or a stretch of leave; a setting on a range that can also be typed. A slider is never for a dose."
          >
            <Field
              label="Report period (sample)"
              hint="First press is the first day, the second the last."
            >
              {(ids) => (
                <DateRangePicker
                  {...ids}
                  label="Report period"
                  placeholder="Choose the days"
                  value={range}
                  onChange={setRange}
                  today={TODAY}
                />
              )}
            </Field>
            <Field label="Days shown on the roster (sample)">
              {(ids) => (
                <Slider
                  {...ids}
                  label="Days shown"
                  value={zoom}
                  onChange={setZoom}
                  min={7}
                  max={31}
                  unit="days"
                />
              )}
            </Field>
            <Slider
              label="Locked setting (sample)"
              value={20}
              onChange={() => {}}
              min={0}
              max={100}
              step={5}
              unit="%"
              disabledReason="Sample reason: set by your hospital"
            />
          </Ex>
          <Ex
            title="ChoiceCards"
            use="New. A choice where each option needs room to explain itself: a visit type, a report to run. One, or several."
          >
            <ChoiceCards
              label="Sample kind of visit"
              value={choice}
              onChange={setChoice}
              options={[
                { value: "walk", title: "Walk-in (sample)", note: "Seen in turn", meta: "12" },
                { value: "booked", title: "Booked (sample)", note: "Has a time", meta: "8" },
                {
                  value: "review",
                  title: "Review (sample)",
                  disabledReason: "Sample reason: no clinic today",
                },
              ]}
            />
            <ChoiceCards
              multiple
              label="Sample reports"
              value={many}
              onChange={setMany}
              options={[
                { value: "a", title: "Report A (sample)", note: "A line about it" },
                { value: "b", title: "Report B (sample)", note: "A line about it" },
              ]}
            />
          </Ex>
          <Ex
            title="ContextMenu and a toast with an action"
            use="New. A right-click (or Shift and F10) opens the same actions as the row's own menu. A toast may offer one way back."
          >
            <ContextMenu
              label="Row actions"
              onSelect={(id) => setLast(`Chose "${id}" from the context menu (sample)`)}
              items={[
                { id: "open", label: "Open (sample)" },
                { id: "move", label: "Move (sample)" },
                {
                  id: "archive",
                  label: "Archive (sample)",
                  disabledReason: "Sample reason: still in use",
                },
              ]}
            >
              <RowList label="Sample rows with a context menu" bordered>
                <ListRow
                  title="Right-click this row (sample)"
                  note="Or focus it and press Shift and F10"
                  onGo={() => {}}
                />
              </RowList>
            </ContextMenu>
            <p role="status" className="text-cap text-tk-ink-2 m-0">
              {last}
            </p>
            <Row>
              <Button
                onClick={() =>
                  toasts.push("Moved to Ward 2 (sample)", {
                    label: "Undo",
                    onAct: () => setLast("Undone (sample)"),
                  })
                }
              >
                Move and show a toast
              </Button>
              <ToastRegion
                inline
                onDismiss={() => {}}
                items={[
                  { id: 0, text: "Archived (sample)", action: { label: "Undo", onAct: () => {} } },
                ]}
              />
            </Row>
          </Ex>
          <Ex
            title="NodeCanvas"
            use="New, first edition. A small map of linked things: shows, pans and selects; it does not edit. Arrow keys move between nodes."
          >
            <NodeCanvas
              label="Sample map"
              selected={node}
              onSelect={setNode}
              height={240}
              nodes={[
                { id: "desk", label: "Front desk (sample)", note: "Start", x: 16, y: 20 },
                { id: "triage", label: "Triage (sample)", x: 200, y: 20 },
                { id: "clinic", label: "Clinic (sample)", x: 200, y: 98 },
                { id: "lab", label: "Lab (sample)", x: 16, y: 176 },
                { id: "pharmacy", label: "Pharmacy (sample)", x: 200, y: 176 },
              ]}
              edges={[
                { from: "desk", to: "triage" },
                { from: "triage", to: "clinic" },
                { from: "clinic", to: "lab" },
                { from: "clinic", to: "pharmacy" },
              ]}
            />
          </Ex>
          <Ex
            title="LineChart with a read-out"
            use="Upgraded. The value under the pointer; with focus, Left and Right read the same values. Ink only: it does not judge."
          >
            <LineChart
              label="Visits by hour (sample)"
              unit="visits"
              readout={{ label: "Read the visits by hour", gap: "No entry" }}
              points={[
                { at: "08:00", value: 4 },
                { at: "09:00", value: 9 },
                { at: "10:00", value: 12 },
                { at: "11:00", value: null },
                { at: "12:00", value: 7 },
                { at: "13:00", value: 5 },
              ]}
            />
          </Ex>
          <Ex
            title="VoiceInput"
            use="New. Speak instead of type, where the browser can. It hands words to a field to read and correct; it never sends."
          >
            <VoiceInput onText={(t) => setSaid((x) => (x ? `${x} ${t}` : t))} />
            <Textarea
              aria-label="What was heard (sample)"
              value={said}
              onChange={(e) => setSaid(e.target.value)}
              placeholder="What you say appears here to check (sample)"
            />
            <Divider label="Its other states, drawn (sample)" />
            <VoiceInput state="listening" onText={() => {}} />
            <VoiceInput state="denied" onText={() => {}} />
            <VoiceInput state="unsupported" onText={() => {}} />
          </Ex>
          <Ex
            title="SignaturePad"
            use="New. A mark drawn or a name typed, with an unsigned state and Clear. It records a mark; it does not prove who made it. Clinical signing stays with PIN."
          >
            <SignaturePad label="Signature (sample)" value={sig} onChange={setSig} />
            <Divider label="Typed (sample)" />
            <SignaturePad label="Typed signature (sample)" value={sig2} onChange={setSig2} />
          </Ex>
        </Part>

        <Part id="states" title="More states on older parts (upgraded)">
          <Ex
            title="Fields that are off say why"
            use="Upgraded. Select, Textarea, Input, NumberInput, CountStepper, Combobox and RadioGroup options take a disabledReason."
          >
            <Field label="Locked choice (sample)" hint="Sample reason: set at registration">
              {(ids) => (
                <Select
                  {...ids}
                  disabledReason="Sample reason: set at registration"
                  defaultValue="a"
                >
                  <option value="a">Option A (sample)</option>
                  <option value="b">Option B (sample)</option>
                </Select>
              )}
            </Field>
            <Textarea
              aria-label="Locked note (sample)"
              rows={2}
              value="A sample note that cannot be changed."
              disabledReason="Sample reason: the record is closed"
            />
            <Row align="start" gap={4}>
              <span className="w-40">
                <NumberInput label="Sample count" unit="items" value={num} onChange={setNum} />
              </span>
              <span className="w-40">
                <NumberInput
                  label="Locked count"
                  unit="items"
                  value="5"
                  onChange={() => {}}
                  disabledReason="Sample reason: stock is being counted"
                />
              </span>
              <CountStepper label="People (sample)" value={n} onChange={setN} min={0} max={3} />
            </Row>
            <RadioGroup
              label="Sample options"
              value={radio}
              onChange={setRadio}
              options={[
                { value: "a", label: "Option A (sample)", note: "A line about it" },
                {
                  value: "b",
                  label: "Option B (sample)",
                  disabledReason: "Sample reason: not open today",
                },
              ]}
            />
          </Ex>
          <Ex
            title="Loading, a failed photo, a fold and a hint"
            use="Upgraded. Stat and Card have a loading form; an Avatar falls back to initials; Disclosure unfolds in place; a Tooltip closes on Esc."
          >
            <StatRow>
              <Stat label="Waiting (sample)" value={12} unit="people" />
              <Stat label="Seen today (sample)" value="" loading="Loading the figure" />
            </StatRow>
            <Card loading="Loading the card" />
            <Row>
              <Avatar name="Sample Person" photo="missing-photo.jpg" />
              <span className="text-cap text-tk-ink-3">
                A photo that fails to load falls back to initials.
              </span>
              <Tooltip text="A sample hint. Esc puts it away.">
                {(p) => <Button {...p}>Hover or focus me</Button>}
              </Tooltip>
            </Row>
            <Card flush>
              <Disclosure title="A section that folds (sample)" summary="2 lines">
                <p className="text-ui text-tk-ink-2 m-0">Sample text that unfolds in place.</p>
              </Disclosure>
              <Disclosure title="Open to start (sample)" defaultOpen>
                <p className="text-ui text-tk-ink-2 m-0">Sample text that is open to start.</p>
              </Disclosure>
            </Card>
          </Ex>
          <Ex
            title="A search with no frame, and a choice that loads or clears"
            use="Upgraded. SearchField has a bare form for the head of a panel (the command palette uses it). Combobox shares its spinner and clear button: busy, and clearLabel."
          >
            <div className="rounded-card border-tk-line bg-tk-surface border">
              <SearchField
                bare
                label="Search this panel (sample)"
                placeholder="Search this panel (sample)"
                shortcut="/"
                value={bareQ}
                onChange={setBareQ}
                className="border-tk-line h-10 border-b px-3"
              />
              <p className="text-cap text-tk-ink-3 m-0 px-3 py-2">
                {bareQ ? `Sample results for "${bareQ}"` : "The panel's edge is the frame."}
              </p>
            </div>
            <Row align="start" gap={4}>
              <span className="w-48">
                <Field label="Still loading (sample)">
                  {(ids) => (
                    <Combobox
                      {...ids}
                      busy
                      options={[]}
                      value={null}
                      onChange={() => {}}
                      placeholder="Loading the list"
                      empty="Loading the list"
                    />
                  )}
                </Field>
              </span>
              <span className="w-48">
                <Field label="Can be cleared (sample)">
                  {(ids) => (
                    <Combobox
                      {...ids}
                      clearLabel="Clear the choice"
                      options={[
                        { value: "a", label: "Option A (sample)" },
                        { value: "b", label: "Option B (sample)" },
                      ]}
                      value={combo}
                      onChange={setCombo}
                      placeholder="Choose one"
                      empty="Nothing matches"
                    />
                  )}
                </Field>
              </span>
            </Row>
            <Row>
              <ViewToggle
                label="Sample view"
                value={view}
                onChange={setView}
                options={[
                  {
                    value: "rows",
                    label: "Rows",
                    icon: <ListIcon {...ICON} className="size-3.5" />,
                  },
                  {
                    value: "grid",
                    label: "Grid",
                    icon: <LayoutGridIcon {...ICON} className="size-3.5" />,
                  },
                ]}
              />
              <span className="text-cap text-tk-ink-3">
                One tab stop; the arrow keys move and choose.
              </span>
            </Row>
          </Ex>
          <Ex
            title="Nothing yet, said in words"
            use="Upgraded. FlagTiles, RoundStrip, PeopleStack, SheetTable, ResultPanel, AuditTrail, Receipt and RosterGrid say when they are empty instead of drawing a blank."
          >
            <FlagTiles label="Sample readings" items={[]} empty="No sample readings yet" />
            <RoundStrip label="Sample round" stops={[]} empty="no stops on this round" />
            <Row>
              <PeopleStack people={[]} words="Nobody on duty (sample)" />
            </Row>
            <SheetTable
              label="Sample sheet"
              columns={[
                { key: "a", head: "Column A", cell: () => null },
                { key: "b", head: "Column B", cell: () => null },
              ]}
              rows={[] as { id: string }[]}
              rowKey={(r) => r.id}
              active={null}
              onCell={() => {}}
              empty="No rows on this sample sheet"
            />
            <ResultPanel
              title="Sample panel"
              collected="Sent, sample time"
              results={[]}
              flagged={(n) => `${n} flagged`}
              empty="No results have come back (sample)"
            />
            <AuditTrail label="Sample changes" entries={[]} empty="No changes recorded (sample)" />
            <Receipt
              title="Sample receipt"
              number="SAMPLE-0"
              lines={[]}
              paid={0}
              words={{
                total: "Total",
                paid: "Paid",
                due: "Due",
                settled: "Settled",
                none: "Nothing charged yet (sample)",
              }}
            />
          </Ex>
          <Ex
            title="Loading, no figure, off with a reason, and long words"
            use="Upgraded. ReportTile has loading and missing forms; CopyLine, TokenInput and ApprovalItem say why they cannot act; long text wraps and is never cut."
          >
            <Grid min="s" gap={3}>
              <ReportTile
                title="Sample count"
                value={0}
                period="Sample period"
                loading="Counting"
              />
              <ReportTile
                title="Sample count"
                value={null}
                period="Sample period"
                missing="Not counted yet"
              />
              <ReportTile
                title="A sample tile whose title is long enough to wrap onto a second line"
                value={12}
                unit="items"
                period="Sample period"
                trend={[3, 5, 4, 8, 12]}
              />
            </Grid>
            <CopyLine text="" label="Copy the link" missing="No link yet (sample)" />
            <TokenInput
              label="Sample people"
              placeholder="Add a person"
              tokens={[{ id: "a", name: "Sample Person" }]}
              candidates={[]}
              onAdd={() => {}}
              onRemove={() => {}}
              words={{ remove: (n) => `Remove ${n}`, unknown: (t) => `Nobody called ${t}` }}
              disabledReason="Sample reason: the list is locked"
            />
            <ApprovalItem
              title="A sample request with a long title that has to wrap rather than be cut short at the edge"
              by="Sample Person"
              at="sample time"
              onApprove={() => {}}
              onReject={() => {}}
              disabledReason="Sample reason: only the owner can decide"
              words={{
                approve: "Approve",
                reject: "Reject",
                reason: "Reason",
                needReason: "Give a reason",
                confirmReject: "Reject it",
                back: "Back",
              }}
            />
          </Ex>
        </Part>
        <ToastRegion items={toasts.items} onDismiss={toasts.dismiss} />
      </main>
    </div>
  );
}
