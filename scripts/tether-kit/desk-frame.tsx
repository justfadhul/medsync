/**
 * The frame the pharmacy and lab desk previews share, drawn the way the ward doctor desk is (`ward.tsx`): the app
 * shell and side menu with a place hue per group, the breadcrumb bar with the "Demo" controls, a page header with an
 * icon tile, the page body in its place hue, the command palette on Ctrl K, toasts, and the closing sample-data
 * notice. Also the few small frames both desks compose from kit parts. Nothing here knows about pharmacy or the lab.
 */
import type { DeskCommand } from "./desk-fields";
import type { Hue, Toast } from "@/components/tether-kit";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { createContext, useContext, useEffect, useState } from "react";
import { ChevronRightIcon } from "lucide-react";

import {
  AppShell,
  Avatar,
  Breadcrumb,
  Button,
  Card,
  CardHead,
  Code,
  CommandPalette,
  cx,
  Dialog,
  Field,
  FOCUS,
  ICON,
  Input,
  Stat as KitStat,
  StatRow as KitStatRow,
  Label,
  Notice,
  NUM,
  PageHeader,
  PLACE,
  Popover,
  RollNumber,
  Segments,
  Select,
  SideNav,
  StatusTabs,
  Tag,
  Textarea,
  ToastRegion,
} from "@/components/tether-kit";
import { DeskPalette } from "./desk-fields";

type Theme = "auto" | "light" | "dark";

/**
 * How the desk is drawn. "tile" is the ward desk's look: a grey ground, cards, a big icon tile in the header.
 * "attio" is a record-app look: one white sheet, a slim header, underline view tabs, flat sections split by
 * hairlines, figures in a strip, rows that light on hover. The helpers below read it, so a page needs no change.
 */
export type Look = "tile" | "attio";

export const LookContext = createContext<Look>("tile");
export const useLook = () => useContext(LookContext);

export interface DeskPageDef {
  title: string;
  /** One line under the title saying what the page is for. */
  /** A line under the title; left out where the page speaks for itself. */
  context?: string;
  hue: Hue;
  icon: LucideIcon;
}

export interface DeskFrameProps<P extends string> {
  /** The side menu's accessible name: "Pharmacy desk". */
  label: string;
  mark: string;
  title: string;
  sub: string;
  pages: Record<P, DeskPageDef>;
  groups: readonly { title?: string; hue: Hue; ids: readonly P[] }[];
  counts: Partial<Record<P, number>>;
  page: P;
  onGo: (page: P) => void;
  /** Day, time and the one standing fact, beside the breadcrumb. */
  clock: string;
  footer: { name: string; role: string; status: string };
  find: { label: string; placeholder: string; empty: string };
  commands: readonly DeskCommand[];
  onRun: (id: string) => void;
  /** Use the scan-or-search palette: a whole scanned label opens its record, Ctrl Enter runs a row's second act. */
  scan?: { match: (q: string) => string | null; foot: string };
  /** The words on the Demo button and what it opens, above the theme switch. */
  demoLabel: string;
  demo: (shut: () => void) => ReactNode;
  onReset: () => void;
  /** The page's one main action, in its header. */
  action?: ReactNode;
  /** Words for this page's header in place of its title and context: a greeting on a home page. */
  heading?: { title: string; context: string };
  notice: string;
  toasts: { items: Toast[]; dismiss: (id: number) => void };
  /** Dialogs, drawn outside the shell. */
  dialogs?: ReactNode;
  /** Draw the desk as a record app (see Look). Left out, the ward desk's look. */
  look?: Look;
  children: ReactNode;
}

export function DeskFrame<P extends string>({
  label,
  mark,
  title,
  sub,
  pages,
  groups,
  counts,
  page,
  onGo,
  clock,
  footer,
  find,
  commands,
  onRun,
  scan,
  demoLabel,
  demo,
  onReset,
  action,
  heading,
  notice,
  toasts,
  dialogs,
  look = "tile",
  children,
}: DeskFrameProps<P>) {
  const [theme, setTheme] = useState<Theme>("auto");
  const [palette, setPalette] = useState(false);
  const [rail, setRail] = useState(false);
  /* The owner's palettes for the record look (scripts/tether-kit/mono.css). */
  const [colours, setColours] = useState<"harbour" | "slate" | "milk">("harbour");
  useEffect(() => {
    if (colours === "slate") document.documentElement.removeAttribute("data-tk-palette");
    else document.documentElement.setAttribute("data-tk-palette", colours);
  }, [colours]);
  useEffect(() => {
    if (theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);
  /* The attio look is monochrome: scripts/tether-kit/mono.css, keyed on the root so dialogs follow. */
  useEffect(() => {
    const root = document.documentElement;
    if (look === "attio") root.setAttribute("data-tk-look", "mono");
    else root.removeAttribute("data-tk-look");
  }, [look]);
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

  const demoPop = (
    <Popover
      label="Demo controls"
      align="end"
      trigger={(t) => (
        <Button {...t} size="s">
          {demoLabel}
        </Button>
      )}
    >
      {(shut) => (
        <div className="flex w-72 flex-col gap-3 p-2">
          {demo(shut)}
          <div className="flex flex-col gap-1">
            <Label>Theme</Label>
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
          </div>
          {look === "attio" ? (
            <div className="flex flex-col gap-1">
              <Label>Colours</Label>
              <Segments
                label="Colours"
                value={colours}
                onChange={setColours}
                options={[
                  { value: "harbour", label: "Harbour" },
                  { value: "slate", label: "Slate" },
                  { value: "milk", label: "Milk" },
                ]}
              />
            </div>
          ) : null}
          <Button
            size="s"
            tone="ghost"
            onClick={() => {
              onReset();
              shut();
            }}
          >
            Reset the desk
          </Button>
        </div>
      )}
    </Popover>
  );
  const here = pages[page];
  const homeId = groups[0]?.ids[0] ?? page;
  const HereIcon = here.icon;
  return (
    <div className="bg-tk-bg font-tk text-ui text-tk-ink flex min-h-dvh flex-col antialiased [&>div:first-child]:flex-1">
      <AppShell
        fill
        topOnPhone={false}
        collapsed={rail}
        nav={
          <SideNav
            label={label}
            mark={mark}
            title={title}
            sub={sub}
            collapsed={rail}
            onCollapse={setRail}
            search={{ label: find.label, kbd: "Ctrl K", onOpen: () => setPalette(true) }}
            dock={{
              home: homeId,
              homeLabel: pages[homeId].title,
              homeIcon: (() => {
                const I = pages[homeId].icon;
                return <I {...ICON} className="size-4" />;
              })(),
              end: demoPop,
            }}
            footer={{
              name: footer.name,
              role: footer.role,
              avatar: <Avatar name={footer.name} size="s" hue="violet" />,
              status: <Tag state="live">{footer.status}</Tag>,
            }}
            current={page}
            onGo={(id) => onGo(id as P)}
            groups={groups.map((g) => ({
              title: g.title,
              hue: g.hue,
              items: g.ids.map((id) => {
                const Icon = pages[id].icon;
                return {
                  id,
                  label: pages[id].title,
                  icon: <Icon {...ICON} className="size-3.5" />,
                  count: counts[id] || undefined,
                };
              }),
            }))}
          />
        }
        top={
          <>
            <Breadcrumb items={[title, here.title]} />
            <span className={cx("text-cap text-tk-ink-3", NUM)}>{clock}</span>
            <span className="ml-auto flex flex-wrap items-center gap-2">{demoPop}</span>
          </>
        }
      >
        <LookContext.Provider value={look}>
          {look === "attio" ? (
            /* One white sheet over the whole page area: the shell's padding is taken back and given again inside. */
            <div
              className={cx(
                "bg-tk-surface @container -m-3 flex min-h-[calc(100dvh-2.5rem)] flex-col gap-5 px-3 pt-4 pb-28 @3xl:-mx-5 @3xl:-my-4 @3xl:px-6 @3xl:pb-6",
                PLACE[here.hue],
              )}
            >
              <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="rounded-ctl bg-tk-place-tint text-tk-place-text inline-flex size-7 shrink-0 items-center justify-center">
                  <HereIcon {...ICON} className="size-4" />
                </span>
                <span className="flex min-w-40 flex-1 flex-col">
                  <h1 className="text-title text-tk-ink m-0 font-semibold">
                    {heading?.title ?? here.title}
                  </h1>
                  {(heading?.context ?? here.context) ? (
                    <span className="text-cap text-tk-ink-3">
                      {heading?.context ?? here.context}
                    </span>
                  ) : null}
                </span>
                {action ? (
                  <span className="flex flex-wrap items-center gap-1.5">{action}</span>
                ) : null}
              </header>
              {children}
              <DemoNotice text={notice} />
            </div>
          ) : (
            <div className={cx("@container flex flex-col gap-3 pb-24 @3xl:pb-0", PLACE[here.hue])}>
              <PageHeader
                icon={<HereIcon {...ICON} className="size-5" />}
                title={here.title}
                context={here.context}
              >
                {action}
              </PageHeader>
              {children}
              <DemoNotice text={notice} />
            </div>
          )}
        </LookContext.Provider>
      </AppShell>
      {dialogs}
      {scan ? (
        <DeskPalette
          open={palette}
          onClose={() => setPalette(false)}
          placeholder={find.placeholder}
          empty={find.empty}
          onRun={(id) => {
            setPalette(false);
            onRun(id);
          }}
          commands={commands}
          match={scan.match}
          foot={scan.foot}
        />
      ) : (
        <CommandPalette
          open={palette}
          onClose={() => setPalette(false)}
          placeholder={find.placeholder}
          empty={find.empty}
          onRun={(id) => {
            setPalette(false);
            onRun(id);
          }}
          commands={commands}
        />
      )}
      <ToastRegion items={toasts.items} onDismiss={toasts.dismiss} />
    </div>
  );
}

/* ─── Small frames both desks compose from kit parts ────────────────────────────────────────────────── */

/** A card with a head and a body that starts under the hairline (rule L2). */
export function Panel({
  title,
  count,
  aside,
  icon,
  actions,
  pad,
  children,
}: {
  title: string;
  count?: number | string;
  aside?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  /** Pads the body; leave off for rows and tables that run edge to edge. */
  pad?: boolean;
  children: ReactNode;
}) {
  const look = useLook();
  if (look === "attio")
    return (
      <section className="flex min-w-0 flex-col">
        <div className="flex min-h-9 flex-wrap items-center gap-x-2 gap-y-1 px-3 pb-1.5">
          {icon ? <span className="text-tk-ink-3 flex shrink-0">{icon}</span> : null}
          <h2 className="text-ui text-tk-ink m-0 font-semibold">{title}</h2>
          {count !== undefined ? (
            <span
              className={cx(
                "text-cap text-tk-ink-2 bg-tk-sunk rounded-mark px-1.5 font-medium",
                NUM,
              )}
            >
              <RollNumber value={count} />
            </span>
          ) : null}
          {aside ? <span className="text-cap text-tk-ink-3 min-w-0 basis-60">{aside}</span> : null}
          {actions ? (
            <span className="ml-auto flex flex-wrap items-center gap-1.5">{actions}</span>
          ) : null}
        </div>
        <div className={cx("border-tk-line border-y", pad && "flex flex-col gap-3 p-3")}>
          {children}
        </div>
      </section>
    );
  return (
    <Card flush>
      <CardHead title={title} count={count} aside={aside} icon={icon}>
        {actions}
      </CardHead>
      <div className={cx(pad && "flex flex-col gap-3 p-3")}>{children}</div>
    </Card>
  );
}

/** A page's views as pill tabs, with anything that filters them on the right. */
export function Views<V extends string>({
  label,
  tabs,
  value,
  onChange,
  end,
}: {
  label: string;
  tabs: readonly { value: V; label: string; count?: number }[];
  value: V;
  onChange: (v: V) => void;
  end?: ReactNode;
}) {
  const look = useLook();
  if (look === "attio")
    return (
      <div className="border-tk-line -mt-2 flex flex-wrap items-end gap-x-4 border-b px-1">
        <div role="group" aria-label={label} className="flex min-w-0 flex-wrap items-end gap-x-1">
          {tabs.map((t) => {
            const on = t.value === value;
            return (
              <button
                key={t.value}
                type="button"
                aria-pressed={on}
                onClick={() => onChange(t.value)}
                className={cx(
                  "text-ui ease-tk -mb-px inline-flex min-h-9 items-center gap-1.5 border-b-2 px-2 transition-colors duration-150 motion-reduce:transition-none",
                  on
                    ? "border-tk-ink text-tk-ink font-medium"
                    : "text-tk-ink-2 hover:text-tk-ink border-transparent",
                  FOCUS,
                )}
              >
                {t.label}
                {t.count !== undefined ? (
                  <span
                    className={cx(
                      "text-cap rounded-mark px-1",
                      on ? "bg-tk-sunk text-tk-ink" : "text-tk-ink-3",
                      NUM,
                    )}
                  >
                    <RollNumber value={t.count} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        {end ? (
          <span className="ml-auto flex min-h-9 flex-wrap items-center gap-2 pb-1.5">{end}</span>
        ) : null}
      </div>
    );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusTabs label={label} tabs={tabs} value={value} onChange={onChange} />
      {end ? <span className="ml-auto flex flex-wrap items-center gap-2">{end}</span> : null}
    </div>
  );
}

/** A person in a row: the name, and a second identifier under it (rule K7). */
/** A person in a list or table: their picture (initials when there is none on file), name and one line. */
export function Who({ name, id, more }: { name: string; id: string; more?: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Avatar name={name} size="s" />
      <span className="flex min-w-0 flex-col">
        <span className="text-tk-ink truncate font-medium">{name}</span>
        <span className="text-cap text-tk-ink-3 truncate">
          <Code>{id}</Code>
          {more ? ` · ${more}` : null}
        </span>
      </span>
    </span>
  );
}

/** A member of staff named in a table cell ("By", "Witness"): picture and name on one line. */
export function Person({ name, more }: { name: string; more?: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 align-middle">
      <Avatar name={name} size="s" />
      <span className="flex min-w-0 flex-col">
        <span className="text-tk-ink truncate">{name}</span>
        {more ? <span className="text-cap text-tk-ink-3 truncate">{more}</span> : null}
      </span>
    </span>
  );
}

/** A quiet line inside a card: an explanation, or an empty list said in words. */
export function Quiet({ children }: { children: ReactNode }) {
  return <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">{children}</p>;
}

/** One row of a list that is not itself a target: words, tags under them, then a time and one action. */
export function Line({
  title,
  note,
  tags,
  meta,
  action,
  lead,
}: {
  title: ReactNode;
  note?: ReactNode;
  tags?: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
  /** A small picture before the words: an avatar or an icon tile. Drawn in the record-app look only. */
  lead?: ReactNode;
}) {
  const look = useLook();
  if (look === "attio")
    return (
      <li className="hover:bg-tk-hover ease-tk flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5 transition-colors duration-100 motion-reduce:transition-none">
        {lead ? <span className="flex shrink-0 self-start pt-0.5">{lead}</span> : null}
        <span className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
          <span className="text-ui text-tk-ink font-medium">{title}</span>
          {note ? <span className="text-cap text-tk-ink-3">{note}</span> : null}
          {tags ? <span className="flex flex-wrap items-center gap-1 pt-1">{tags}</span> : null}
        </span>
        {meta ? <span className={cx("text-cap text-tk-ink-3", NUM)}>{meta}</span> : null}
        {action ? <span className="flex flex-wrap items-center gap-1.5">{action}</span> : null}
      </li>
    );
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2">
      <span className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
        <span className="text-ui text-tk-ink font-medium">{title}</span>
        {note ? <span className="text-cap text-tk-ink-3">{note}</span> : null}
        {tags ? <span className="flex flex-wrap items-center gap-1 pt-0.5">{tags}</span> : null}
      </span>
      {meta ? <span className={cx("text-cap text-tk-ink-2", NUM)}>{meta}</span> : null}
      {action ? <span className="flex flex-wrap items-center gap-1.5">{action}</span> : null}
    </li>
  );
}
export function Lines({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul aria-label={label} className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
      {children}
    </ul>
  );
}

/** A centred form dialog with Cancel and one primary action; the action says what is still missing. */
export function FormDialog({
  open,
  onClose,
  title,
  description,
  wide,
  submit,
  onSubmit,
  missing,
  extra,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  wide?: boolean;
  submit?: string;
  onSubmit?: () => void;
  /** Why the action cannot run yet. */
  missing?: string;
  /** A second, quieter action before the primary one. */
  extra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size={wide ? "wide" : "medium"}
      actions={
        <>
          <Button onClick={onClose}>{submit ? "Cancel" : "Close"}</Button>
          {extra}
          {submit ? (
            <Button tone="primary" disabledReason={missing} onClick={onSubmit}>
              {submit}
            </Button>
          ) : null}
        </>
      }
    >
      <div className="@container">
        <div className="flex flex-col gap-3">{children}</div>
      </div>
    </Dialog>
  );
}

export function PickField<V extends string>({
  label,
  hint,
  value,
  onChange,
  options,
  placeholder,
}: {
  label: string;
  hint?: string;
  value: V | "";
  onChange: (v: V) => void;
  options: readonly { value: V; label: string }[];
  placeholder?: string;
}) {
  return (
    <Field label={label} hint={hint}>
      {(ids) => (
        <Select {...ids} value={value} onChange={(e) => onChange(e.target.value as V)}>
          {placeholder ? <option value="">{placeholder}</option> : null}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

export function TextField({
  label,
  hint,
  optional,
  value,
  onChange,
  rows,
  placeholder,
}: {
  label: string;
  hint?: string;
  optional?: boolean;
  value: string;
  onChange: (v: string) => void;
  /** More than one row draws a text area. */
  rows?: number;
  placeholder?: string;
}) {
  return (
    <Field label={label} hint={hint} optional={optional}>
      {(ids) =>
        rows ? (
          <Textarea
            {...ids}
            rows={rows}
            value={value}
            placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)}
          />
        ) : (
          <Input
            {...ids}
            value={value}
            placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)}
          />
        )
      }
    </Field>
  );
}

/** A sunk inset inside a dialog or card: the thing being acted on, said back (rule E3). */
export function Inset({ children }: { children: ReactNode }) {
  return (
    <div className="bg-tk-sunk rounded-ctl text-ui text-tk-ink flex flex-col gap-1 px-3 py-2">
      {children}
    </div>
  );
}

/** A small heading inside a dialog or a padded card. */
export function Sub({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <h4 className="text-ui text-tk-ink m-0 font-semibold">{children}</h4>
      {aside ? <span className="text-cap text-tk-ink-3">{aside}</span> : null}
    </div>
  );
}

/* ─── Figures, and a record's details ───────────────────────────────────────────────────────────────── */

/** An operational figure; in the record-app look, a cell of a flat strip. Same props as the kit's Stat. */
export function Stat(props: Parameters<typeof KitStat>[0]) {
  const look = useLook();
  if (look !== "attio") return <KitStat {...props} />;
  return (
    <div className="flex min-w-0 flex-col gap-1 px-3 py-1">
      <span className="text-cap text-tk-ink-3">{props.label}</span>
      <span className="flex flex-wrap items-baseline gap-x-1.5">
        <span className={cx("text-head text-tk-ink font-semibold", NUM)}>{props.value}</span>
        {props.unit ? <span className="text-cap text-tk-ink-3">{props.unit}</span> : null}
      </span>
      {props.note ? <span className="text-cap text-tk-ink-3">{props.note}</span> : null}
    </div>
  );
}
export function StatRow({ children }: { children: ReactNode }) {
  const look = useLook();
  if (look !== "attio") return <KitStatRow>{children}</KitStatRow>;
  return (
    <div className="divide-tk-line grid grid-cols-2 gap-y-3 @2xl:auto-cols-fr @2xl:grid-flow-col @2xl:grid-cols-none @2xl:divide-x">
      {children}
    </div>
  );
}

/**
 * A record's properties, one to a row: a small icon and the label in quiet ink on the left, the value on the
 * right. A value that was never recorded is said in words, in quiet ink, never left blank.
 */
export function Details({
  label,
  items,
}: {
  label: string;
  items: readonly { icon: ReactNode; label: string; value: ReactNode; none?: boolean }[];
}) {
  return (
    <dl aria-label={label} className="@container m-0 flex flex-col">
      {items.map((it) => (
        <div
          key={it.label}
          className="grid min-h-8 grid-cols-1 items-start gap-x-3 py-1 @min-[16rem]:grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)]"
        >
          <dt className="text-ui text-tk-ink-3 flex items-center gap-2 py-0.5">
            <span className="flex shrink-0">{it.icon}</span>
            {it.label}
          </dt>
          <dd
            className={cx(
              "text-ui m-0 flex min-w-0 flex-wrap items-center gap-1.5 py-0.5",
              it.none ? "text-tk-ink-3" : "text-tk-ink",
            )}
          >
            {it.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A quiet chip for a value in a record: grey ground, ink words. Never a colour: colour is for state. */
export function Chip({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  return (
    <span className="bg-tk-sunk text-tk-ink text-ui rounded-ctl inline-flex items-center gap-1 px-1.5 py-0.5 font-medium">
      {icon ? <span className="text-tk-ink-3 flex shrink-0">{icon}</span> : null}
      {children}
    </span>
  );
}

/** The demo disclosure, folded by default: one line until someone opens it. */
function DemoNotice({ text }: { text: string }) {
  return (
    <details className="group text-cap text-tk-ink-2">
      <summary className="text-tk-ink-3 hover:text-tk-ink-2 focus-visible:ring-tk-act ease-tk flex w-fit cursor-pointer list-none items-center gap-1 rounded-sm transition-colors duration-150 outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon
          {...ICON}
          className="ease-tk size-3 shrink-0 transition-transform duration-150 group-open:rotate-90"
        />
        About this demo: invented data and sources
      </summary>
      <div className="mt-1.5">
        <Notice>{text}</Notice>
      </div>
    </details>
  );
}
