/**
 * The frame the pharmacy and lab desk previews share, drawn the way the ward doctor desk is (`ward.tsx`): the app
 * shell and side menu with a place hue per group, the breadcrumb bar with the "Demo" controls, a page header with an
 * icon tile, the page body in its place hue, the command palette on Ctrl K, toasts, and the closing sample-data
 * notice. Also the few small frames both desks compose from kit parts. Nothing here knows about pharmacy or the lab.
 */
import type { Command, Hue, Toast } from "@/components/tether-kit";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";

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
  ICON,
  Input,
  Label,
  Notice,
  NUM,
  PageHeader,
  PLACE,
  Popover,
  Segments,
  Select,
  SideNav,
  StatusTabs,
  Tag,
  Textarea,
  ToastRegion,
} from "@/components/tether-kit";

type Theme = "auto" | "light" | "dark";

export interface DeskPageDef {
  title: string;
  /** One line under the title saying what the page is for. */
  context: string;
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
  commands: readonly Command[];
  onRun: (id: string) => void;
  /** The words on the Demo button and what it opens, above the theme switch. */
  demoLabel: string;
  demo: (shut: () => void) => ReactNode;
  onReset: () => void;
  /** The page's one main action, in its header. */
  action?: ReactNode;
  notice: string;
  toasts: { items: Toast[]; dismiss: (id: number) => void };
  /** Dialogs, drawn outside the shell. */
  dialogs?: ReactNode;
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
  demoLabel,
  demo,
  onReset,
  action,
  notice,
  toasts,
  dialogs,
  children,
}: DeskFrameProps<P>) {
  const [theme, setTheme] = useState<Theme>("auto");
  const [palette, setPalette] = useState(false);
  const [rail, setRail] = useState(false);
  useEffect(() => {
    if (theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);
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

  const here = pages[page];
  const HereIcon = here.icon;
  return (
    <div className="bg-tk-bg font-tk text-ui text-tk-ink flex min-h-dvh flex-col antialiased [&>div:first-child]:flex-1">
      <AppShell
        fill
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
            <span className="ml-auto flex flex-wrap items-center gap-2">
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
            </span>
          </>
        }
      >
        <div className={cx("@container flex flex-col gap-3", PLACE[here.hue])}>
          <PageHeader
            icon={<HereIcon {...ICON} className="size-5" />}
            title={here.title}
            context={here.context}
          >
            {action}
          </PageHeader>
          {children}
          <Notice>{notice}</Notice>
        </div>
      </AppShell>
      {dialogs}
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
  return (
    <div className="flex flex-wrap items-center gap-2">
      <StatusTabs label={label} tabs={tabs} value={value} onChange={onChange} />
      {end ? <span className="ml-auto flex flex-wrap items-center gap-2">{end}</span> : null}
    </div>
  );
}

/** A person in a row: the name, and a second identifier under it (rule K7). */
export function Who({ name, id, more }: { name: string; id: string; more?: string }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="text-tk-ink font-medium">{name}</span>
      <span className="text-cap text-tk-ink-3">
        <Code>{id}</Code>
        {more ? ` · ${more}` : null}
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
}: {
  title: ReactNode;
  note?: ReactNode;
  tags?: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
}) {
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
