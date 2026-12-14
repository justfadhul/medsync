"use client";

import type { Hue } from "./tag";
import type { ReactNode } from "react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  CheckIcon,
  ChevronRightIcon,
  MenuIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";

import { Kbd } from "./button";
import { cx, EASE, FOCUS, ICON, LABEL, NUM, ONE_LINE, TOUCH, UNFOLD } from "./core";
import { SearchField } from "./library";
import { Count, PLACE } from "./tag";

/**
 * A workspace: navigation at the side, a bar across the top, the page in the rest. The nav moves above on a phone.
 * `collapsed` narrows the side to a rail of icons; `fill` pins the side to the height of the screen.
 */
export function AppShell({
  nav,
  top,
  children,
  collapsed = false,
  fill = false,
  topOnPhone = true,
}: {
  nav: ReactNode;
  top?: ReactNode;
  children: ReactNode;
  collapsed?: boolean;
  fill?: boolean;
  /** False when the nav's phone dock carries what the top bar holds: the bar then shows from tablet up. */
  topOnPhone?: boolean;
}) {
  return (
    <div className="bg-tk-bg font-tk text-ui text-tk-ink @container flex min-h-0 flex-col">
      <div className="flex min-h-0 flex-1 flex-col @3xl:flex-row">
        <aside
          className={cx(
            "border-tk-line bg-tk-surface ease-tk shrink-0 border-b transition-[width] duration-250 motion-reduce:transition-none @3xl:border-r @3xl:border-b-0",
            collapsed ? "@3xl:w-14" : "@3xl:w-56",
            fill && "@3xl:sticky @3xl:top-0 @3xl:h-dvh @3xl:overflow-x-hidden @3xl:overflow-y-auto",
            !topOnPhone && "@max-3xl:sticky @max-3xl:top-0 @max-3xl:z-30",
          )}
        >
          {nav}
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          {top ? (
            <div
              className={cx(
                "border-tk-line bg-tk-surface min-h-10 flex-wrap items-center gap-2 border-b px-3 py-1",
                topOnPhone ? "flex" : "hidden @3xl:flex",
              )}
            >
              {top}
            </div>
          ) : null}
          <div className="min-w-0 flex-1 p-3 @3xl:px-5 @3xl:py-4">{children}</div>
        </div>
      </div>
    </div>
  );
}

export interface NavItem {
  id: string;
  label: string;
  icon?: ReactNode;
  count?: number;
}
const NAV_BTN =
  "rounded-ctl text-tk-ink-2 hover:bg-tk-hover hover:text-tk-ink size-8 shrink-0 items-center justify-center";
/**
 * Workspace navigation. The current page is an accent tint with `aria-current`; a count is work waiting, never a
 * status. With `onCollapse` it can fold to a rail of icons, where each icon keeps its name as a title and its count
 * as a small badge. On a phone the groups sit behind a menu button, so the page starts at the top of the screen.
 */
export function SideNav({
  label,
  title,
  mark,
  sub,
  groups,
  current,
  onGo,
  collapsed = false,
  onCollapse,
  search,
  footer,
  dock,
  words = { collapse: "Collapse the menu", expand: "Expand the menu", menu: "Menu" },
}: {
  label: string;
  title?: ReactNode;
  /** A small square before the title: a letter or a logo. */
  mark?: ReactNode;
  sub?: ReactNode;
  /** A group may carry a place hue: its icons sit in tiles of that tint (rule C6). */
  groups: readonly { title?: string; hue?: Hue; items: readonly NavItem[] }[];
  current: string;
  onGo: (id: string) => void;
  collapsed?: boolean;
  onCollapse?: (collapsed: boolean) => void;
  /** A "find" row under the header. */
  search?: { label: string; kbd?: string; onOpen: () => void };
  /** Who is signed in, at the foot. */
  footer?: { name: string; role: string; avatar: ReactNode; status?: ReactNode };
  words?: { collapse: string; expand: string; menu: string };
  /**
   * On a phone: the search bar alone across the top, and a floating pill at the foot with the home page and a menu
   * button that opens every other page above it. `end` sits beside the search bar (a demo or account control).
   */
  dock?: { home: string; homeLabel: string; homeIcon: ReactNode; end?: ReactNode };
}) {
  const [menu, setMenu] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!dock || !menu) return;
    panel.current?.querySelector<HTMLElement>("[aria-current=page], button")?.focus();
    const on = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [dock, menu]);
  const rail = collapsed && !!onCollapse;
  const hide = rail && "@3xl:hidden";
  const list = (
    <>
      {groups.map((g, i) => (
        <div
          key={g.title ?? i}
          className={cx(
            "flex flex-col gap-0.5 px-2",
            g.hue && PLACE[g.hue],
            rail && "@3xl:items-center @3xl:gap-1",
            rail && i > 0 && "@3xl:border-tk-line @3xl:border-t @3xl:pt-3",
          )}
        >
          {g.title ? <span className={cx(LABEL, "px-2 py-1", hide)}>{g.title}</span> : null}
          {g.items.map((it) => (
            <button
              key={it.id}
              type="button"
              title={rail ? it.label : undefined}
              aria-current={it.id === current ? "page" : undefined}
              onClick={() => {
                onGo(it.id);
                setMenu(false);
              }}
              className={cx(
                "rounded-ctl text-ui relative flex h-8 items-center gap-2 px-2 text-left",
                rail && "@3xl:size-10 @3xl:justify-center @3xl:px-0",
                TOUCH,
                FOCUS,
                EASE,
                it.id === current
                  ? "bg-tk-accent-tint text-tk-accent font-medium"
                  : "text-tk-ink-2 hover:bg-tk-hover hover:text-tk-ink",
              )}
            >
              <span
                className={cx(
                  "inline-flex shrink-0 items-center justify-center",
                  g.hue ? "rounded-ctl bg-tk-place-tint text-tk-place-text size-6" : "size-4",
                )}
              >
                {it.icon}
              </span>
              <span className={cx("min-w-0 flex-1", rail && "@3xl:sr-only")}>{it.label}</span>
              {it.count != null ? (
                <>
                  <span className={cx(hide)}>
                    <Count>{it.count}</Count>
                  </span>
                  {rail ? (
                    <span
                      aria-hidden
                      className={cx(
                        "bg-tk-ink text-tk-surface text-micro rounded-mark absolute top-0.5 right-0.5 hidden h-3.5 min-w-3.5 items-center justify-center px-0.5 font-medium @3xl:inline-flex",
                        NUM,
                      )}
                    >
                      {it.count}
                    </span>
                  ) : null}
                </>
              ) : null}
            </button>
          ))}
        </div>
      ))}
      {footer ? (
        <div
          className={cx(
            "border-tk-line mt-auto flex items-center gap-2 border-t p-2",
            rail && "@3xl:flex-col @3xl:py-3",
          )}
        >
          <span title={rail ? `${footer.name} · ${footer.role}` : undefined}>{footer.avatar}</span>
          <span className={cx("flex min-w-0 flex-1 flex-col", hide)}>
            <span className="text-ui text-tk-ink font-medium">{footer.name}</span>
            <span className="text-cap text-tk-ink-3">{footer.role}</span>
          </span>
          {footer.status ? <span className={cx(hide)}>{footer.status}</span> : null}
        </div>
      ) : null}
    </>
  );
  return (
    <nav aria-label={label} className="flex h-full flex-col">
      {dock ? (
        <div className="flex items-center gap-2 p-2 @3xl:hidden">
          {search ? (
            <button
              type="button"
              onClick={search.onOpen}
              className={cx(
                "border-tk-line bg-tk-sunk text-ui text-tk-ink-3 hover:text-tk-ink flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border px-3.5 text-left",
                FOCUS,
                EASE,
              )}
            >
              <SearchIcon {...ICON} className="size-4 shrink-0" />
              <span className={cx("min-w-0 flex-1 overflow-hidden", ONE_LINE)}>{search.label}</span>
            </button>
          ) : null}
          {dock.end}
        </div>
      ) : null}
      <div
        className={cx(
          "items-center gap-2 p-2",
          dock ? "hidden @3xl:flex" : "flex",
          rail && "@3xl:flex-col @3xl:pt-3",
        )}
      >
        {mark ? (
          <span className="rounded-ctl bg-tk-brand text-tk-on-brand text-ui inline-flex size-8 shrink-0 items-center justify-center font-semibold">
            {mark}
          </span>
        ) : null}
        {title ? (
          <span className={cx("flex min-w-0 flex-1 flex-col px-1", hide)}>
            <span className="text-ui text-tk-ink font-semibold">{title}</span>
            {sub ? <span className="text-cap text-tk-ink-3">{sub}</span> : null}
          </span>
        ) : null}
        {search ? (
          <button
            type="button"
            aria-label={search.label}
            onClick={search.onOpen}
            className={cx(NAV_BTN, FOCUS, EASE, "inline-flex @3xl:hidden")}
          >
            <SearchIcon {...ICON} className="size-4" />
          </button>
        ) : null}
        <button
          type="button"
          aria-label={words.menu}
          aria-expanded={menu}
          onClick={() => setMenu((m) => !m)}
          className={cx(NAV_BTN, FOCUS, EASE, "@3xl:hidden", !title && "ml-auto")}
        >
          {menu ? (
            <XIcon {...ICON} className="size-4" />
          ) : (
            <MenuIcon {...ICON} className="size-4" />
          )}
        </button>
        {onCollapse ? (
          <button
            type="button"
            aria-label={collapsed ? words.expand : words.collapse}
            title={collapsed ? words.expand : words.collapse}
            aria-pressed={collapsed}
            onClick={() => onCollapse(!collapsed)}
            className={cx(NAV_BTN, FOCUS, EASE, "hidden @3xl:inline-flex")}
          >
            {collapsed ? (
              <PanelLeftOpenIcon {...ICON} className="size-4" />
            ) : (
              <PanelLeftCloseIcon {...ICON} className="size-4" />
            )}
          </button>
        ) : null}
      </div>
      <div
        className={cx(
          "ease-tk grid min-h-0 flex-1 transition-[grid-template-rows] duration-250 motion-reduce:transition-none @3xl:visible @3xl:grid-rows-[1fr]",
          dock ? "hidden @3xl:grid" : menu ? "grid-rows-[1fr]" : "invisible grid-rows-[0fr]",
        )}
      >
        <div className="flex min-h-0 flex-col gap-3 overflow-hidden @3xl:overflow-y-auto @3xl:overscroll-contain">
          {search ? (
            <div className="hidden px-2 @3xl:block">
              <button
                type="button"
                title={rail ? search.label : undefined}
                onClick={search.onOpen}
                className={cx(
                  "rounded-ctl border-tk-line bg-tk-surface text-ui text-tk-ink-3 hover:text-tk-ink hover:border-tk-line-strong flex h-8 w-full items-center gap-2 border px-2 text-left",
                  rail && "@3xl:mx-auto @3xl:size-10 @3xl:justify-center @3xl:px-0",
                  FOCUS,
                  EASE,
                )}
              >
                <SearchIcon {...ICON} className="size-3.5 shrink-0" />
                <span
                  className={cx("min-w-0 flex-1 overflow-hidden", ONE_LINE, rail && "@3xl:sr-only")}
                >
                  {search.label}
                </span>
                {search.kbd ? (
                  <span className={cx(hide)}>
                    <Kbd>{search.kbd}</Kbd>
                  </span>
                ) : null}
              </button>
            </div>
          ) : null}
          {list}
        </div>
      </div>
      {dock ? (
        <div className="@3xl:hidden">
          <div
            aria-hidden
            onClick={() => setMenu(false)}
            className={cx(
              "ease-tk fixed inset-0 z-40 bg-black/30 transition-opacity duration-250 motion-reduce:transition-none",
              menu ? "opacity-100" : "pointer-events-none opacity-0",
            )}
          />
          <div
            ref={panel}
            id="tk-dock-menu"
            role="dialog"
            aria-modal="true"
            aria-label={words.menu}
            inert={!menu}
            className={cx(
              "border-tk-line bg-tk-surface shadow-tk-float rounded-panel ease-tk fixed inset-x-3 bottom-20 z-50 flex max-h-[min(70dvh,36rem)] flex-col gap-3 overflow-y-auto border py-2 transition-[opacity,transform,visibility] duration-250 motion-reduce:transition-none",
              menu ? "visible translate-y-0 opacity-100" : "invisible translate-y-3 opacity-0",
            )}
          >
            {list}
          </div>
          <div
            role="group"
            aria-label={label}
            className="border-tk-line bg-tk-surface shadow-tk-float fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full border p-1"
          >
            {(
              [
                {
                  key: "home",
                  on: current === dock.home && !menu,
                  icon: dock.homeIcon,
                  text: dock.homeLabel,
                  act: () => {
                    onGo(dock.home);
                    setMenu(false);
                  },
                },
                {
                  key: "menu",
                  on: menu,
                  icon: menu ? (
                    <XIcon {...ICON} className="size-4" />
                  ) : (
                    <MenuIcon {...ICON} className="size-4" />
                  ),
                  text: words.menu,
                  act: () => setMenu((m) => !m),
                },
              ] as const
            ).map((b) => (
              <button
                key={b.key}
                type="button"
                aria-current={b.key === "home" && current === dock.home ? "page" : undefined}
                aria-expanded={b.key === "menu" ? menu : undefined}
                aria-controls={b.key === "menu" ? "tk-dock-menu" : undefined}
                onClick={b.act}
                className={cx(
                  "text-ui flex h-10 min-w-24 items-center justify-center gap-2 rounded-full px-4 font-medium",
                  FOCUS,
                  EASE,
                  b.on ? "bg-tk-accent-tint text-tk-accent" : "text-tk-ink-2 hover:bg-tk-hover",
                )}
              >
                {b.icon}
                {b.text}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </nav>
  );
}

/** The top of a page: where you are, what this is, and the page's one primary action on the right (rule C5). */
export function PageHeader({
  title,
  context,
  crumbs,
  icon,
  children,
}: {
  title: string;
  context?: ReactNode;
  crumbs?: ReactNode;
  /** The page's icon, in a tile of the place hue around it (rule C6). */
  icon?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end gap-x-3 gap-y-2 pb-3">
      {icon ? (
        <span className="rounded-card bg-tk-place-tint text-tk-place-text hidden size-10 shrink-0 items-center justify-center self-center sm:inline-flex">
          {icon}
        </span>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {crumbs}
        <h1 className="text-head text-tk-ink m-0 font-semibold">{title}</h1>
        {context ? <div className="text-ui text-tk-ink-3">{context}</div> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-1.5">{children}</div> : null}
    </header>
  );
}

/** A crumb is its words, or its words and where they lead. The last crumb is the page and is never a link. */
export type Crumb = string | { label: string; href?: string; onGo?: () => void };

/** Where this page sits. Crumbs with `href` or `onGo` are links back up; plain strings are words only. */
export function Breadcrumb({
  items,
  label = "Breadcrumb",
}: {
  items: readonly Crumb[];
  label?: string;
}) {
  const link = cx(
    "rounded-mark text-tk-ink-3 hover:text-tk-ink underline-offset-2 hover:underline",
    FOCUS,
    EASE,
  );
  return (
    <nav aria-label={label}>
      <ol className="text-cap text-tk-ink-3 m-0 flex list-none flex-wrap items-center gap-1 p-0">
        {items.map((it, i) => {
          const c = typeof it === "string" ? { label: it } : it;
          const last = i === items.length - 1;
          return (
            <li
              key={`${i}-${c.label}`}
              className="inline-flex items-center gap-1"
              aria-current={last ? "page" : undefined}
            >
              {i ? <ChevronRightIcon {...ICON} className="size-3" /> : null}
              {last || (!c.href && !c.onGo) ? (
                <span className={cx(last && "text-tk-ink-2")}>{c.label}</span>
              ) : c.href ? (
                <a href={c.href} onClick={c.onGo} className={link}>
                  {c.label}
                </a>
              ) : (
                <button type="button" onClick={c.onGo} className={link}>
                  {c.label}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** The row above a list: search and filters on the left, view and actions on the right. */
export function Toolbar({ children, end }: { children?: ReactNode; end?: ReactNode }) {
  return (
    <div
      role="toolbar"
      className="border-tk-line flex flex-wrap items-center gap-1.5 border-b px-3 py-1.5"
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">{children}</div>
      {end ? <div className="flex flex-wrap items-center gap-1.5">{end}</div> : null}
    </div>
  );
}

export interface FilterDef {
  id: string;
  label: string;
  count?: number;
}
/** Filters as toggles. An active filter is the selected chip look, with a way to clear them all. */
export function FilterBar({
  label,
  filters,
  active,
  onChange,
  clear,
}: {
  label: string;
  filters: readonly FilterDef[];
  active: readonly string[];
  onChange: (ids: string[]) => void;
  clear: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1">
      {filters.map((f) => {
        const on = active.includes(f.id);
        return (
          <button
            key={f.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? active.filter((x) => x !== f.id) : [...active, f.id])}
            className={cx(
              "rounded-ctl text-cap inline-flex h-6 items-center gap-1 border px-2 font-medium",
              TOUCH,
              FOCUS,
              EASE,
              on
                ? "border-tk-accent-line bg-tk-accent-tint text-tk-accent"
                : "border-tk-line-strong text-tk-ink-2 hover:bg-tk-hover border-dashed",
            )}
          >
            {on ? <CheckIcon {...ICON} className="size-3" /> : null}
            {f.label}
            {f.count != null ? <span className={NUM}>{f.count}</span> : null}
          </button>
        );
      })}
      {active.length ? (
        <button
          type="button"
          onClick={() => onChange([])}
          className={cx(
            "rounded-ctl text-cap text-tk-ink-3 hover:text-tk-ink h-6 px-1.5 underline underline-offset-2",
            FOCUS,
          )}
        >
          {clear}
        </button>
      ) : null}
    </div>
  );
}

/** A list beside the record it opens. Side by side from 48rem of its own width; stacked under that. */
export function SplitPane({
  list,
  children,
  listLabel,
  detailLabel,
}: {
  list: ReactNode;
  children: ReactNode;
  listLabel: string;
  detailLabel: string;
}) {
  return (
    <div className="@container min-w-0">
      <div className="rounded-card border-tk-line bg-tk-surface grid overflow-hidden border @3xl:grid-cols-[18rem_minmax(0,1fr)]">
        <section
          aria-label={listLabel}
          className="border-tk-line min-w-0 border-b @3xl:border-r @3xl:border-b-0"
        >
          {list}
        </section>
        <section aria-label={detailLabel} className="min-w-0">
          {children}
        </section>
      </div>
    </div>
  );
}

/** The context column of a clinical desk (rule L1): stacked blocks, 18 to 22rem wide when there is room. */
export function Rail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <aside
      aria-label={label}
      className="flex w-full min-w-0 flex-col gap-3 @4xl:w-80 @4xl:shrink-0"
    >
      {children}
    </aside>
  );
}

/** A titled group inside a card or page. */
export function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <h4 className="text-ui text-tk-ink m-0 font-semibold">{title}</h4>
        {aside ? <span className="text-cap text-tk-ink-3">{aside}</span> : null}
      </div>
      {children}
    </section>
  );
}

/** A group that opens and closes, on the native `details`. The summary line says what is inside while it is shut. */
export function Disclosure({
  title,
  summary,
  defaultOpen,
  children,
}: {
  title: string;
  summary?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  const id = useId();
  return (
    <div className="border-tk-line border-b last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          "text-ui text-tk-ink hover:bg-tk-hover flex min-h-8 w-full cursor-pointer items-center gap-2 px-3 text-left font-medium",
          FOCUS,
          EASE,
        )}
      >
        <ChevronRightIcon {...ICON} className={cx("text-tk-ink-3 size-3.5", open && "rotate-90")} />
        {title}
        {summary ? (
          <span className="text-cap text-tk-ink-3 ml-auto font-normal">{summary}</span>
        ) : null}
      </button>
      {/* Unfolds in place (rule M4). The content stays mounted while closed, so what was typed in it is kept. */}
      <div
        id={id}
        className={cx(
          "grid",
          UNFOLD,
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className={cx("min-h-0 overflow-hidden", !open && "invisible")} inert={!open}>
          <div className="px-3 pt-1 pb-3">{children}</div>
        </div>
      </div>
    </div>
  );
}

export interface Step {
  id: string;
  label: string;
  state: "done" | "current" | "todo";
  /** One or two words on what is left or wrong: "2 unanswered". */
  note?: string;
}
/**
 * Where you are in a task. Every step keeps its name and number at every width: wide, a row; narrow, a list.
 * (The old kit's anonymous circles are the thing this replaces.)
 */
export function Stepper({
  label,
  steps,
  onGo,
}: {
  label: string;
  steps: readonly Step[];
  onGo?: (id: string) => void;
}) {
  return (
    <nav aria-label={label} className="@container">
      <ol className="m-0 flex list-none flex-col gap-0.5 p-0 @3xl:flex-row @3xl:gap-1">
        {steps.map((s, i) => (
          <li key={s.id} className="min-w-0 @3xl:flex-1">
            <button
              type="button"
              aria-current={s.state === "current" ? "step" : undefined}
              onClick={onGo ? () => onGo(s.id) : undefined}
              className={cx(
                "rounded-ctl flex min-h-8 w-full items-center gap-2 border px-2 py-1 text-left",
                TOUCH,
                FOCUS,
                EASE,
                s.state === "current"
                  ? "border-tk-accent-line bg-tk-accent-tint"
                  : "hover:bg-tk-hover border-transparent",
              )}
            >
              <span
                className={cx(
                  "rounded-mark text-cap inline-flex size-5 shrink-0 items-center justify-center font-semibold",
                  NUM,
                  s.state === "done"
                    ? "bg-tk-sunk text-tk-ink-2"
                    : s.state === "current"
                      ? "bg-tk-accent text-tk-surface"
                      : "border-tk-line-strong text-tk-ink-3 border",
                )}
              >
                {s.state === "done" ? <CheckIcon {...ICON} className="size-3" /> : i + 1}
              </span>
              <span className="flex min-w-0 flex-col">
                <span
                  className={cx(
                    "text-cap font-medium",
                    s.state === "todo" ? "text-tk-ink-2" : "text-tk-ink",
                  )}
                >
                  <span className="sr-only">Step {i + 1}: </span>
                  {s.label}
                </span>
                {s.note ? <span className="text-micro text-tk-ink-3">{s.note}</span> : null}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export interface Command {
  id: string;
  label: string;
  group: string;
  hint?: string;
  kbd?: string;
}
/** Jump to a patient, a screen or an action from the keyboard. Type to narrow, arrows to move, Enter to go. */
export function CommandPalette({
  open,
  onClose,
  commands,
  onRun,
  placeholder,
  empty,
  inline,
}: {
  open: boolean;
  onClose: () => void;
  commands: readonly Command[];
  onRun: (id: string) => void;
  placeholder: string;
  empty: string;
  inline?: boolean;
}) {
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d || inline) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open, inline]);
  const found = useMemo(
    () =>
      commands.filter((c) =>
        `${c.label} ${c.group} ${c.hint ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()),
      ),
    [commands, q],
  );
  const run = (id: string) => {
    onRun(id);
    onClose();
  };
  const body = (
    <div className="flex flex-col">
      <SearchField
        bare
        clearable={false}
        autoFocus={!inline}
        label={placeholder}
        placeholder={placeholder}
        shortcut="Esc"
        value={q}
        onChange={(v) => {
          setQ(v);
          setAt(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") setAt((a) => Math.min(found.length - 1, a + 1));
          else if (e.key === "ArrowUp") setAt((a) => Math.max(0, a - 1));
          else if (e.key === "Enter" && found[at]) run(found[at].id);
          else return;
          e.preventDefault();
        }}
        className="border-tk-line h-10 border-b px-3"
      />
      <ul
        role="listbox"
        aria-label={placeholder}
        className="m-0 flex max-h-72 list-none flex-col overflow-y-auto p-1"
      >
        {found.length ? (
          found.map((c, i) => (
            <li key={c.id} role="option" aria-selected={i === at}>
              <button
                type="button"
                tabIndex={-1}
                onClick={() => run(c.id)}
                onMouseEnter={() => setAt(i)}
                className={cx(
                  "rounded-ctl text-ui flex min-h-8 w-full items-center gap-2 px-2 text-left",
                  i === at ? "bg-tk-accent-tint text-tk-ink" : "text-tk-ink-2",
                )}
              >
                <span className="text-cap text-tk-ink-3 w-16 shrink-0">{c.group}</span>
                <span className="min-w-0 flex-1">{c.label}</span>
                {c.hint ? <span className="text-cap text-tk-ink-3">{c.hint}</span> : null}
                {c.kbd ? <Kbd>{c.kbd}</Kbd> : null}
              </button>
            </li>
          ))
        ) : (
          <li className="text-ui text-tk-ink-3 px-2 py-3">{empty}</li>
        )}
      </ul>
    </div>
  );
  const shell =
    "w-full max-w-xl overflow-hidden rounded-panel border border-tk-line bg-tk-surface p-0 text-tk-ink shadow-tk-float";
  if (inline) return <div className={shell}>{body}</div>;
  return (
    <dialog ref={ref} onClose={onClose} className={cx(shell, "backdrop:bg-tk-scrim m-auto")}>
      {open ? body : null}
    </dialog>
  );
}
