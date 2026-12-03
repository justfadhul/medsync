"use client";

import type { ReactNode } from "react";
import { useId, useState } from "react";
import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { CheckboxGroup as BaseCheckboxGroup } from "@base-ui/react/checkbox-group";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Select as BaseSelect } from "@base-ui/react/select";
import { Switch as BaseSwitch } from "@base-ui/react/switch";
import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { CheckIcon, ChevronsUpDownIcon, CircleAlertIcon, MinusIcon, PlusIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  BESIDE,
  BESIDE_LABEL,
  ERROR,
  FIELD_FRAME,
  FIELD_SIZE,
  FOCUS,
  FORCED_EDGE,
  HINT,
  ICON,
  LABEL,
  POPUP,
  POPUP_ROW,
  PRESS,
  STATE,
} from "./core";
import { useFrameState } from "./field";
import { useDensity } from "./root";

/**
 * Set 3 · Choosing (docs/tether-kit/gate-a-proposal.md). Behaviour from Base UI: Select, RadioGroup, Tabs,
 * Checkbox, CheckboxGroup, Switch and ToggleGroup, so every part has its keyboard and its roles. Which to use:
 *
 *   one of two to four, always visible ........ Segments (a view or a short answer) or RadioCards (a choice with words)
 *   one of five or more ....................... Select
 *   several of a few ........................... ChipGroup (filters) or a CheckboxGroup (a form answer)
 *   on or off, taking effect at once ........... Switch
 *   one of several views of the same thing ..... Tabs
 *
 * A chosen thing is never shown by colour alone: a check, a filled dot, a thumb or a heavier word goes with it.
 * Nothing that is chosen moves anything else: chips keep their width (a plus becomes a check), thumbs slide.
 */

// ─── Group words: a label, a hint and an error for a set of choices ─────────────────────────────────

export interface GroupWords {
  /** What is being chosen, as a short noun phrase or question. */
  label: ReactNode;
  hint?: ReactNode;
  /** What to fix, as a sentence. */
  error?: string;
  /** Adds "(optional)" to the label. */
  optional?: boolean;
  /** Keeps the label for screen readers only, for a view switcher whose place says what it is. */
  hideLabel?: boolean;
  /** The label in a left column once the nearest `@container` is 24rem wide (dense forms). */
  beside?: boolean;
  className?: string;
}

export function useGroupIds(words: GroupWords) {
  const id = useId();
  const labelId = `${id}-label`;
  const hintId = words.hint ? `${id}-hint` : undefined;
  const errorId = words.error ? `${id}-error` : undefined;
  return {
    labelId,
    hintId,
    errorId,
    aria: {
      "aria-labelledby": labelId,
      "aria-describedby": [errorId, hintId].filter(Boolean).join(" ") || undefined,
      "aria-invalid": words.error ? true : undefined,
    },
  };
}

export function GroupShell({
  words,
  ids,
  children,
}: {
  words: GroupWords;
  ids: ReturnType<typeof useGroupIds>;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", words.beside && BESIDE, words.className)}>
      <span
        id={ids.labelId}
        className={cn(LABEL, words.beside && BESIDE_LABEL, words.hideLabel && "sr-only")}
      >
        {words.label}
        {words.optional ? <span className="text-pw-ink-2 font-medium"> (optional)</span> : null}
      </span>
      {words.hint ? (
        <span id={ids.hintId} className={HINT}>
          {words.hint}
        </span>
      ) : null}
      {words.error ? (
        <span id={ids.errorId} className={ERROR}>
          <CircleAlertIcon {...ICON} strokeWidth={2.2} className="mt-px size-4 shrink-0" />
          <span>
            <span className="sr-only">Error: </span>
            {words.error}
          </span>
        </span>
      ) : null}
      {children}
    </div>
  );
}

export interface Option<T extends string = string> {
  value: T;
  label: string;
  /** A second line: what this choice means. */
  description?: ReactNode;
  disabled?: boolean;
}

/**
 * Widths as one grid track of `minmax(0, cap)`: the box fills its column up to the cap and never takes its width
 * from the chosen words, so choosing never makes it jump (as for RichTextarea).
 */
const TRACK = {
  full: "grid-cols-[minmax(0,40rem)]",
  m: "grid-cols-[minmax(0,22rem)]",
  s: "grid-cols-[minmax(0,12rem)]",
} as const;

// ─── Select: one of five or more ────────────────────────────────────────────────────────────────────

/**
 * One of five or more, in a list that opens from a field. Four or fewer belong on the screen as Segments or
 * RadioCards, where they can be compared at a glance. Put it in a `Field` for its label, hint and error.
 */
export function Select<T extends string>({
  options,
  placeholder = "Choose one",
  value,
  defaultValue,
  onValueChange,
  width = "full",
  disabled,
  readOnly,
  name,
  className,
}: {
  options: readonly Option<T>[];
  placeholder?: string;
  value?: T | null;
  defaultValue?: T | null;
  onValueChange?: (value: T | null) => void;
  /** Up to 40rem, 22rem or 12rem: hint at the answer's length. */
  width?: keyof typeof TRACK;
  disabled?: boolean;
  readOnly?: boolean;
  name?: string;
  className?: string;
}) {
  const density = useDensity();
  const frame = useFrameState(disabled, readOnly);
  return (
    <div className={cn("grid w-full min-w-0", TRACK[width])}>
      <BaseSelect.Root
        items={options.map((o) => ({ value: o.value, label: o.label }))}
        value={value}
        defaultValue={defaultValue}
        onValueChange={(v) => onValueChange?.((v as T | null) ?? null)}
        disabled={disabled}
        readOnly={readOnly}
        name={name}
      >
        <BaseSelect.Trigger
          {...frame}
          className={cn(
            FIELD_FRAME,
            FIELD_SIZE,
            "cursor-pointer items-center gap-2 px-4 text-left in-data-[density=desk]:px-3",
            "data-[popup-open]:border-pw-focus",
            className,
          )}
        >
          <BaseSelect.Value
            placeholder={placeholder}
            className="data-[placeholder]:text-pw-ink-4 min-w-0 flex-1 truncate"
          />
          <BaseSelect.Icon className="text-pw-ink-3 grid shrink-0 place-items-center">
            <ChevronsUpDownIcon {...ICON} className="size-4" />
          </BaseSelect.Icon>
        </BaseSelect.Trigger>
        <BaseSelect.Portal>
          <BaseSelect.Positioner
            sideOffset={6}
            alignItemWithTrigger={false}
            className="z-50 outline-none"
            data-pw=""
            data-density={density}
          >
            <BaseSelect.Popup
              className={cn(
                POPUP,
                "max-h-[min(24rem,var(--available-height))] min-w-[var(--anchor-width)] overflow-y-auto",
              )}
            >
              <BaseSelect.List>
                {options.map((o) => (
                  <BaseSelect.Item
                    key={o.value}
                    value={o.value}
                    disabled={o.disabled}
                    className={POPUP_ROW}
                  >
                    <span className="flex min-w-0 flex-1 flex-col leading-tight">
                      <BaseSelect.ItemText>{o.label}</BaseSelect.ItemText>
                      {o.description ? (
                        <span className="text-pw-ink-2 text-[0.8125rem] in-data-[density=desk]:text-xs">
                          {o.description}
                        </span>
                      ) : null}
                    </span>
                    <BaseSelect.ItemIndicator className="text-pw-accent-text">
                      <CheckIcon {...ICON} strokeWidth={2.2} className="size-4" />
                    </BaseSelect.ItemIndicator>
                  </BaseSelect.Item>
                ))}
              </BaseSelect.List>
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </BaseSelect.Portal>
      </BaseSelect.Root>
    </div>
  );
}

// ─── Segments: one of two to four, side by side ─────────────────────────────────────────────────────

/**
 * One of two to four, side by side: a view ("Today", "This week") or a short answer. The chosen one sits on a raised
 * thumb that slides to it (after BoardUI: the thumb is plain, so the accent stays for the main action). Equal widths,
 * so the thumb's place is computed, never measured. Radios underneath: arrow keys move the choice.
 */
export function Segments<T extends string>({
  options,
  value,
  defaultValue,
  onValueChange,
  wide,
  disabled,
  ...words
}: GroupWords & {
  options: readonly Option<T>[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  /** Fill the column; otherwise as wide as the words. */
  wide?: boolean;
  disabled?: boolean;
}) {
  const ids = useGroupIds(words);
  const [inner, setInner] = useState<T | undefined>(defaultValue ?? options[0]?.value);
  const current = value ?? inner;
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === current),
  );
  return (
    <GroupShell words={words} ids={ids}>
      <RadioGroup
        {...ids.aria}
        value={current}
        disabled={disabled}
        onValueChange={(v) => {
          setInner(v as T);
          onValueChange?.(v as T);
        }}
        className={cn(
          "bg-pw-surface-3 relative grid auto-cols-fr grid-flow-col rounded-full p-1",
          FORCED_EDGE,
          wide ? "w-full" : "w-fit max-w-full",
          "data-[disabled]:opacity-60",
        )}
      >
        <span
          aria-hidden
          className="bg-pw-raised shadow-pw-card ease-expo-out absolute inset-y-1 left-1 rounded-full transition-transform duration-250 motion-reduce:transition-none"
          style={{
            width: `calc((100% - 0.5rem) / ${options.length})`,
            transform: `translateX(${index * 100}%)`,
          }}
        />
        {options.map((o) => (
          <Radio.Root
            key={o.value}
            value={o.value}
            disabled={o.disabled}
            className={cn(
              "text-pw-ink-2 relative z-10 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full px-4 text-center text-[0.9375rem] leading-tight font-semibold",
              "in-data-[density=desk]:min-h-8 in-data-[density=desk]:px-3 in-data-[density=desk]:text-[0.8125rem]",
              "data-[checked]:text-pw-ink pointer-fine:hover:not-data-[checked]:text-pw-ink transition-colors duration-150",
              "data-[disabled]:cursor-not-allowed",
              FOCUS,
            )}
          >
            {o.label}
          </Radio.Root>
        ))}
      </RadioGroup>
    </GroupShell>
  );
}

// ─── RadioCards: one of a few, each with words ──────────────────────────────────────────────────────

/**
 * One of a few, where each needs a sentence: "Who is this visit for?". Each card is a radio; the chosen card takes a
 * heavier edge and a filled dot. `aside` sits at the right of a card (a price, a time).
 */
export function RadioCards<T extends string>({
  options,
  value,
  defaultValue,
  onValueChange,
  columns = 1,
  disabled,
  ...words
}: GroupWords & {
  options: readonly (Option<T> & { aside?: ReactNode; icon?: ReactNode })[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  /** Two columns from a wide screen up; one on a phone. */
  columns?: 1 | 2;
  disabled?: boolean;
}) {
  const ids = useGroupIds(words);
  const base = useId();
  return (
    <GroupShell words={words} ids={ids}>
      <RadioGroup
        {...ids.aria}
        value={value}
        defaultValue={defaultValue}
        disabled={disabled}
        onValueChange={(v) => onValueChange?.(v as T)}
        className={cn("grid gap-2.5", columns === 2 && "sm:grid-cols-2")}
      >
        {options.map((o, i) => (
          <Radio.Root
            key={o.value}
            value={o.value}
            disabled={o.disabled}
            aria-labelledby={`${base}-${i}-t`}
            aria-describedby={o.description ? `${base}-${i}-d` : undefined}
            className={cn(
              "group/card bg-pw-surface text-pw-ink rounded-pw-card relative flex w-full cursor-pointer items-start gap-3 border p-4 text-left",
              "border-pw-line-strong in-data-[density=desk]:gap-2.5 in-data-[density=desk]:rounded-[12px] in-data-[density=desk]:p-3",
              "data-[checked]:border-pw-act data-[checked]:shadow-[inset_0_0_0_1px_var(--pw-act)]",
              "ease-expo-out transition-[border-color,box-shadow] duration-150",
              "data-[disabled]:bg-pw-surface-2 data-[disabled]:text-pw-ink-3 data-[disabled]:cursor-not-allowed data-[disabled]:after:hidden",
              FOCUS,
              STATE,
            )}
          >
            <span
              aria-hidden
              className={cn(
                "border-pw-line-strong mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 in-data-[density=desk]:size-4",
                "group-data-[checked]/card:border-pw-act transition-colors duration-150",
              )}
            >
              <Radio.Indicator className="bg-pw-act size-2.5 rounded-full in-data-[density=desk]:size-2" />
            </span>
            {o.icon ? (
              <span
                aria-hidden
                className="text-pw-ink-2 grid shrink-0 place-items-center [&_svg]:size-5"
              >
                {o.icon}
              </span>
            ) : null}
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span
                id={`${base}-${i}-t`}
                className="text-[1.0625rem] leading-snug font-semibold in-data-[density=desk]:text-sm"
              >
                {o.label}
              </span>
              {o.description ? (
                <span
                  id={`${base}-${i}-d`}
                  className="text-pw-ink-2 text-[0.875rem] leading-snug in-data-[density=desk]:text-xs"
                >
                  {o.description}
                </span>
              ) : null}
            </span>
            {o.aside ? (
              <span className="text-pw-ink-2 shrink-0 text-[0.9375rem] font-semibold tabular-nums in-data-[density=desk]:text-[0.8125rem]">
                {o.aside}
              </span>
            ) : null}
          </Radio.Root>
        ))}
      </RadioGroup>
    </GroupShell>
  );
}

// ─── Checkbox and CheckboxGroup ─────────────────────────────────────────────────────────────────────

export const BOX = cn(
  "group/box border-pw-line-strong bg-pw-surface text-pw-on-act relative mt-0.5 grid size-[1.375rem] shrink-0 cursor-pointer place-items-center rounded-[6px] border-2",
  "in-data-[density=desk]:mt-px in-data-[density=desk]:size-[1.125rem] in-data-[density=desk]:rounded-[5px]",
  "data-[checked]:border-pw-act data-[checked]:bg-pw-act data-[indeterminate]:border-pw-act data-[indeterminate]:bg-pw-act",
  "group-hover/row:not-data-[checked]:not-data-[indeterminate]:border-pw-ink-3",
  "data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
  "transition-[background-color,border-color] duration-150 ease-expo-out motion-reduce:transition-none",
  FOCUS,
);

/**
 * A yes to one statement, or one of several in a CheckboxGroup. The whole row is the target (48 px for patients).
 * Checked fills the box and shows a tick; mixed shows a dash.
 */
export function Checkbox({
  label,
  description,
  checked,
  defaultChecked,
  onCheckedChange,
  indeterminate,
  disabled,
  value,
  parent,
  name,
  className,
}: {
  label: ReactNode;
  description?: ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** Some of a group are chosen. */
  indeterminate?: boolean;
  disabled?: boolean;
  /** Its value inside a CheckboxGroup. */
  value?: string;
  /** The "all" box of a CheckboxGroup. */
  parent?: boolean;
  name?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <label
      className={cn(
        "group/row flex min-h-12 cursor-pointer items-start gap-3 py-2.5",
        "in-data-[density=desk]:min-h-8 in-data-[density=desk]:gap-2.5 in-data-[density=desk]:py-1.5",
        disabled && "cursor-not-allowed",
        className,
      )}
    >
      <BaseCheckbox.Root
        checked={checked}
        defaultChecked={defaultChecked}
        onCheckedChange={(c) => onCheckedChange?.(c)}
        indeterminate={indeterminate}
        disabled={disabled}
        value={value}
        parent={parent}
        name={name}
        aria-describedby={description ? `${id}-d` : undefined}
        className={BOX}
      >
        <BaseCheckbox.Indicator className="grid place-items-center [&_svg]:size-4 in-data-[density=desk]:[&_svg]:size-3.5">
          <CheckIcon {...ICON} strokeWidth={3} className="group-data-[indeterminate]/box:hidden" />
          <MinusIcon
            {...ICON}
            strokeWidth={3}
            className="hidden group-data-[indeterminate]/box:block"
          />
        </BaseCheckbox.Indicator>
      </BaseCheckbox.Root>
      <span className={cn("flex min-w-0 flex-col gap-0.5", disabled && "text-pw-ink-3")}>
        <span className="text-[1.0625rem] leading-snug in-data-[density=desk]:text-sm">
          {label}
        </span>
        {description ? (
          <span
            id={`${id}-d`}
            className="text-pw-ink-2 text-[0.875rem] leading-snug in-data-[density=desk]:text-xs"
          >
            {description}
          </span>
        ) : null}
      </span>
    </label>
  );
}

/** Several of a few, as an answer in a form. With `allLabel`, an "all" box on top that shows mixed when some are. */
export function CheckboxGroup<T extends string>({
  options,
  value,
  defaultValue,
  onValueChange,
  allLabel,
  disabled,
  ...words
}: GroupWords & {
  options: readonly Option<T>[];
  value?: T[];
  defaultValue?: T[];
  onValueChange?: (value: T[]) => void;
  /** Adds a box that chooses all or none: "All days". */
  allLabel?: string;
  disabled?: boolean;
}) {
  const ids = useGroupIds(words);
  const [inner, setInner] = useState<T[]>(defaultValue ?? []);
  const current = value ?? inner;
  return (
    <GroupShell words={words} ids={ids}>
      <BaseCheckboxGroup
        {...ids.aria}
        value={current}
        allValues={allLabel ? options.map((o) => o.value) : undefined}
        disabled={disabled}
        onValueChange={(v) => {
          setInner(v as T[]);
          onValueChange?.(v as T[]);
        }}
        className="flex flex-col"
      >
        {allLabel ? (
          <Checkbox
            label={<span className="font-semibold">{allLabel}</span>}
            parent
            className="border-pw-line border-b"
          />
        ) : null}
        {options.map((o) => (
          <Checkbox
            key={o.value}
            value={o.value}
            label={o.label}
            description={o.description}
            disabled={o.disabled}
            className={allLabel ? "pl-8 in-data-[density=desk]:pl-6" : undefined}
          />
        ))}
      </BaseCheckboxGroup>
    </GroupShell>
  );
}

// ─── Switch ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * On or off, taking effect at once: a setting, never an answer to submit (that is a Checkbox). The label sits left,
 * the switch right; on shows a tick in the thumb, so on is never colour alone.
 */
export function Switch({
  label,
  description,
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
  name,
  className,
}: {
  label: ReactNode;
  description?: ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  name?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <label
      className={cn(
        "group/row flex min-h-12 cursor-pointer items-center justify-between gap-4 py-2",
        "in-data-[density=desk]:min-h-8 in-data-[density=desk]:gap-3 in-data-[density=desk]:py-1",
        disabled && "cursor-not-allowed",
        className,
      )}
    >
      <span className={cn("flex min-w-0 flex-col gap-0.5", disabled && "text-pw-ink-3")}>
        <span className="text-[1.0625rem] leading-snug in-data-[density=desk]:text-sm">
          {label}
        </span>
        {description ? (
          <span
            id={`${id}-d`}
            className="text-pw-ink-2 text-[0.875rem] leading-snug in-data-[density=desk]:text-xs"
          >
            {description}
          </span>
        ) : null}
      </span>
      <BaseSwitch.Root
        checked={checked}
        defaultChecked={defaultChecked}
        onCheckedChange={(c) => onCheckedChange?.(c)}
        disabled={disabled}
        name={name}
        aria-describedby={description ? `${id}-d` : undefined}
        className={cn(
          "group/sw bg-pw-line-strong relative inline-flex h-8 w-[3.25rem] shrink-0 cursor-pointer items-center rounded-full p-0.5",
          "in-data-[density=desk]:h-5 in-data-[density=desk]:w-9",
          "data-[checked]:bg-pw-act ease-expo-out transition-colors duration-250 motion-reduce:transition-none",
          "data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
          FORCED_EDGE,
          FOCUS,
        )}
      >
        <BaseSwitch.Thumb
          className={cn(
            "bg-pw-surface text-pw-act shadow-pw-card grid size-7 place-items-center rounded-full",
            "in-data-[density=desk]:size-4",
            "ease-expo-out transition-transform duration-250 data-[checked]:translate-x-5 motion-reduce:transition-none",
            "in-data-[density=desk]:data-[checked]:translate-x-4",
          )}
        >
          <CheckIcon
            {...ICON}
            strokeWidth={3}
            className="size-4 opacity-0 transition-opacity duration-150 group-data-[checked]/sw:opacity-100 in-data-[density=desk]:size-2.5"
          />
        </BaseSwitch.Thumb>
      </BaseSwitch.Root>
    </label>
  );
}

// ─── ChipGroup ──────────────────────────────────────────────────────────────────────────────────────

/**
 * Several of a few, as quick filters ("Morning", "Afternoon"), or one of a few with `single`. A chip shows a plus
 * when off and a tick when on, so it keeps its width and nothing beside it moves; `compact` drops both marks.
 */
export function ChipGroup<T extends string>({
  options,
  value,
  defaultValue,
  onValueChange,
  single,
  disabled,
  compact,
  ...words
}: GroupWords & {
  options: readonly Option<T>[];
  value?: T[];
  defaultValue?: T[];
  onValueChange?: (value: T[]) => void;
  /** At most one chip on. */
  single?: boolean;
  disabled?: boolean;
  /**
   * Smaller chips with no marks, for dense forms: a chosen chip is filled solid and an unchosen one is outlined,
   * so the fill, not the colour alone, says which; widths never change.
   */
  compact?: boolean;
}) {
  const ids = useGroupIds(words);
  return (
    <GroupShell words={words} ids={ids}>
      <ToggleGroup
        {...ids.aria}
        value={value}
        defaultValue={defaultValue}
        onValueChange={(v) => onValueChange?.(v as T[])}
        multiple={!single}
        disabled={disabled}
        className="flex flex-wrap gap-2 in-data-[density=desk]:gap-1.5"
      >
        {options.map((o) => (
          <Toggle
            key={o.value}
            value={o.value}
            disabled={o.disabled}
            className={cn(
              "group/chip text-pw-ink border-pw-line-strong bg-pw-surface relative inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border pr-4 pl-3 text-[0.9375rem] font-semibold",
              "in-data-[density=desk]:min-h-8 in-data-[density=desk]:pr-3 in-data-[density=desk]:pl-2.5 in-data-[density=desk]:text-[0.8125rem]",
              compact &&
                "min-h-9 px-3.5 text-[0.875rem] in-data-[density=desk]:min-h-7 in-data-[density=desk]:px-2.5 in-data-[density=desk]:text-[0.75rem]",
              "data-[pressed]:border-pw-act data-[pressed]:bg-pw-act data-[pressed]:text-pw-on-act",
              "data-[disabled]:text-pw-ink-4 data-[disabled]:cursor-not-allowed data-[disabled]:after:hidden",
              FOCUS,
              PRESS,
              STATE,
            )}
          >
            <span
              aria-hidden
              className={cn("grid size-4 place-items-center [&_svg]:size-4", compact && "hidden")}
            >
              <PlusIcon {...ICON} className="group-data-[pressed]/chip:hidden" />
              <CheckIcon
                {...ICON}
                strokeWidth={2.6}
                className="hidden group-data-[pressed]/chip:block"
              />
            </span>
            {o.label}
          </Toggle>
        ))}
      </ToggleGroup>
    </GroupShell>
  );
}

// ─── Tabs ───────────────────────────────────────────────────────────────────────────────────────────

/**
 * Several views of the same thing ("Upcoming", "Past"). The line under the chosen tab slides to it; arrow keys move
 * along the tabs. A `count` is a plain number in a quiet pill, never a colour.
 */
export function Tabs<T extends string>({
  label,
  tabs,
  value,
  defaultValue,
  onValueChange,
  className,
}: {
  /** What the tabs switch, for screen readers: "Your visits". */
  label: string;
  tabs: readonly {
    value: T;
    label: string;
    count?: number;
    panel: ReactNode;
    disabled?: boolean;
  }[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  className?: string;
}) {
  return (
    <BaseTabs.Root
      value={value}
      defaultValue={defaultValue ?? tabs[0]?.value}
      onValueChange={(v) => onValueChange?.(v as T)}
      className={cn("flex min-w-0 flex-col", className)}
    >
      <BaseTabs.List
        aria-label={label}
        className="border-pw-line relative flex [scrollbar-width:none] gap-1 overflow-x-auto border-b"
      >
        {tabs.map((t) => (
          <BaseTabs.Tab
            key={t.value}
            value={t.value}
            disabled={t.disabled}
            className={cn(
              "text-pw-ink-2 relative inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-t-[10px] px-3 text-[0.9375rem] font-semibold",
              "in-data-[density=desk]:min-h-9 in-data-[density=desk]:px-2.5 in-data-[density=desk]:text-[0.8125rem]",
              "data-[active]:text-pw-ink pointer-fine:hover:text-pw-ink transition-colors duration-150",
              "data-[disabled]:text-pw-ink-4 data-[disabled]:cursor-not-allowed",
              "focus-visible:outline-pw-focus outline-none focus-visible:outline-2 focus-visible:-outline-offset-2",
            )}
          >
            {t.label}
            {t.count != null ? (
              <span className="bg-pw-surface-3 text-pw-ink-2 min-w-6 rounded-full px-1.5 text-center text-[0.75rem] leading-5 font-semibold tabular-nums in-data-[density=desk]:text-[0.6875rem] in-data-[density=desk]:leading-4">
                {t.count}
              </span>
            ) : null}
          </BaseTabs.Tab>
        ))}
        <BaseTabs.Indicator className="bg-pw-act ease-expo-out absolute bottom-0 left-0 h-[3px] w-[var(--active-tab-width)] translate-x-[var(--active-tab-left)] rounded-t-full transition-[translate,width] duration-250 in-data-[density=desk]:h-0.5 motion-reduce:transition-none" />
      </BaseTabs.List>
      {tabs.map((t) => (
        <BaseTabs.Panel
          key={t.value}
          value={t.value}
          className="focus-visible:outline-pw-focus rounded-[10px] pt-4 outline-none focus-visible:outline-2 in-data-[density=desk]:pt-3"
        >
          {t.panel}
        </BaseTabs.Panel>
      ))}
    </BaseTabs.Root>
  );
}
