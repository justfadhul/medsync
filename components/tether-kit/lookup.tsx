"use client";

import type { ReactElement, ReactNode } from "react";
import { Fragment, useRef, useState } from "react";
import { Combobox as BaseCombobox } from "@base-ui/react/combobox";
import { Input as BaseInput } from "@base-ui/react/input";
import { Menu as BaseMenu } from "@base-ui/react/menu";
// Base UI ships the one-time-code field as a preview API (1.5); pin and recheck on upgrade.
import { OTPFieldPreview as OTPField } from "@base-ui/react/otp-field";
import { Popover as BasePopover } from "@base-ui/react/popover";
import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { CheckIcon, ChevronDownIcon, ChevronsUpDownIcon, SearchIcon, XIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  FIELD_CONTROL,
  FIELD_FRAME,
  FIELD_SIZE,
  FOCUS,
  ICON,
  POPUP,
  POPUP_ROW,
  STATE,
} from "./core";
import { useFrameState } from "./field";
import { Flag } from "./flags";
import { useDensity } from "./root";

/**
 * Set 5 · Menus and lookups (docs/tether-kit/gate-a-proposal.md). Behaviour from Base UI Combobox, Menu, Popover,
 * Tooltip and OTPField; PhoneField on Base UI Input and Menu.
 *
 *   find one (or a few) in a long list .......... Combobox: type to narrow, arrows to move, Enter to choose
 *   a few actions on one thing .................. Menu, from a "More" button
 *   a little more to read, next to the thing ..... Popover (a word you may not know, a short how-to)
 *   the name of an icon-only button ............. Tooltip, on hover and focus; never the only place a fact lives
 *   a code sent by SMS .......................... CodeField, one box per digit
 *   a phone number .............................. PhoneField, with its country code and grouped digits
 *
 * Floating parts share the kit's popup surface and row (POPUP, POPUP_ROW), open on the expo-out curve and take
 * the density of the page that opened them.
 */

// ─── shared ─────────────────────────────────────────────────────────────────────────────────────────

/** The floating list's placement wrapper: portalled, so it carries the kit's attributes and density itself. */
function Floating({ density, children }: { density: string; children: ReactNode }) {
  return (
    <div data-pw="" data-density={density} className="contents">
      {children}
    </div>
  );
}

export interface LookupOption {
  value: string;
  label: string;
  /** A second line: where, what kind. */
  description?: string;
}

// ─── Combobox ───────────────────────────────────────────────────────────────────────────────────────

/**
 * Find one in a long list by typing: clinics, districts, medicines. The list narrows as the person types and says
 * so when nothing matches. With `multiple`, choices become chips inside the field, each with its own remove button.
 * Put it in a `Field` for its label, hint and error.
 */
export function Combobox({
  options,
  placeholder = "Type to search",
  value,
  defaultValue,
  onValueChange,
  multiple,
  emptyText = "Nothing matches. Check the spelling, or try fewer letters.",
  disabled,
  className,
}: {
  options: readonly LookupOption[];
  placeholder?: string;
  /** One value, or several with `multiple`. */
  value?: string | string[] | null;
  defaultValue?: string | string[] | null;
  onValueChange?: (value: string | string[] | null) => void;
  multiple?: boolean;
  emptyText?: string;
  disabled?: boolean;
  className?: string;
}) {
  const density = useDensity();
  const frame = useFrameState(disabled);
  const find = (v: string | null | undefined) => options.find((o) => o.value === v) ?? null;
  const toItems = (v: string | string[] | null | undefined) =>
    multiple
      ? (Array.isArray(v) ? v : v ? [v] : []).map(find).filter((o): o is LookupOption => !!o)
      : find(Array.isArray(v) ? v[0] : v);
  const controlled = value !== undefined;
  // Several choices sit in one row that scrolls sideways (owner ruling, 28 Nov 2026): the field never grows a
  // second line. A new chip scrolls the row to its end, so the typing place stays in view; a mouse wheel scrolls
  // the row sideways.
  const strip = useRef<HTMLDivElement>(null);
  const toEnd = () =>
    requestAnimationFrame(() => {
      const el = strip.current;
      if (el) el.scrollLeft = el.scrollWidth;
    });
  // Escape closes the list and nothing more. Base UI clears every choice on Escape when the list is closed; with
  // several chosen, one stray key would lose them all, so Clear and Backspace stay the ways to remove.
  const [open, setOpen] = useState(false);
  const input = (
    <BaseCombobox.Input
      placeholder={placeholder}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !open) e.preventBaseUIHandler();
      }}
      className={cn(
        FIELD_CONTROL,
        "px-1 in-data-[density=desk]:px-1",
        multiple ? "min-w-[8rem] shrink-0 grow" : "min-w-[8rem]",
      )}
    />
  );
  return (
    <div className={cn("grid w-full min-w-0 grid-cols-[minmax(0,40rem)]", className)}>
      <BaseCombobox.Root
        items={options as LookupOption[]}
        multiple={multiple}
        itemToStringLabel={(o: LookupOption) => o.label}
        itemToStringValue={(o: LookupOption) => o.value}
        isItemEqualToValue={(a: LookupOption, b: LookupOption) => a.value === b.value}
        {...(controlled ? { value: toItems(value) } : { defaultValue: toItems(defaultValue) })}
        onValueChange={(v: LookupOption | LookupOption[] | null) => {
          if (multiple) toEnd();
          onValueChange?.(Array.isArray(v) ? v.map((o) => o.value) : (v?.value ?? null));
        }}
        disabled={disabled}
        onOpenChange={setOpen}
      >
        <BaseCombobox.InputGroup
          {...frame}
          className={cn(FIELD_FRAME, FIELD_SIZE, "items-center gap-1.5 pr-1.5 pl-3")}
        >
          <SearchIcon
            {...ICON}
            className="text-pw-ink-3 size-5 shrink-0 in-data-[density=desk]:size-4"
          />
          {multiple ? (
            <BaseCombobox.Chips
              ref={strip}
              onWheel={(e) => {
                if (strip.current && Math.abs(e.deltaY) > Math.abs(e.deltaX))
                  strip.current.scrollLeft += e.deltaY;
              }}
              className="flex min-w-0 flex-1 [scrollbar-width:none] items-center gap-1.5 self-stretch overflow-x-auto overscroll-x-contain [contain:inline-size] [&::-webkit-scrollbar]:hidden"
            >
              <BaseCombobox.Value>
                {(chosen: LookupOption[]) =>
                  chosen.map((o) => (
                    <BaseCombobox.Chip
                      key={o.value}
                      aria-label={o.label}
                      className="bg-pw-surface-3 text-pw-ink inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full py-0.5 pr-1 pl-3 text-[0.9375rem] font-semibold in-data-[density=desk]:min-h-6 in-data-[density=desk]:text-[0.8125rem]"
                    >
                      {o.label}
                      <BaseCombobox.ChipRemove
                        aria-label={`Remove ${o.label}`}
                        className={cn(
                          "text-pw-ink-2 relative grid size-6 cursor-pointer place-items-center rounded-full [&_svg]:size-3.5",
                          FOCUS,
                          STATE,
                        )}
                      >
                        <XIcon {...ICON} />
                      </BaseCombobox.ChipRemove>
                    </BaseCombobox.Chip>
                  ))
                }
              </BaseCombobox.Value>
              {input}
            </BaseCombobox.Chips>
          ) : (
            input
          )}
          <BaseCombobox.Clear
            aria-label="Clear"
            className={cn(
              "text-pw-ink-3 relative grid size-9 shrink-0 cursor-pointer place-items-center rounded-full in-data-[density=desk]:size-7 [&_svg]:size-4",
              FOCUS,
              STATE,
            )}
          >
            <XIcon {...ICON} />
          </BaseCombobox.Clear>
          <BaseCombobox.Trigger
            aria-label="Show all"
            className={cn(
              "text-pw-ink-3 relative grid size-9 shrink-0 cursor-pointer place-items-center rounded-full in-data-[density=desk]:size-7 [&_svg]:size-4",
              FOCUS,
              STATE,
            )}
          >
            <ChevronsUpDownIcon {...ICON} />
          </BaseCombobox.Trigger>
        </BaseCombobox.InputGroup>
        <BaseCombobox.Portal>
          <BaseCombobox.Positioner sideOffset={6} className="z-50 outline-none">
            <Floating density={density}>
              <BaseCombobox.Popup
                className={cn(
                  POPUP,
                  "max-h-[min(24rem,var(--available-height))] w-[var(--anchor-width)] max-w-[calc(100vw-2rem)] overflow-y-auto",
                )}
              >
                <BaseCombobox.Empty className="text-pw-ink-2 px-3 py-3 text-[0.9375rem] empty:hidden empty:p-0 in-data-[density=desk]:text-sm">
                  {emptyText}
                </BaseCombobox.Empty>
                <BaseCombobox.List>
                  {(o: LookupOption) => (
                    <BaseCombobox.Item key={o.value} value={o} className={POPUP_ROW}>
                      <span className="flex min-w-0 flex-1 flex-col leading-tight">
                        <span>{o.label}</span>
                        {o.description ? (
                          <span className="text-pw-ink-2 text-[0.8125rem] in-data-[density=desk]:text-xs">
                            {o.description}
                          </span>
                        ) : null}
                      </span>
                      <BaseCombobox.ItemIndicator className="text-pw-accent-text">
                        <CheckIcon {...ICON} strokeWidth={2.2} className="size-4" />
                      </BaseCombobox.ItemIndicator>
                    </BaseCombobox.Item>
                  )}
                </BaseCombobox.List>
              </BaseCombobox.Popup>
            </Floating>
          </BaseCombobox.Positioner>
        </BaseCombobox.Portal>
      </BaseCombobox.Root>
    </div>
  );
}

// ─── Menu ───────────────────────────────────────────────────────────────────────────────────────────

export type MenuEntry =
  | {
      label: string;
      icon?: ReactNode;
      onSelect?: () => void;
      disabled?: boolean;
      /** A shortcut shown at the right, desk only: "⌘D". */
      keys?: string;
    }
  | "separator";

/**
 * A few actions on one thing, from a button (usually an IconButton named "More"). A step that cannot be undone
 * goes last, after a separator, and opens a DangerDialog: the menu itself never colours an item red.
 */
export function Menu({
  trigger,
  items,
  align = "end",
}: {
  trigger: ReactElement;
  items: readonly MenuEntry[];
  align?: "start" | "center" | "end";
}) {
  const density = useDensity();
  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger render={trigger} />
      <BaseMenu.Portal>
        <BaseMenu.Positioner
          sideOffset={6}
          align={align}
          className="z-50 outline-none"
          data-pw=""
          data-density={density}
        >
          <BaseMenu.Popup className={POPUP}>
            {items.map((it, i) =>
              it === "separator" ? (
                <BaseMenu.Separator key={`s${i}`} className="bg-pw-line mx-2 my-1 h-px" />
              ) : (
                <BaseMenu.Item
                  key={it.label}
                  disabled={it.disabled}
                  onClick={it.onSelect}
                  className={POPUP_ROW}
                >
                  {it.icon ? (
                    <span
                      aria-hidden
                      className="text-pw-ink-2 grid shrink-0 place-items-center [&_svg]:size-5 in-data-[density=desk]:[&_svg]:size-4"
                    >
                      {it.icon}
                    </span>
                  ) : null}
                  <span className="min-w-0 flex-1">{it.label}</span>
                  {it.keys ? (
                    <kbd className="text-pw-ink-3 hidden font-sans text-xs in-data-[density=desk]:inline">
                      {it.keys}
                    </kbd>
                  ) : null}
                </BaseMenu.Item>
              ),
            )}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}

// ─── Popover ────────────────────────────────────────────────────────────────────────────────────────

/**
 * A little more to read, next to the thing it explains: a word the person may not know, a short how-to. It may hold
 * a link or a button. Anything longer, or a task, is a Dialog.
 */
export function Popover({
  trigger,
  title,
  children,
  side = "bottom",
}: {
  trigger: ReactElement;
  title: string;
  children: ReactNode;
  side?: "top" | "bottom" | "left" | "right";
}) {
  const density = useDensity();
  return (
    <BasePopover.Root>
      <BasePopover.Trigger render={trigger} />
      <BasePopover.Portal>
        <BasePopover.Positioner
          side={side}
          sideOffset={10}
          collisionPadding={16}
          className="z-50 outline-none"
          data-pw=""
          data-density={density}
        >
          <BasePopover.Popup
            className={cn(
              POPUP,
              "flex w-[20rem] max-w-[calc(100vw-2rem)] flex-col gap-1.5 p-4 in-data-[density=desk]:w-[17rem] in-data-[density=desk]:p-3",
            )}
          >
            <BasePopover.Arrow className="data-[side=bottom]:-top-2 data-[side=left]:-right-3 data-[side=left]:rotate-90 data-[side=right]:-left-3 data-[side=right]:-rotate-90 data-[side=top]:-bottom-2 data-[side=top]:rotate-180">
              <svg width="20" height="10" viewBox="0 0 20 10" aria-hidden>
                <path d="M0 10 L10 0 L20 10 Z" className="fill-pw-raised" />
                <path d="M0 10 L10 0 L20 10" className="stroke-pw-line" fill="none" />
              </svg>
            </BasePopover.Arrow>
            <div className="flex items-start gap-3">
              <BasePopover.Title className="text-pw-ink m-0 min-w-0 flex-1 text-[1.0625rem] font-semibold in-data-[density=desk]:text-sm">
                {title}
              </BasePopover.Title>
              <BasePopover.Close
                aria-label="Close"
                className={cn(
                  "text-pw-ink-2 relative -mt-1 -mr-1 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full [&_svg]:size-4",
                  FOCUS,
                  STATE,
                )}
              >
                <XIcon {...ICON} />
              </BasePopover.Close>
            </div>
            <BasePopover.Description
              render={<div />}
              className="text-pw-ink-2 text-[0.9375rem] leading-snug in-data-[density=desk]:text-[0.8125rem]"
            >
              {children}
            </BasePopover.Description>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}

// ─── Tooltip ────────────────────────────────────────────────────────────────────────────────────────

/** Wrap a surface once: tooltips wait 400 ms, then a neighbour opens at once while one is showing. */
export function TooltipProvider({ children }: { children: ReactNode }) {
  return (
    <BaseTooltip.Provider delay={400} closeDelay={0}>
      {children}
    </BaseTooltip.Provider>
  );
}

/**
 * The name of an icon-only button, on hover and keyboard focus. It repeats what the button's label already says,
 * for sighted pointer users; touch shows nothing, so a tooltip never holds the only copy of a fact.
 */
export function Tooltip({
  label,
  children,
  side = "top",
}: {
  label: string;
  children: ReactElement;
  side?: "top" | "bottom" | "left" | "right";
}) {
  const density = useDensity();
  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger render={children} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner
          side={side}
          sideOffset={8}
          className="z-[70]"
          data-pw=""
          data-density={density}
        >
          <BaseTooltip.Popup
            className={cn(
              "bg-pw-band text-pw-on-band font-pw shadow-pw-float rounded-[8px] px-2.5 py-1.5 text-[0.8125rem] leading-tight font-semibold",
              "ease-expo-out origin-[var(--transform-origin)] transition-[opacity,scale] duration-150",
              "data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0",
              "data-[instant]:transition-none motion-reduce:transition-opacity motion-reduce:data-[starting-style]:scale-100",
            )}
          >
            {label}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}

// ─── CodeField ──────────────────────────────────────────────────────────────────────────────────────

/**
 * A code sent by SMS: one box per digit. Typing moves on, Backspace moves back, a pasted or autofilled code fills
 * every box, and `onComplete` runs once the last digit is in. Six digits show as two groups of three.
 */
export function CodeField({
  length = 6,
  value,
  defaultValue,
  onValueChange,
  onComplete,
  mask,
  disabled,
  name,
}: {
  length?: number;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Runs with the whole code once every box is filled. */
  onComplete?: (value: string) => void;
  /** Hides each digit as it is typed, for a PIN. */
  mask?: boolean;
  disabled?: boolean;
  name?: string;
}) {
  const frame = useFrameState(disabled);
  const half = length === 6 ? 3 : 0;
  return (
    <OTPField.Root
      length={length}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(v) => onValueChange?.(v)}
      onValueComplete={(v) => onComplete?.(v)}
      validationType="numeric"
      inputMode="numeric"
      autoComplete="one-time-code"
      mask={mask}
      disabled={disabled}
      name={name}
      className="flex items-center gap-2 in-data-[density=desk]:gap-1.5"
    >
      {Array.from({ length }, (_, i) => (
        <Fragment key={i}>
          {half && i === half ? (
            <span aria-hidden className="bg-pw-line-strong mx-0.5 h-0.5 w-3 rounded-full" />
          ) : null}
          <OTPField.Input
            aria-label={`Digit ${i + 1} of ${length}`}
            {...frame}
            className={cn(
              FIELD_FRAME,
              "caret-pw-focus h-14 w-12 rounded-[14px] p-0 text-center text-[1.5rem] font-semibold tabular-nums",
              "in-data-[density=desk]:h-11 in-data-[density=desk]:w-10 in-data-[density=desk]:rounded-[10px] in-data-[density=desk]:text-lg",
              "focus:border-pw-focus focus:outline-pw-focus focus:outline-2 focus:outline-offset-2",
            )}
          />
        </Fragment>
      ))}
    </OTPField.Root>
  );
}

// ─── PhoneField ─────────────────────────────────────────────────────────────────────────────────────

/** East African country codes. Each takes nine digits after its code, so one grouping (3 3 3) serves them all. */
export const COUNTRIES = [
  { id: "UG", name: "Uganda", code: "256" },
  { id: "KE", name: "Kenya", code: "254" },
  { id: "TZ", name: "Tanzania", code: "255" },
  { id: "RW", name: "Rwanda", code: "250" },
  { id: "SS", name: "South Sudan", code: "211" },
  { id: "CD", name: "DR Congo", code: "243" },
] as const;

export type CountryId = (typeof COUNTRIES)[number]["id"];

/** The national digits from whatever was typed or pasted: no spaces, no country code, no leading 0. */
export function phoneDigits(typed: string, code: string): string {
  let d = typed.replace(/\D/g, "");
  if (d.startsWith(code) && d.length > 9) d = d.slice(code.length);
  if (d.startsWith("0")) d = d.slice(1);
  return d.slice(0, 9);
}

/** "772123456" shown as "772 123 456". */
export function groupPhone(d: string): string {
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 9)].filter(Boolean).join(" ");
}

/**
 * A phone number: the country code sits in the field (Uganda first) and can be switched, digits group as they are
 * typed (772 123 456), and a leading 0 or a pasted +256 is taken off. `onValueChange` gives the full number
 * ("+256772123456") once all nine digits are in, and null until then. Say "The 9 digits after +256" in the hint.
 */
export function PhoneField({
  defaultCountry = "UG",
  defaultValue,
  onValueChange,
  disabled,
  name,
  width = "m",
}: {
  defaultCountry?: CountryId;
  /** National digits or a full number. */
  defaultValue?: string;
  onValueChange?: (value: string | null, country: CountryId) => void;
  disabled?: boolean;
  name?: string;
  width?: "full" | "m";
}) {
  const density = useDensity();
  const frame = useFrameState(disabled);
  const [country, setCountry] = useState<CountryId>(defaultCountry);
  const c = COUNTRIES.find((x) => x.id === country) ?? COUNTRIES[0];
  const [digits, setDigits] = useState(() => phoneDigits(defaultValue ?? "", c.code));
  const report = (d: string, cc: (typeof COUNTRIES)[number]) =>
    onValueChange?.(d.length === 9 ? `+${cc.code}${d}` : null, cc.id);
  return (
    <div {...frame} className={cn(FIELD_FRAME, FIELD_SIZE, width === "m" ? "max-w-[22rem]" : "")}>
      <BaseMenu.Root>
        <BaseMenu.Trigger
          disabled={disabled}
          aria-label={`Country code: ${c.name}, +${c.code}. Change the country`}
          className={cn(
            "text-pw-ink-2 bg-pw-surface-2 border-pw-line relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-r px-3 text-[0.9375rem] font-semibold tabular-nums",
            "in-data-[density=desk]:px-2.5 in-data-[density=desk]:text-[0.8125rem] [&_svg]:size-4 in-data-[density=desk]:[&_svg]:size-3.5",
            "focus-visible:outline-pw-focus outline-none focus-visible:outline-2 focus-visible:-outline-offset-4",
            STATE,
          )}
        >
          <Flag
            country={c.id}
            className="h-[0.9rem] w-[1.35rem] shrink-0 in-data-[density=desk]:h-3 in-data-[density=desk]:w-[1.125rem]"
          />
          +{c.code}
          <ChevronDownIcon {...ICON} />
        </BaseMenu.Trigger>
        <BaseMenu.Portal>
          <BaseMenu.Positioner
            sideOffset={6}
            align="start"
            className="z-50 outline-none"
            data-pw=""
            data-density={density}
          >
            <BaseMenu.Popup className={POPUP}>
              <BaseMenu.RadioGroup
                value={country}
                onValueChange={(v) => {
                  const next = COUNTRIES.find((x) => x.id === v) ?? COUNTRIES[0];
                  setCountry(next.id);
                  report(digits, next);
                }}
              >
                {COUNTRIES.map((x) => (
                  <BaseMenu.RadioItem key={x.id} value={x.id} closeOnClick className={POPUP_ROW}>
                    <Flag
                      country={x.id}
                      className="h-4 w-6 shrink-0 in-data-[density=desk]:h-3 in-data-[density=desk]:w-[1.125rem]"
                    />
                    <span className="min-w-0 flex-1">{x.name}</span>
                    <span className="text-pw-ink-2 tabular-nums">+{x.code}</span>
                    <BaseMenu.RadioItemIndicator className="text-pw-accent-text">
                      <CheckIcon {...ICON} strokeWidth={2.2} className="size-4" />
                    </BaseMenu.RadioItemIndicator>
                  </BaseMenu.RadioItem>
                ))}
              </BaseMenu.RadioGroup>
            </BaseMenu.Popup>
          </BaseMenu.Positioner>
        </BaseMenu.Portal>
      </BaseMenu.Root>
      <BaseInput
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        disabled={disabled}
        value={groupPhone(digits)}
        placeholder="772 123 456"
        onChange={(e) => {
          const d = phoneDigits(e.currentTarget.value, c.code);
          setDigits(d);
          report(d, c);
        }}
        className={cn(FIELD_CONTROL, "tabular-nums")}
      />
      {name ? (
        <input type="hidden" name={name} value={digits.length === 9 ? `+${c.code}${digits}` : ""} />
      ) : null}
    </div>
  );
}
