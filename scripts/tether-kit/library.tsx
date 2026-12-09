import type { AccordionItem, TreeNode } from "@/components/tether-kit";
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
  PlusIcon,
  RefreshCwIcon,
  StethoscopeIcon,
  UserRoundIcon,
  UsersRoundIcon,
} from "lucide-react";

import {
  Accordion,
  Avatar,
  Banner,
  Breadcrumb,
  Button,
  Calendar,
  Card,
  CardHead,
  Checkbox,
  Chip,
  Composer,
  Count,
  DataTable,
  DatePicker,
  Dialog,
  Divider,
  EmptyState,
  Field,
  Grid,
  ICON,
  IconButton,
  Label,
  ListRow,
  Menu,
  PasswordField,
  RecordPager,
  Row,
  RowList,
  SearchField,
  Segments,
  Skeleton,
  Stack,
  Switch,
  Tabs,
  Tag,
  TextLink,
  TreeNav,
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
      </main>
    </div>
  );
}
