/**
 * The look every digitised card shares: direction A, "Product polish", in the owner's Harbour colours (approved
 * mockup, 15 Dec 2026). Navy on mist marks the place (the patient card's strip, its avatar, the slip's emblem);
 * ocean blue (`tk-brand`, `tk-accent`) is only for what is chosen or done: a selected answer, Save, a link, focus.
 * Progress is ink. Red, amber and green are not used here: nothing on these cards is the patient's clinical state.
 *
 * Here: the frame the workbench and the library share (a rail of cards, a top bar and a page title), the patient
 * card, the segmented view tabs, the panel and list the cards draw in, the reveal that keeps an HIV result or an ART
 * record hidden until someone opens it with a reason (each opening and re-hide is logged), the saved-entries
 * timeline and the entry it opens, the wallet-sized slip (1.6 : 1, at most 440 px, sized from one container unit),
 * and the A4 sheet parts, black on white whatever the theme. Motion is colour only, 150 ms on the kit's curve.
 */
import type { FieldDef, SectionDef, Values } from "./card-model";
import type { useToasts } from "@/components/tether-kit";
import type { ComponentType, CSSProperties, ReactNode } from "react";
import { createContext, isValidElement, useContext, useEffect, useRef, useState } from "react";
import {
  CakeIcon,
  ChevronRightIcon,
  EyeIcon,
  EyeOffIcon,
  HashIcon,
  HistoryIcon,
  HospitalIcon,
  LockIcon,
  MapPinIcon,
  MonitorIcon,
  MoonIcon,
  PlusIcon,
  PrinterIcon,
  ReceiptTextIcon,
  ScissorsIcon,
  ScrollTextIcon,
  SearchIcon,
  SunIcon,
  UserRoundIcon,
} from "lucide-react";

import {
  Button,
  cx,
  Dialog,
  FOCUS,
  ICON,
  Notice,
  NUM,
  RadioGroup,
  RollNumber,
  ToastRegion,
} from "@/components/tether-kit";
import { answered, fmtDate, list, shown, str } from "./card-model";

/* ─── Depth, hatch and the shared class strings ───────────────────────────────────────────────────── */

/**
 * The card surfaces' depth and the hidden-value hatch, light and dark, from the approved mockup's Harbour values
 * (navy shadows in light, black in dark). Drawn once by `CardFrame`; the classes below read them.
 */
const CARD_CSS = `
:root{--cd-card:0 0 0 1px rgba(12,29,50,.06),0 1px 3px rgba(12,29,50,.05);--cd-lift:0 10px 15px -3px rgba(12,29,50,.08),0 4px 6px -4px rgba(12,29,50,.05);--cd-control:0 1px 2px rgba(12,29,50,.06),inset 0 -1px 0 rgba(12,29,50,.04);--cd-primary:inset 0 1px 0 rgba(255,255,255,.16),0 1px 2px rgba(0,122,173,.3);--cd-xs:0 1px 2px rgba(12,29,50,.05);--cd-slip:0 12px 24px -10px rgba(12,29,50,.2);--cd-hatch:rgba(12,29,50,.055)}
:root[data-theme="dark"]{--cd-card:0 0 0 1px rgba(255,255,255,.06),0 1px 3px rgba(0,0,0,.4);--cd-lift:0 10px 15px -3px rgba(0,0,0,.45),0 4px 6px -4px rgba(0,0,0,.35);--cd-control:0 1px 2px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.03);--cd-primary:inset 0 1px 0 rgba(255,255,255,.2),0 1px 2px rgba(0,0,0,.4);--cd-xs:0 1px 2px rgba(0,0,0,.4);--cd-slip:0 12px 24px -10px rgba(0,0,0,.7);--cd-hatch:rgba(255,255,255,.05)}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--cd-card:0 0 0 1px rgba(255,255,255,.06),0 1px 3px rgba(0,0,0,.4);--cd-lift:0 10px 15px -3px rgba(0,0,0,.45),0 4px 6px -4px rgba(0,0,0,.35);--cd-control:0 1px 2px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.03);--cd-primary:inset 0 1px 0 rgba(255,255,255,.2),0 1px 2px rgba(0,0,0,.4);--cd-xs:0 1px 2px rgba(0,0,0,.4);--cd-slip:0 12px 24px -10px rgba(0,0,0,.7);--cd-hatch:rgba(255,255,255,.05)}}
`;

/** The depth rules, for a page that draws card parts without the frame (they fall back to flat). */
export function CardStyles() {
  return <style>{CARD_CSS}</style>;
}

/** A card: 12 px corners, the surface, a 1 px ring and a soft drop. */
export const SURFACE = "rounded-panel bg-tk-surface shadow-[var(--cd-card)]";
/** A card lifted once more: the patient card and the section in focus. */
export const LIFT = "shadow-[var(--cd-card),var(--cd-lift)]";
/** Colour changes only, 150 ms on the kit's curve; still under reduced motion. */
export const MOTION =
  "ease-tk transition-[background-color,border-color,color,box-shadow] duration-150 motion-reduce:transition-none";
/** A hidden value's ground: one hue, 135°, 2 px in 6. */
export const HATCH =
  "bg-[repeating-linear-gradient(135deg,var(--cd-hatch)_0_2px,transparent_2px_6px)]";
/** A group label: 11 px caps, spaced. */
export const OVERLINE = "text-micro text-tk-ink-3 font-semibold tracking-[0.06em] uppercase";
/** A link-like action in ocean blue. */
export const LINK = cx(
  "text-tk-accent rounded-mark inline-flex items-center gap-1 px-0.5 font-medium underline-offset-[3px] hover:underline",
  FOCUS,
);
const BTN = cx(
  "rounded-card text-ui inline-flex items-center justify-center gap-1.5 font-medium",
  MOTION,
  FOCUS,
);
/** A quiet button: the surface, a ring, a control shadow. */
export const BTN_SEC = cx(
  BTN,
  "bg-tk-surface text-tk-ink hover:bg-tk-sunk h-8 px-3 shadow-[var(--cd-control),0_0_0_1px_var(--tk-line-strong)]",
);
export const BTN_SEC_S = cx(
  BTN,
  "bg-tk-surface text-tk-ink hover:bg-tk-sunk text-cap h-7 px-2.5 shadow-[var(--cd-control),0_0_0_1px_var(--tk-line-strong)]",
);
export const BTN_GHOST = cx(
  BTN,
  "text-tk-ink-2 hover:bg-tk-hover hover:text-tk-ink text-cap h-7 px-2.5",
);
/** The one filled action: ocean blue. Off, it greys and the words under it say why. */
export const BTN_PRI = cx(
  BTN,
  "bg-tk-brand text-tk-on-brand text-body h-9 px-4 shadow-[var(--cd-primary)] hover:bg-[color-mix(in_srgb,var(--tk-brand),black_14%)]",
  "aria-disabled:bg-tk-line aria-disabled:text-tk-ink-3 aria-disabled:cursor-not-allowed aria-disabled:shadow-[inset_0_0_0_1px_var(--tk-line-strong)]",
);
/** A square tag: words on a quiet ground (never a status colour). */
export const TAG =
  "text-cap text-tk-ink-2 bg-tk-hover rounded-mark inline-flex min-h-[22px] items-center gap-1 px-1.5 font-medium shadow-[inset_0_0_0_1px_var(--tk-line)]";
/** The place: navy on mist. */
export const PLACE_TAG =
  "text-cap text-tk-info-text bg-tk-info-tint rounded-mark inline-flex min-h-[22px] items-center gap-1 px-1.5 font-medium shadow-[inset_0_0_0_1px_var(--tk-line-strong)]";

/* ─── The frame: a rail of cards, a top bar, the page title ────────────────────────────────────────── */

export interface RailItem {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean }>;
  /** Not started: drawn dimmed and cannot be chosen. */
  off?: boolean;
}

type Theme = "light" | "dark" | "auto";
const THEMES: readonly { value: Theme; label: string; icon: ReactNode }[] = [
  { value: "light", label: "Light", icon: <SunIcon {...ICON} className="size-3.5" /> },
  { value: "dark", label: "Dark", icon: <MoonIcon {...ICON} className="size-3.5" /> },
  { value: "auto", label: "System", icon: <MonitorIcon {...ICON} className="size-3.5" /> },
];

/**
 * The workbench frame: a rail with the cards (built ones to choose, not-started ones dimmed and off), a top bar with
 * where you are, the day and the theme, the page title, then the page. Below 1100 px the rail folds into a picker
 * above the title, so a phone can still switch cards. Sets the record look and the Harbour palette on the root, so
 * dialogs follow.
 */
export function CardFrame({
  label,
  mark,
  title,
  sub,
  groups,
  page,
  onGo,
  crumb,
  date,
  foot,
  heading,
  notice,
  toasts,
  children,
}: {
  label: string;
  mark: string;
  title: string;
  sub: string;
  groups: readonly { title?: string; items: readonly RailItem[] }[];
  page: string;
  onGo: (id: string) => void;
  crumb: string;
  date: string;
  foot: { initials: string; name: string; role: string };
  heading: { icon: ReactNode; title: string; sub?: ReactNode };
  notice?: string;
  toasts: Pick<ReturnType<typeof useToasts>, "items" | "dismiss">;
  children: ReactNode;
}) {
  const [theme, setTheme] = useState<Theme>("auto");
  const [find, setFind] = useState("");
  const findRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-tk-look", "mono");
    root.setAttribute("data-tk-palette", "harbour");
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
  }, [theme]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        findRef.current?.focus();
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  const q = find.trim().toLowerCase();
  const all = groups.flatMap((g) => g.items);
  return (
    <div className="bg-tk-bg text-tk-ink font-tk grid min-h-screen grid-cols-1 min-[1100px]:grid-cols-[232px_minmax(0,1fr)]">
      <CardStyles />
      <nav
        aria-label={label}
        className="border-tk-line bg-tk-sunk hidden flex-col gap-3.5 overflow-y-auto border-r px-2.5 py-3.5 min-[1100px]:sticky min-[1100px]:top-0 min-[1100px]:flex min-[1100px]:h-screen"
      >
        <div className="flex items-center gap-2.5 px-1.5 py-1">
          <span
            aria-hidden
            className="bg-tk-ink text-tk-bg rounded-card text-ui grid size-7 shrink-0 place-items-center font-semibold"
          >
            {mark}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-ui font-semibold">{title}</span>
            <span className="text-cap text-tk-ink-3">{sub}</span>
          </span>
        </div>
        <label className="bg-tk-surface rounded-card text-ui text-tk-ink-3 focus-within:outline-tk-accent flex h-8 items-center gap-2 pr-2 pl-2.5 shadow-[var(--cd-control),0_0_0_1px_var(--tk-line)] focus-within:outline-2 focus-within:outline-offset-1">
          <SearchIcon {...ICON} className="size-3.5 shrink-0" />
          <span className="sr-only">Find a card</span>
          <input
            ref={findRef}
            value={find}
            onChange={(e) => setFind(e.target.value)}
            placeholder="Find a card"
            className="text-tk-ink placeholder:text-tk-ink-3 min-w-0 flex-1 bg-transparent outline-none"
          />
          <kbd className="font-tk-mono text-micro text-tk-ink-3 bg-tk-sunk rounded-mark px-1 shadow-[inset_0_0_0_1px_var(--tk-line)]">
            Ctrl K
          </kbd>
        </label>
        {groups.map((g, gi) => {
          const items = g.items.filter((it) => !q || it.label.toLowerCase().includes(q));
          if (!items.length) return null;
          return (
            <div key={g.title ?? gi} className="flex flex-col gap-px">
              {g.title ? <span className={cx(OVERLINE, "px-2 pt-1.5 pb-1")}>{g.title}</span> : null}
              {items.map((it) => {
                const on = it.id === page;
                const Icon = it.icon;
                return (
                  <button
                    key={it.id}
                    type="button"
                    disabled={it.off}
                    aria-current={on ? "page" : undefined}
                    onClick={() => onGo(it.id)}
                    className={cx(
                      "rounded-card text-ui flex min-h-8 w-full items-center gap-2 px-2 py-1 text-left font-medium",
                      MOTION,
                      FOCUS,
                      on
                        ? "bg-tk-surface text-tk-ink shadow-[var(--cd-control),0_0_0_1px_var(--tk-line)]"
                        : it.off
                          ? "text-tk-ink-3 cursor-not-allowed opacity-70"
                          : "text-tk-ink-2 hover:bg-tk-hover hover:text-tk-ink",
                    )}
                  >
                    <Icon
                      {...ICON}
                      className={cx("size-4 shrink-0", on ? "text-tk-ink" : "text-tk-ink-3")}
                    />
                    <span className="min-w-0 flex-1">{it.label}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
        {q && !all.some((it) => it.label.toLowerCase().includes(q)) ? (
          <p className="text-cap text-tk-ink-3 m-0 px-2">No card matches.</p>
        ) : null}
        <div className="border-tk-line mt-auto flex items-center gap-2.5 border-t px-1.5 pt-2.5">
          <span
            aria-hidden
            className="bg-tk-line text-tk-ink-2 text-micro grid size-7 shrink-0 place-items-center rounded-full font-semibold"
          >
            {foot.initials}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-ui font-semibold">{foot.name}</span>
            <span className="text-cap text-tk-ink-3">{foot.role}</span>
          </span>
        </div>
      </nav>

      <div className="flex min-w-0 flex-col">
        <header className="border-tk-line bg-tk-surface text-ui text-tk-ink-3 flex min-h-12 flex-wrap items-center gap-x-2.5 gap-y-1 border-b px-4 py-1.5 min-[900px]:px-7">
          <span>{title}</span>
          <ChevronRightIcon {...ICON} className="size-3 shrink-0" />
          <span className="text-tk-ink font-medium">{crumb}</span>
          <span className={cx("ml-auto", NUM)}>{date}</span>
          <span className="text-cap text-tk-ink-2 inline-flex items-center gap-1.5 font-medium">
            <span aria-hidden className="bg-tk-ink-2 size-1.5 rounded-full" />
            On duty
          </span>
          <SegControl<Theme>
            label="Theme"
            value={theme}
            onChange={setTheme}
            size="s"
            options={THEMES.map((t) => ({ value: t.value, label: t.label, icon: t.icon }))}
            iconsOnly
          />
        </header>

        <main className="flex min-w-0 flex-col gap-5 px-4 pt-5 pb-7 min-[900px]:px-7 min-[900px]:pt-6 min-[900px]:pb-8">
          <label className="text-cap text-tk-ink-2 flex flex-col gap-1 font-medium min-[1100px]:hidden">
            Card
            <select
              value={page}
              onChange={(e) => onGo(e.target.value)}
              className={cx(
                "bg-tk-surface text-body text-tk-ink rounded-card border-tk-line-strong h-9 border px-2.5 shadow-[var(--cd-control)]",
                FOCUS,
              )}
            >
              {groups.map((g, gi) => (
                <optgroup key={g.title ?? gi} label={g.title ?? title}>
                  {g.items.map((it) => (
                    <option key={it.id} value={it.id} disabled={it.off}>
                      {it.label}
                      {it.off ? " (not started)" : ""}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-3.5">
            <span
              aria-hidden
              className="bg-tk-info-tint text-tk-ink rounded-panel grid size-10 shrink-0 place-items-center shadow-[inset_0_0_0_1px_var(--tk-line-strong)]"
            >
              {heading.icon}
            </span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <h1 className="text-fig m-0 leading-tight font-semibold tracking-[-0.03em]">
                {heading.title}
              </h1>
              {heading.sub ? (
                <div className="text-ui text-tk-ink-3 flex flex-wrap items-center gap-x-2 gap-y-1">
                  {heading.sub}
                </div>
              ) : null}
            </div>
          </div>
          {children}
          {notice ? <p className="text-cap text-tk-ink-3 m-0 pt-2">{notice}</p> : null}
        </main>
      </div>
      <ToastRegion items={toasts.items} onDismiss={toasts.dismiss} />
    </div>
  );
}

/* ─── Segmented control and the view tabs ─────────────────────────────────────────────────────────── */

/**
 * A segmented control: a sunk track, the chosen segment lifted on the surface. Navigation, so never ocean blue.
 * Same props as the kit's Segments, so a card can swap it in.
 */
export function SegControl<V extends string>({
  label,
  value,
  onChange,
  options,
  size = "m",
  iconsOnly,
}: {
  label: string;
  value: V;
  onChange: (v: V) => void;
  options: readonly { value: V; label: string; icon?: ReactNode }[];
  size?: "s" | "m";
  /** Draw the icons and keep the words for screen readers. */
  iconsOnly?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="bg-tk-hover rounded-card inline-flex max-w-full flex-wrap gap-0.5 p-0.5 shadow-[inset_0_0_0_1px_var(--tk-line)]"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            title={iconsOnly ? o.label : undefined}
            onClick={() => onChange(o.value)}
            className={cx(
              "rounded-ctl inline-flex items-center justify-center gap-1.5 font-medium",
              size === "s" ? "text-cap min-h-6 px-1.5" : "text-ui min-h-7 px-3",
              MOTION,
              FOCUS,
              on
                ? "bg-tk-surface text-tk-ink shadow-[var(--cd-control),0_0_0_1px_var(--tk-line)]"
                : "text-tk-ink-2 hover:text-tk-ink",
            )}
          >
            {o.icon}
            <span className={iconsOnly ? "sr-only" : undefined}>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

const TAB_ICONS: Record<string, ReactNode> = {
  fill: <PlusIcon {...ICON} className="size-3.5 shrink-0" />,
  card: <ReceiptTextIcon {...ICON} className="size-3.5 shrink-0" />,
  file: <ReceiptTextIcon {...ICON} className="size-3.5 shrink-0" />,
  print: <PrinterIcon {...ICON} className="size-3.5 shrink-0" />,
};

/**
 * A card's views as a segmented tab row (New visit, the patient-held card, Print), anything that goes with them on
 * the right. Same props as the desk frame's Views, so every card swaps it in by its import.
 */
export function CardTabs<V extends string>({
  label,
  tabs,
  value,
  onChange,
  end,
}: {
  label: string;
  tabs: readonly { value: V; label: string; count?: number; icon?: ReactNode }[];
  value: V;
  onChange: (v: V) => void;
  end?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div
        role="tablist"
        aria-label={label}
        className="bg-tk-hover rounded-card flex max-w-full flex-1 flex-wrap gap-0.5 p-0.5 shadow-[inset_0_0_0_1px_var(--tk-line)] sm:flex-none"
      >
        {tabs.map((t) => {
          const on = t.value === value;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onChange(t.value)}
              className={cx(
                "rounded-ctl text-ui inline-flex min-h-7 flex-1 items-center justify-center gap-1.5 px-3 font-medium sm:flex-none",
                MOTION,
                FOCUS,
                on
                  ? "bg-tk-surface text-tk-ink shadow-[var(--cd-control),0_0_0_1px_var(--tk-line)]"
                  : "text-tk-ink-2 hover:text-tk-ink",
              )}
            >
              <span className="hidden sm:contents">{t.icon ?? TAB_ICONS[t.value] ?? null}</span>
              {t.label}
              {t.count !== undefined ? (
                <span
                  className={cx(
                    "text-micro rounded-mark grid min-h-[18px] min-w-[18px] place-items-center px-1 font-semibold",
                    on ? "bg-tk-hover text-tk-ink" : "bg-tk-line text-tk-ink-2",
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
        <span className="text-cap text-tk-ink-3 flex flex-wrap items-center gap-2 font-medium sm:ml-auto">
          {end}
        </span>
      ) : null}
    </div>
  );
}

/* ─── Panel and list rows ──────────────────────────────────────────────────────────────────────────── */

/** A titled card: icon, title, count, a note, actions; then the body. Same props as the desk frame's Panel. */
export function CardPanel({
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
  pad?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={cx(SURFACE, "flex min-w-0 flex-col")}>
      <div className="border-tk-line flex flex-wrap items-center gap-x-2 gap-y-1 border-b px-4 py-3">
        {icon ? <span className="text-tk-ink-3 flex shrink-0">{icon}</span> : null}
        <h3 className="text-body m-0 font-semibold tracking-[-0.01em]">{title}</h3>
        {count !== undefined ? (
          <span
            className={cx(
              "text-micro text-tk-ink-2 bg-tk-hover rounded-mark grid min-h-[18px] min-w-[18px] place-items-center px-1 font-semibold shadow-[inset_0_0_0_1px_var(--tk-line)]",
              NUM,
            )}
          >
            <RollNumber value={count} />
          </span>
        ) : null}
        {actions ? (
          <span className="ml-auto flex flex-wrap items-center gap-1.5">{actions}</span>
        ) : null}
        {aside ? <span className="text-cap text-tk-ink-3 basis-full">{aside}</span> : null}
      </div>
      <div className={cx("min-w-0", pad && "flex flex-col gap-3 p-4")}>{children}</div>
    </section>
  );
}

export function CardLines({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul aria-label={label} className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
      {children}
    </ul>
  );
}

/** One row of a list: words, tags under them, then a time and one action. Same props as the desk frame's Line. */
export function CardLine({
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
  lead?: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5">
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
}

/* ─── Reveal: hidden until someone opens it with a reason; every show and re-hide is logged ─────────── */

export interface RevealReason {
  value: string;
  label: string;
}

export interface RevealLogItem {
  n: number;
  at: string;
  by: string;
  /** What was opened, in words: "1 Dec 2026 · serial 3". */
  what: string;
  where: string;
  act: "shown" | "hidden";
  reason?: string;
}

export const clock = () => new Date().toTimeString().slice(0, 5);

/**
 * Who may see what, and the log. `title` and `verb` name the act ("Show the HIV result", "Show the result");
 * `subject` is the person, for the dialog's line. One hook, so the workbench and the library behave alike.
 */
export function useReveal({
  by,
  title,
  verb,
  subject,
  reasons,
}: {
  by: string;
  title: string;
  verb: string;
  subject: string;
  reasons: readonly RevealReason[];
}) {
  const [shownIds, setShown] = useState<ReadonlySet<string>>(new Set());
  const [log, setLog] = useState<RevealLogItem[]>([]);
  const [asking, setAsking] = useState<{ id: string; what: string; where: string } | null>(null);
  const add = (item: Omit<RevealLogItem, "n" | "at" | "by">) =>
    setLog((l) => [{ n: l.length + 1, at: clock(), by, ...item }, ...l]);
  return {
    isShown: (id: string) => shownIds.has(id),
    ask: (id: string, what: string, where: string) => setAsking({ id, what, where }),
    hide: (id: string, what: string, where: string) => {
      setShown((s) => {
        const n = new Set(s);
        n.delete(id);
        return n;
      });
      add({ what, where, act: "hidden" });
    },
    log,
    dialog: (
      <RevealDialog
        open={!!asking}
        title={title}
        verb={verb}
        line={asking ? `${subject} · ${asking.what}` : ""}
        reasons={reasons}
        onCancel={() => setAsking(null)}
        onConfirm={(reason) => {
          if (!asking) return;
          setShown((s) => new Set(s).add(asking.id));
          add({
            what: asking.what,
            where: asking.where,
            act: "shown",
            reason: reasons.find((r) => r.value === reason)?.label,
          });
          setAsking(null);
        }}
      />
    ),
  };
}
export type Reveal = ReturnType<typeof useReveal>;

function RevealDialog({
  open,
  title,
  verb,
  line,
  reasons,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  verb: string;
  line: string;
  reasons: readonly RevealReason[];
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState<string | null>(null);
  const close = () => {
    setReason(null);
    onCancel();
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title={title}
      description={`${line}. Opening it is written to the access log with your name, the time and the reason.`}
      actions={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button
            tone="primary"
            icon={<EyeIcon {...ICON} className="size-4" />}
            disabledReason={reason ? undefined : "Choose why you are opening it"}
            onClick={() => {
              if (!reason) return;
              onConfirm(reason);
              setReason(null);
            }}
          >
            {verb}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <RadioGroup<string>
          label="Why are you opening it?"
          value={reason}
          onChange={setReason}
          options={reasons}
        />
        <Notice>The list of reasons awaits the CSO’s sign-off.</Notice>
      </div>
    </Dialog>
  );
}

/** A hidden value: hatched, a lock and the word, with the one way to open it (which asks why). */
export function Hidden({
  onShow,
  words = "Hidden",
  show = "Show",
  small,
}: {
  onShow?: () => void;
  words?: string;
  show?: string;
  small?: boolean;
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <span
        className={cx(
          "bg-tk-surface text-tk-ink-2 rounded-ctl inline-flex items-center gap-1.5 font-medium shadow-[inset_0_0_0_1px_var(--tk-line)]",
          small ? "text-cap min-h-[22px] px-1.5" : "text-ui min-h-[26px] px-2",
          HATCH,
        )}
      >
        <LockIcon {...ICON} className={cx("shrink-0", small ? "size-3" : "size-3.5")} />
        {words}
      </span>
      {onShow ? (
        <button type="button" className={cx(LINK, "text-ui")} onClick={onShow}>
          <EyeIcon {...ICON} className="size-3.5 shrink-0" />
          {show}
        </button>
      ) : null}
    </span>
  );
}

/** A hidden field: the hatched sunk field a value would fill, with the lock and Show on the right. */
export function HiddenField({ onShow, words = "Hidden" }: { onShow?: () => void; words?: string }) {
  return (
    <span
      className={cx(
        "bg-tk-sunk border-tk-line rounded-card text-ui text-tk-ink-2 flex min-h-9 items-center gap-2.5 border px-2.5 font-medium",
        HATCH,
      )}
    >
      <LockIcon {...ICON} className="text-tk-ink-3 size-3.5 shrink-0" />
      {words}
      {onShow ? (
        <button type="button" className={cx(LINK, "text-ui ml-auto")} onClick={onShow}>
          <EyeIcon {...ICON} className="size-3.5 shrink-0" />
          Show
        </button>
      ) : null}
    </span>
  );
}

export function HideAgain({
  onHide,
  words = "Hide again",
}: {
  onHide: () => void;
  words?: string;
}) {
  return (
    <button type="button" className={cx(LINK, "text-ui")} onClick={onHide}>
      <EyeOffIcon {...ICON} className="size-3.5 shrink-0" />
      {words}
    </button>
  );
}

export function RevealLog({ items, empty }: { items: readonly RevealLogItem[]; empty: string }) {
  return (
    <CardPanel
      title="Access log"
      count={items.length}
      icon={<ScrollTextIcon {...ICON} className="size-4" />}
    >
      {items.length ? (
        <CardLines label="Access log">
          {items.map((l) => (
            <CardLine
              key={l.n}
              title={`${l.act === "shown" ? "Opened" : "Hidden again"} · ${l.what}`}
              note={`${l.by} · ${l.where}${l.reason ? ` · ${l.reason}` : ""}`}
              meta={l.at}
            />
          ))}
        </CardLines>
      ) : (
        <p className="text-cap text-tk-ink-3 m-0 px-4 py-3">{empty}</p>
      )}
    </CardPanel>
  );
}

/** What a reveal shows, swapping in (150 ms, ease-tk); still under reduced motion. */
export function Revealed({ children }: { children: ReactNode }) {
  return <span className="animate-tk-swap contents motion-reduce:animate-none">{children}</span>;
}

/* ─── The patient card at the head of every view (rule K1) ─────────────────────────────────────────── */

export interface Tile {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  /** A lucide icon at `size-3.5`, before the label. */
  icon?: ReactNode;
}

/** One point on the header's trail: a visit (filled) or another entry (a ring). Shape, never colour, tells them apart. */
export interface TrailPoint {
  date: string;
  kind: "visit" | "other";
  label: string;
}

const dayNo = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86400000;

/**
 * The card's entries over time on one line, oldest on the left, placed by date: how often she has come, at a glance.
 * A visit is a filled dot, another entry a ring; the latest is ringed again. Ink only.
 */
export function VisitTrail({ points, label }: { points: readonly TrailPoint[]; label: string }) {
  const pts = points.filter((p) => /^\d{4}-\d{2}-\d{2}$/.test(p.date)).slice(-24);
  if (!pts.length) return null;
  const a = dayNo(pts[0]!.date);
  const b = dayNo(pts.at(-1)!.date);
  const x = (d: string) => (b > a ? 6 + ((dayNo(d) - a) / (b - a)) * 148 : 80);
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      <svg
        width="160"
        height="16"
        viewBox="0 0 160 16"
        aria-hidden
        className="text-tk-ink shrink-0 overflow-visible"
      >
        <line x1="2" y1="8" x2="158" y2="8" stroke="var(--tk-line-strong)" strokeWidth="1" />
        {pts.map((p, i) => {
          const last = i === pts.length - 1;
          return (
            <g key={`${p.date}-${i}`}>
              {last ? <circle cx={x(p.date)} cy="8" r="6" fill="var(--tk-line)" /> : null}
              <circle
                cx={x(p.date)}
                cy="8"
                r={last ? 3.4 : 3}
                fill={p.kind === "visit" ? "currentColor" : "var(--tk-surface)"}
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </g>
          );
        })}
      </svg>
      <span className={cx("text-cap text-tk-ink-3 font-medium", NUM)}>
        {fmtDate(pts[0]!.date)} to {fmtDate(pts.at(-1)!.date)}
      </span>
      <ol aria-label={label} className="sr-only">
        {pts.map((p, i) => (
          <li key={`${p.date}-${i}`}>
            {p.label} {fmtDate(p.date)}
          </li>
        ))}
      </ol>
    </span>
  );
}

/** A faint guilloche: one ellipse pair turned eighteen times, one hue at low opacity. Decoration, hidden from readers. */
const TURNS = Array.from({ length: 18 }, (_, i) => i * 10);
function Guilloche({ className }: { className: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 400 400"
      className={cx("pointer-events-none absolute -z-10", className)}
    >
      <g fill="none" stroke="currentColor" strokeWidth="1">
        {TURNS.map((t) => (
          <g key={t} transform={`rotate(${t} 200 200)`}>
            <ellipse cx="200" cy="200" rx="190" ry="70" />
            <ellipse cx="200" cy="200" rx="150" ry="52" />
          </g>
        ))}
        <circle cx="200" cy="200" r="190" />
        <circle cx="200" cy="200" r="186" />
      </g>
    </svg>
  );
}

/** One fact on the patient card: an icon and the words. */
export interface Fact {
  icon: ReactNode;
  text: ReactNode;
  mono?: boolean;
}
const isFact = (x: unknown): x is Fact =>
  typeof x === "object" && x !== null && !isValidElement(x) && "text" in x;

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** Icons for facts given as words alone, in the order the cards give them: sex, age, number, then the rest. */
const FACT_ICON = [
  <UserRoundIcon key="s" {...ICON} className="size-3.5" />,
  <CakeIcon key="a" {...ICON} className="size-3.5" />,
  <HashIcon key="n" {...ICON} className="size-3.5" />,
];

/**
 * The patient card: a navy-on-mist strip with the place and the card's kind, the avatar and name, the facts as
 * icon-led chips, the entries over time, then a sunken well of four stats (two by two on a narrow screen). Not the
 * kit's PatientBar: these cards keep allergies and weight their own way, and the bar would mark a missing allergy in
 * amber where it is not a clinical gap.
 */
export function IdentityHeader({
  name,
  facts,
  place,
  tiles,
  badge,
  trail,
}: {
  name: string;
  /** Sex, age, number and address; each as words or as `{ icon, text }`. */
  facts: readonly (ReactNode | Fact)[];
  place: { title: string; note: string };
  tiles: readonly Tile[];
  /** The card's kind: an icon and two or three words, on the strip. */
  badge?: { icon: ReactNode; label: string };
  /** The entries over time, under the facts. */
  trail?: { points: readonly TrailPoint[]; label: string };
}) {
  return (
    <article
      aria-label={`Patient: ${name}`}
      className={cx(
        "bg-tk-surface @container relative isolate flex flex-col overflow-hidden rounded-2xl",
        LIFT,
      )}
    >
      <div className="bg-tk-info-tint border-tk-line-strong text-tk-info-text text-cap flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b px-4 py-2 font-medium @3xl:px-5">
        <HospitalIcon {...ICON} className="text-tk-ink size-3.5 shrink-0" />
        <span>{place.title}</span>
        <span aria-hidden className="opacity-50">
          ·
        </span>
        <span>{place.note}</span>
        {badge ? (
          <span className={cx(PLACE_TAG, "bg-tk-surface ml-auto")}>
            <span className="text-tk-ink flex shrink-0">{badge.icon}</span>
            {badge.label}
          </span>
        ) : null}
      </div>
      <div className="relative isolate">
        <Guilloche className="text-tk-ink -top-24 -right-16 size-[420px] opacity-[0.07]" />
        <div className="flex min-w-0 items-start gap-4 px-4 pt-4 pb-4 @3xl:p-5">
          <span
            aria-hidden
            className="bg-tk-info-tint text-tk-info-text rounded-panel text-head grid size-14 shrink-0 place-items-center font-semibold tracking-[-0.02em] shadow-[inset_0_0_0_1px_var(--tk-line-strong),var(--cd-xs)]"
          >
            {initialsOf(name)}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <h2 className="text-fig m-0 leading-tight font-semibold tracking-[-0.03em]">{name}</h2>
            <ul aria-label="About the patient" className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {facts.map((f, i) => {
                const fact: Partial<Fact> & { text: ReactNode } = isFact(f)
                  ? f
                  : { icon: FACT_ICON[i], text: f };
                return (
                  <li
                    key={i}
                    className={cx(
                      "bg-tk-surface text-ui rounded-ctl flex min-h-[26px] items-center gap-1.5 py-0.5 pr-2 pl-1.5 font-medium shadow-[inset_0_0_0_1px_var(--tk-line),var(--cd-xs)]",
                      NUM,
                      fact.mono && "font-tk-mono",
                    )}
                  >
                    <span className="text-tk-ink-3 flex shrink-0">
                      {fact.icon ?? <MapPinIcon {...ICON} className="size-3.5" />}
                    </span>
                    <span className="min-w-0">{fact.text}</span>
                  </li>
                );
              })}
            </ul>
            {trail ? <VisitTrail points={trail.points} label={trail.label} /> : null}
          </div>
        </div>
        <dl className="bg-tk-sunk rounded-panel m-0 mx-3 mb-3 grid grid-cols-2 shadow-[inset_0_0_0_1px_var(--tk-line)] @2xl:grid-cols-4">
          {tiles.map((t, i) => (
            <div
              key={t.label}
              className={cx(
                "border-tk-line flex min-w-0 flex-col gap-1 px-3.5 py-3",
                i % 2 === 1 && "border-l",
                i >= 2 && "border-t @2xl:border-t-0",
                i === 2 && "@2xl:border-l",
              )}
            >
              <dt className="text-cap text-tk-ink-3 flex items-center gap-1.5 font-medium">
                {t.icon ? <span className="flex shrink-0">{t.icon}</span> : null}
                {t.label}
              </dt>
              <dd
                className={cx(
                  "m-0",
                  NUM,
                  typeof t.value === "number"
                    ? "text-fig leading-tight font-medium tracking-[-0.02em]"
                    : "text-title leading-snug font-semibold tracking-[-0.015em]",
                )}
              >
                {t.value}
              </dd>
              {t.note ? <dd className="text-cap text-tk-ink-3 m-0 font-medium">{t.note}</dd> : null}
            </div>
          ))}
        </dl>
      </div>
    </article>
  );
}

/* ─── Saved entries: a timeline, and the entry it opens ────────────────────────────────────────────── */

export interface SavedItem {
  id: string;
  title: ReactNode;
  /** A small code beside the title: "serial 3". */
  tag?: ReactNode;
  meta: ReactNode;
  /** Under the meta: the hidden result, or a revealed word. */
  extra?: ReactNode;
  onOpen?: () => void;
}

/** The saved entries as a timeline, newest first; the newest dot filled. Each opens in a centred dialog. */
export function SavedTimeline({
  title = "Saved visits",
  items,
  empty,
  foot,
}: {
  title?: string;
  /** Newest first. */
  items: readonly SavedItem[];
  empty: string;
  foot?: ReactNode;
}) {
  return (
    <section className={cx(SURFACE, "flex min-w-0 flex-col")}>
      <div className="border-tk-line flex flex-wrap items-center gap-2 border-b px-4 py-3">
        <HistoryIcon {...ICON} className="text-tk-ink-3 size-3.5 shrink-0" />
        <h3 className="text-body m-0 font-semibold tracking-[-0.01em]">{title}</h3>
        <span
          className={cx(
            "text-micro text-tk-ink-2 bg-tk-hover rounded-mark grid min-h-[18px] min-w-[18px] place-items-center px-1 font-semibold shadow-[inset_0_0_0_1px_var(--tk-line)]",
            NUM,
          )}
        >
          <RollNumber value={items.length} />
        </span>
        <span className={cx(OVERLINE, "ml-auto")}>Newest first</span>
      </div>
      {items.length ? (
        <ol aria-label={title} className="m-0 flex list-none flex-col p-0 py-1">
          {items.map((it, i) => (
            <li
              key={it.id}
              className={cx(
                "relative grid grid-cols-[20px_minmax(0,1fr)_auto] gap-x-2.5 gap-y-0.5 px-4 py-2.5",
                i < items.length - 1 &&
                  "before:bg-tk-line before:absolute before:top-[22px] before:-bottom-3 before:left-[25px] before:w-[1.5px] before:content-['']",
              )}
            >
              <span
                aria-hidden
                className={cx(
                  "relative z-10 mt-[5px] ml-[5px] size-[9px] rounded-full",
                  i === 0
                    ? "bg-tk-ink shadow-[0_0_0_1.5px_var(--tk-ink),0_0_0_4px_var(--tk-line)]"
                    : "bg-tk-surface shadow-[0_0_0_1.5px_var(--tk-ink-4)]",
                )}
              />
              <span className="text-ui flex min-w-0 flex-wrap items-center gap-1.5 font-semibold">
                {it.title}
                {it.tag ? (
                  <span className={cx(TAG, "font-tk-mono text-micro min-h-5")}>{it.tag}</span>
                ) : null}
              </span>
              <span className="col-start-3 row-span-3 row-start-1">
                {it.onOpen ? (
                  <button type="button" className={BTN_SEC_S} onClick={it.onOpen}>
                    Open
                  </button>
                ) : null}
              </span>
              <span className="text-cap text-tk-ink-3 col-start-2 font-medium">{it.meta}</span>
              {it.extra ? <span className="col-start-2 mt-1">{it.extra}</span> : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-cap text-tk-ink-3 m-0 px-4 py-3">{empty}</p>
      )}
      {foot ? (
        <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-4 py-2.5">{foot}</p>
      ) : null}
    </section>
  );
}

/**
 * One saved entry, opened in a centred dialog: its answers section by section, as saved (a saved entry is never
 * changed). Answers that show or imply a sensitive result stay hidden until shown with a reason (`onShow`).
 */
export function EntryDialog({
  open,
  title,
  description,
  sections,
  fields,
  values,
  hide,
  onShow,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  sections: readonly SectionDef[];
  fields: readonly FieldDef[];
  values: Values;
  hide: boolean;
  onShow?: () => void;
  onClose: () => void;
}) {
  const groups = sections
    .map((s) => ({
      s,
      here: fields.filter((f) => f.section === s.id && shown(values, f) && answered(values, f)),
    }))
    .filter((g) => g.here.length);
  const hidden = hide && fields.some((f) => f.sensitive && answered(values, f));
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="wide"
      actions={<Button onClick={onClose}>Close</Button>}
    >
      <div className="flex flex-col gap-4">
        {hidden ? <Hidden words="Answers that show the result are hidden" onShow={onShow} /> : null}
        {groups.length ? (
          groups.map(({ s, here }) => (
            <section key={s.id} className="flex flex-col gap-2">
              <h4 className={cx(OVERLINE, "m-0")}>{s.title}</h4>
              <dl className="text-ui m-0 grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
                {here.map((f) => (
                  <Attr key={f.key} label={f.label}>
                    <SheetValue f={f} v={values} blank={false} hide={hide} />
                  </Attr>
                ))}
              </dl>
            </section>
          ))
        ) : (
          <p className="text-ui text-tk-ink-3 m-0">Nothing was answered on this entry.</p>
        )}
      </div>
    </Dialog>
  );
}

/* ─── The wallet slip and the patient-held faces ──────────────────────────────────────────────────── */

/** One attribute on a slip's four-column grid. */
export interface SlipCell {
  label: string;
  value: ReactNode;
  span?: 1 | 2 | 3 | 4;
  /** The name: larger, semibold. */
  strong?: boolean;
  mono?: boolean;
}
const SPAN: Record<number, string> = {
  1: "col-span-1",
  2: "col-span-2",
  3: "col-span-3",
  4: "col-span-4",
};
/** Free columns laid on the four-column grid: one runs across, two share it, three take a row then halves. */
const COL_SPANS: Record<number, readonly number[]> = { 1: [4], 2: [2, 2], 3: [4, 2, 2] };

/**
 * A card the patient holds, wallet-sized: 1.6 : 1, at most 440 px wide, every size in `em` of one container unit
 * (width ÷ 30, never under 11 px on screen), so it reads on a phone without sideways scroll. A header row (the
 * emblem, where and what, the stamps in the corner), a four-column grid of attributes (`cells`, or free `columns`
 * laid on the grid), an optional band (the result bar), and a one-line signature strip. On `paper` it is black on
 * white with a hairline, 90 mm wide, and the unit has no floor. Content longer than the face grows it, never cut.
 */
export function LandscapeCard({
  kicker,
  title,
  emblem,
  corner,
  cells,
  columns,
  band,
  foot,
  paper,
  label,
}: {
  kicker: string;
  title: string;
  /** The card's own mark: a lucide icon at `size-[1.1em]`, drawn navy on mist. */
  emblem?: ReactNode;
  /** The top right: the card's stamps (`Corner`). */
  corner?: ReactNode;
  cells?: readonly SlipCell[];
  columns?: readonly ReactNode[];
  band?: { label: string; children: ReactNode; hatched?: boolean };
  foot?: readonly { label: string; value?: ReactNode }[];
  paper?: boolean;
  label?: string;
}) {
  const spans = COL_SPANS[columns?.length ?? 0] ?? [];
  return (
    <div className={cx("@container", paper ? "w-[90mm] shrink-0" : "w-full max-w-[440px]")}>
      <article
        aria-label={label}
        className={cx(
          "text-tk-ink relative isolate flex aspect-[1.6] flex-col rounded-[0.9em] leading-[1.3]",
          paper
            ? "border-tk-ink border-[1.25px] text-[calc(100cqw/30)]"
            : "bg-tk-surface text-[max(11px,calc(100cqw/30))] shadow-[var(--cd-card),var(--cd-slip)]",
        )}
      >
        {paper ? null : (
          <span aria-hidden className="absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
            <Guilloche className="text-tk-ink -top-[9em] -right-[6em] size-[24em] opacity-[0.08]" />
          </span>
        )}
        <div
          className={cx(
            "flex items-center gap-[0.6em] border-b px-[1.1em] pt-[0.85em] pb-[0.7em]",
            paper ? "border-tk-line-strong" : "border-tk-line",
          )}
        >
          {emblem ? (
            <span
              aria-hidden
              className={cx(
                "grid size-[1.9em] shrink-0 place-items-center rounded-[0.5em]",
                paper
                  ? "border-tk-ink border"
                  : "bg-tk-info-tint text-tk-ink shadow-[inset_0_0_0_1px_var(--tk-line-strong)]",
              )}
            >
              {emblem}
            </span>
          ) : null}
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-tk-ink-3 text-[0.68em] font-semibold tracking-[0.05em] uppercase">
              {kicker}
            </span>
            <span className="text-[1.08em] leading-[1.15] font-semibold tracking-[-0.015em]">
              {title}
            </span>
          </span>
          {corner ? (
            <span className="ml-auto flex shrink-0 flex-wrap items-stretch justify-end gap-[0.35em]">
              {corner}
            </span>
          ) : null}
        </div>
        {cells ? (
          <dl className="m-0 grid flex-1 grid-cols-4 content-start gap-x-[0.9em] gap-y-[0.55em] px-[1.1em] pt-[0.7em] pb-[0.6em]">
            {cells.map((c) => (
              <div key={c.label} className={cx("min-w-0", SPAN[c.span ?? 1])}>
                <dt className="text-tk-ink-3 text-[0.66em] font-medium tracking-[0.01em]">
                  {c.label}
                </dt>
                <dd
                  className={cx(
                    "m-0 mt-[0.05em] leading-[1.25]",
                    NUM,
                    c.strong
                      ? "text-[1.05em] font-semibold tracking-[-0.015em]"
                      : "text-[0.86em] font-medium",
                    c.mono && "font-tk-mono",
                  )}
                >
                  {c.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        {columns ? (
          <div className="grid flex-1 grid-cols-4 content-start gap-x-[0.9em] gap-y-[0.7em] px-[1.1em] pt-[0.7em] pb-[0.6em] text-[0.86em]">
            {columns.map((c, i) => (
              <div key={i} className={cx("flex min-w-0 flex-col gap-[0.5em]", SPAN[spans[i] ?? 4])}>
                {c}
              </div>
            ))}
          </div>
        ) : null}
        {band ? (
          <div
            className={cx(
              "mx-[1.1em] flex min-h-[2.3em] flex-wrap items-center gap-x-[0.55em] gap-y-[0.2em] rounded-[0.5em] py-[0.2em] pr-[0.35em] pl-[0.7em] text-[0.86em]",
              paper ? "border-tk-ink border" : "bg-tk-sunk shadow-[inset_0_0_0_1px_var(--tk-line)]",
              band.hatched && !paper && HATCH,
            )}
          >
            <span className="text-tk-ink-3 text-[0.85em] font-medium">{band.label}</span>
            {band.children}
          </div>
        ) : null}
        {foot ? (
          <dl
            className={cx(
              "m-0 mt-[0.6em] flex flex-wrap items-baseline gap-x-[1em] gap-y-[0.2em] border-t px-[1.1em] pt-[0.55em] pb-[0.7em] text-[0.86em]",
              paper ? "border-tk-line-strong" : "border-tk-line",
            )}
          >
            {foot.map((x) => (
              <div
                key={x.label}
                className={cx(
                  "flex min-w-0 items-baseline gap-[0.35em]",
                  x.value === undefined && "min-w-[6em] flex-1",
                )}
              >
                <dt className="text-tk-ink-3 text-[0.85em] font-medium">{x.label}</dt>
                <dd className={cx("m-0 font-medium", NUM, x.value === undefined && "flex-1")}>
                  {x.value ?? (
                    <span aria-hidden className="border-tk-line-strong block h-[0.9em] border-b" />
                  )}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
      </article>
    </div>
  );
}

/**
 * A stamp in a card's corner: a small label over the value, in a ruled box. `stamp` is the card's own number,
 * double-ruled and in mono.
 */
export function Corner({
  label,
  stamp,
  children,
}: {
  label: string;
  stamp?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        "bg-tk-surface flex flex-col rounded-[0.4em] pt-[0.25em] pb-[0.3em] text-right leading-[1.15]",
        stamp
          ? "px-[0.6em] shadow-[inset_0_0_0_1.25px_var(--tk-ink),inset_0_0_0_2.5px_var(--tk-surface),inset_0_0_0_3.1px_var(--tk-ink)]"
          : "px-[0.5em] shadow-[inset_0_0_0_1px_var(--tk-line-strong)]",
      )}
    >
      <span className="text-tk-ink-3 text-[0.62em] font-medium">{label}</span>
      <span className={cx("text-[0.92em] font-medium tracking-[0.01em]", NUM, "font-tk-mono")}>
        {children}
      </span>
    </span>
  );
}

/** A patient-held face on screen, with its caption ("Front", "Back"). */
export function CardFaceFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="m-0 flex min-w-0 flex-col gap-2">
      <figcaption className={OVERLINE}>{label}</figcaption>
      {children}
    </figure>
  );
}

/**
 * A slip or a folded card on paper: inside a dashed cut line (the only dashed line in the system) with scissors,
 * at true wallet size, and a note beside it. Several faces are drawn one under the other with a fold line between.
 */
export function CutSlip({
  title,
  note,
  faces,
}: {
  title: string;
  note: ReactNode;
  faces: readonly ReactNode[];
}) {
  return (
    <div className="flex break-inside-avoid flex-wrap items-center gap-x-[1.6em] gap-y-[0.8em] pt-[1.4em]">
      <div className="border-tk-ink-3 relative shrink-0 rounded-[1em] border-[1.5px] border-dashed p-[0.6em]">
        <span
          aria-hidden
          className="bg-tk-surface text-tk-ink-3 absolute -top-[0.75em] left-[1.2em] flex px-[0.3em]"
        >
          <ScissorsIcon {...ICON} className="size-[1.3em]" />
        </span>
        <div className="flex flex-col">
          {faces.map((f, i) => (
            <div key={i} className="flex flex-col">
              {i > 0 ? (
                <span className="text-tk-ink-3 border-tk-ink-3 my-[0.4em] border-t border-dashed pt-[0.1em] text-center text-[0.7em]">
                  Fold here
                </span>
              ) : null}
              {f}
            </div>
          ))}
        </div>
      </div>
      <p className="text-tk-ink-2 m-0 min-w-[12em] flex-1 text-[0.85em] leading-[1.45]">
        <span className="text-tk-ink block text-[1.05em] font-semibold">{title}</span>
        {note}
      </p>
    </div>
  );
}

/* ─── Sheet parts: A4, black on white whatever the theme ───────────────────────────────────────────── */

/**
 * The paper palette, set on a sheet's root: black on white, grey hairlines, so a sheet survives a photocopier and
 * stays light in a dark theme.
 */
export const PAPER_STYLE = {
  "--tk-bg": "#ffffff",
  "--tk-surface": "#ffffff",
  "--tk-sunk": "#f4f4f4",
  "--tk-hover": "#f4f4f4",
  "--tk-ink": "#111111",
  "--tk-ink-2": "#333333",
  "--tk-ink-3": "#555555",
  "--tk-ink-4": "#888888",
  "--tk-line": "#d6d6d6",
  "--tk-line-strong": "#bbbbbb",
  "--tk-info-tint": "#ffffff",
  "--tk-info-text": "#111111",
  colorScheme: "light",
} as CSSProperties;

/** Inside a sheet's section, an attribute is a ruled row: the question on the left, the answer on the right. */
const SheetRow = createContext(false);

/** The head of a sheet: where and what, the title, the card's number boxed; then who, in a ruled grid. */
export function SheetHead({
  kicker,
  title,
  number,
  ids,
}: {
  kicker: string;
  title: string;
  /** The card's own number on the right: "Serial no. 3". */
  number?: ReactNode;
  ids: readonly { label: string; value: ReactNode; strong?: boolean }[];
}) {
  return (
    <header className="flex flex-col gap-[1.1em] [counter-reset:psec]">
      <div className="border-tk-ink flex flex-wrap items-start gap-x-[1.4em] gap-y-[0.6em] border-b-2 pb-[1.1em]">
        <span className="flex min-w-0 flex-1 flex-col gap-[0.2em]">
          <span className="text-tk-ink-2 text-[0.8em] font-semibold tracking-[0.08em] uppercase">
            {kicker}
          </span>
          <span className="text-[2.1em] leading-[1.05] font-semibold tracking-[-0.03em]">
            {title}
          </span>
        </span>
        {number ? (
          <span
            className={cx(
              "border-tk-ink rounded-[0.45em] border-2 px-[0.7em] py-[0.45em] text-[0.95em] font-medium",
              NUM,
            )}
          >
            {number}
          </span>
        ) : null}
      </div>
      <dl className="border-tk-ink bg-tk-line-strong m-0 grid grid-cols-2 gap-px overflow-hidden rounded-[0.6em] border @lg:grid-cols-4">
        {ids.map((x) => (
          <div
            key={x.label}
            className={cx(
              "bg-tk-surface flex min-w-0 flex-col px-[0.8em] pt-[0.55em] pb-[0.6em]",
              x.strong && "col-span-2",
            )}
          >
            <dt className="text-tk-ink-3 text-[0.75em] font-medium">{x.label}</dt>
            <dd
              className={cx(
                "m-0 mt-[0.1em]",
                NUM,
                x.strong
                  ? "text-[1.3em] font-semibold tracking-[-0.02em]"
                  : "text-[1.02em] font-medium",
              )}
            >
              {x.value}
            </dd>
          </div>
        ))}
      </dl>
    </header>
  );
}

/** A numbered section: a black tab with its number, the title, the source on the right; then ruled rows. */
export function SheetSection({
  title,
  source,
  children,
}: {
  title: string;
  source?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col pt-[1.15em]">
      <h3 className="border-tk-ink m-0 flex flex-wrap items-center gap-x-[0.6em] gap-y-[0.2em] border-b pb-[0.35em] [counter-increment:psec]">
        <span
          aria-hidden
          className="bg-tk-ink text-tk-surface grid size-[1.6em] shrink-0 place-items-center rounded-[0.35em] text-[0.9em] font-semibold before:content-[counter(psec)]"
        />
        <span className="text-[1.15em] font-semibold tracking-[-0.01em]">{title}</span>
        {source ? (
          <span className="text-tk-ink-3 font-tk-mono ml-auto text-[0.75em] font-normal">
            {source}
          </span>
        ) : null}
      </h3>
      <SheetRow.Provider value>
        <dl className="m-0 grid grid-cols-1 gap-x-[2.2em] @xs:grid-cols-2">{children}</dl>
      </SheetRow.Provider>
    </section>
  );
}

/**
 * One attribute. In a sheet's section, a ruled row: the question on the left (a show rule, "If …", under it), the
 * answer on the right. Elsewhere, a small quiet label over a strong value.
 */
export function Attr({
  label,
  note,
  wide,
  children,
}: {
  label: string;
  note?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  const row = useContext(SheetRow);
  if (row)
    return (
      <div
        className={cx(
          "border-tk-line flex min-h-[2.3em] min-w-0 flex-wrap items-end justify-between gap-x-[0.8em] gap-y-[0.25em] border-b pt-[0.5em] pb-[0.35em]",
          wide && "@xs:col-span-2",
        )}
      >
        <dt className="min-w-[8em] flex-1 text-[0.95em]">
          {label}
          {note ? <span className="text-tk-ink-3 block text-[0.85em]">{note}</span> : null}
        </dt>
        <dd className={cx("m-0 max-w-full text-[0.95em] font-medium", wide && "basis-full")}>
          {children}
        </dd>
      </div>
    );
  return (
    <div className={cx("flex min-w-0 flex-col gap-[0.15em]", wide && "@xs:col-span-2")}>
      <dt className="text-tk-ink-3 text-[0.78em]">
        {label}
        {note ? <span className="text-tk-ink-3 block text-[0.9em]">{note}</span> : null}
      </dt>
      <dd className="text-tk-ink m-0 font-medium">{children}</dd>
    </div>
  );
}

/** A line to write on, for a blank sheet: a fixed width in a sheet's row, the full width elsewhere. */
export function WriteLine({ tall }: { tall?: boolean }) {
  const row = useContext(SheetRow);
  return (
    <span
      aria-hidden
      className={cx(
        "border-tk-ink block border-b",
        row ? "w-[12em] max-w-full" : "w-full",
        tall ? "h-[3.2em]" : "h-[1.2em]",
      )}
    />
  );
}

/** A value that was not recorded, said in words (rule N1). */
export function NotRecorded({ words = "Not recorded" }: { words?: string }) {
  return <span className="text-tk-ink-3 font-normal">{words}</span>;
}

/** One coded answer as a small square tag. */
export function CodeChip({ children }: { children: ReactNode }) {
  return (
    <span className="border-tk-line-strong rounded-mark inline-flex items-center border px-[0.45em] py-[0.05em] text-[0.92em] font-medium">
      {children}
    </span>
  );
}

/** An answer to tick by hand, on a blank sheet: a square box. */
export function TickBox({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-[0.35em] font-normal">
      <span
        aria-hidden
        className="border-tk-ink inline-block size-[0.95em] shrink-0 rounded-[0.15em] border"
      />
      {label}
    </span>
  );
}

/**
 * A field's value on a sheet: chips for the chosen answers, the typed value with its unit, a date in letters; on a
 * blank sheet, boxes to tick or a line to write on; masked on screen when it is sensitive and `hide` is set.
 */
export function SheetValue({
  f,
  v,
  blank,
  hide,
}: {
  f: FieldDef;
  v: Values;
  blank: boolean;
  hide?: boolean;
}) {
  if (blank) {
    if (f.options)
      return (
        <span
          className={
            f.options.length > 4
              ? "grid grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] gap-x-[0.9em] gap-y-[0.25em]"
              : "flex flex-wrap justify-end gap-x-[0.9em] gap-y-[0.25em]"
          }
        >
          {f.options.map((o) => (
            <TickBox key={o.value} label={o.label} />
          ))}
        </span>
      );
    return <WriteLine tall={f.kind === "long"} />;
  }
  if (!answered(v, f)) return <NotRecorded />;
  if (hide && f.sensitive)
    return (
      <span className="text-tk-ink-3 inline-flex items-center gap-[0.3em] font-normal">
        <LockIcon {...ICON} className="size-[0.9em] shrink-0" />
        Hidden on screen
      </span>
    );
  if (f.options) {
    const chosen = f.kind === "multi" ? list(v, f.key) : [str(v, f.key)];
    return (
      <span className="flex flex-wrap gap-[0.3em]">
        {chosen.map((x) => (
          <CodeChip key={x}>{f.options!.find((o) => o.value === x)?.label ?? x}</CodeChip>
        ))}
      </span>
    );
  }
  const x = str(v, f.key);
  if (f.kind === "date") return <span className={NUM}>{fmtDate(x)}</span>;
  return (
    <span className={NUM}>
      {x}
      {f.unit ? <span className="text-tk-ink-3 font-normal"> {f.unit}</span> : null}
    </span>
  );
}

/** The foot of a sheet: who signs, with a line to sign on, and the date. */
export function SignOff({
  items,
  note,
}: {
  items: readonly { label: string; value?: ReactNode }[];
  note?: ReactNode;
}) {
  return (
    <footer className="border-tk-ink mt-[1.4em] flex flex-col gap-[0.8em] border-t pt-[0.9em]">
      <div className="grid grid-cols-1 gap-x-[1.4em] gap-y-[0.9em] @2xs:grid-cols-3">
        {items.map((x) => (
          <div key={x.label} className="flex min-w-0 flex-col gap-[0.2em]">
            <span className="text-tk-ink min-h-[1.3em] font-medium">{x.value ?? ""}</span>
            <span className="border-tk-ink text-tk-ink-3 border-t pt-[0.15em] text-[0.78em]">
              {x.label}
            </span>
          </div>
        ))}
      </div>
      {note ? <div className="text-tk-ink-3 text-[0.72em]">{note}</div> : null}
    </footer>
  );
}
