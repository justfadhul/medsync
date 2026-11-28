"use client";

import type { Editor } from "@tiptap/react";
import type { KeyboardEvent, PointerEvent, ReactNode, RefObject } from "react";
import {
  Fragment,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Menu } from "@base-ui/react/menu";
import { Popover } from "@base-ui/react/popover";
import { Toolbar } from "@base-ui/react/toolbar";
import { BackgroundColor, Color, TextStyle } from "@tiptap/extension-text-style";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  BoldIcon,
  CheckIcon,
  ChevronDownIcon,
  ItalicIcon,
  ListIcon,
  ListOrderedIcon,
  QuoteIcon,
  Redo2Icon,
  RemoveFormattingIcon,
  StrikethroughIcon,
  UnderlineIcon,
  Undo2Icon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { FIELD_FRAME, ICON, POPUP, POPUP_ROW, STATE } from "./core";
import { FieldState, useFrameState } from "./field";
import { useDensity } from "./root";

/**
 * Set 2 · Typing, owner comments 28 Nov 2026: a text area with formatting. Behaviour from Tiptap (ProseMirror) for
 * the text and Base UI Toolbar and Menu for the controls, so the toolbar is one tab stop with arrow keys along it.
 *
 * It never changes size under the person's hand. Like a native text area, its width comes from its column (up to
 * 40rem, a comfortable line), never from what is typed: one grid track of `minmax(0, 40rem)`; every block shares one line height and one gap, so making a line a heading, a list or a
 * quote does not move the text below; the chips' badges have a fixed width. The toolbar is one line that scrolls
 * sideways (owner ruling, after a reference image): chips that name the current text style and colour, hairlines
 * between groups, and a colour panel with a preview and two named swatch grids.
 *
 * The formats are a fixed list, so what is saved is plain, predictable HTML. Colours are the kit's own tokens,
 * saved as `var(--pw-…)`, so a coloured word follows light and dark mode and stays readable in both. Red, amber and
 * green are not offered: they mean health in Tether. Markdown shortcuts work as you type ("## ", "- ", **bold**).
 */

export type RichTool =
  | "textStyle"
  | "bold"
  | "italic"
  | "underline"
  | "strike"
  | "colour"
  | "bulletList"
  | "orderedList"
  | "quote"
  | "clear"
  | "history";

const ALL: readonly RichTool[] = [
  "textStyle",
  "bold",
  "italic",
  "underline",
  "strike",
  "colour",
  "bulletList",
  "orderedList",
  "quote",
  "clear",
  "history",
];

/**
 * Text colours and highlights: kit tokens, named in words, saved as CSS variables so they follow the theme. Every
 * text colour reads at 4.5:1 or more on the field in light and dark, read-only box included (the light "readings"
 * blue and slate do not, so they are left out); new hues are half-and-half blends of two kit hues. Highlights are
 * the kit's tints, or a hue mixed thin. Red, amber and green are not offered.
 */
const v = (token: string) => `var(--pw-${token})`;
/** Half and half of two kit hues: new colours that still follow the theme. */
const blend = (a: string, b: string) => `color-mix(in srgb, ${v(a)}, ${v(b)})`;
/** A colour mixed thin over the field, for a highlight. */
const tint = (c: string) => `color-mix(in srgb, ${c} 16%, transparent)`;
const HUES = [
  { id: "grey", label: "Grey", text: v("ink-2"), mark: v("surface-3") },
  { id: "lightgrey", label: "Light grey", text: v("ink-3"), mark: tint(v("ink-3")) },
  {
    id: "navy",
    label: "Navy",
    text: blend("ink", "accent-text"),
    mark: tint(blend("ink", "accent-text")),
  },
  {
    id: "indigo",
    label: "Indigo",
    text: blend("accent-text", "area-medicines"),
    mark: tint(blend("accent-text", "area-medicines")),
  },
  { id: "accent", label: "Accent", text: v("accent-text"), mark: v("accent-tint") },
  { id: "violet", label: "Violet", text: v("area-medicines"), mark: tint(v("area-medicines")) },
  {
    id: "purple",
    label: "Purple",
    text: blend("area-medicines", "area-visits"),
    mark: tint(blend("area-medicines", "area-visits")),
  },
  {
    id: "ocean",
    label: "Ocean",
    text: blend("info-text", "accent-text"),
    mark: tint(blend("info-text", "accent-text")),
  },
  { id: "blue", label: "Blue", text: v("info-text"), mark: v("info-tint") },
  {
    id: "cyan",
    label: "Cyan",
    text: blend("info-text", "area-team"),
    mark: tint(blend("info-text", "area-team")),
  },
  { id: "teal", label: "Teal", text: v("area-team"), mark: tint(v("area-team")) },
  {
    id: "pine",
    label: "Pine",
    text: blend("area-team", "ink"),
    mark: tint(blend("area-team", "ink")),
  },
  { id: "magenta", label: "Magenta", text: v("area-visits"), mark: tint(v("area-visits")) },
  {
    id: "rose",
    label: "Rose",
    text: blend("area-visits", "place-text"),
    mark: tint(blend("area-visits", "place-text")),
  },
  { id: "plum", label: "Plum", text: v("place-text"), mark: v("place-tint") },
] as const;
export const RICH_COLOURS = {
  text: [
    { id: "default", label: "Default", value: null },
    ...HUES.map((h) => ({ id: h.id, label: h.label, value: h.text })),
  ],
  highlight: [
    { id: "none", label: "None", value: null },
    ...HUES.map((h) => ({ id: h.id, label: h.label, value: h.mark })),
  ],
} as const;

/** Text styles. The badge on the toolbar chip is a fixed width, so changing style never shifts the toolbar. */
const STYLES = [
  { id: "p", label: "Normal text", badge: "Aa" },
  { id: "h2", label: "Heading", badge: "H1" },
  { id: "h3", label: "Subheading", badge: "H2" },
] as const;

interface ToolSpec {
  label: string;
  /** The shortcut after Ctrl or ⌘; empty for none. */
  keys: string;
  icon: ReactNode;
  run: (e: Editor) => boolean;
  active?: (e: Editor) => boolean;
}

const TOGGLES = {
  bold: {
    label: "Bold",
    keys: "B",
    icon: <BoldIcon {...ICON} />,
    run: (e) => e.chain().focus().toggleBold().run(),
    active: (e) => e.isActive("bold"),
  },
  italic: {
    label: "Italic",
    keys: "I",
    icon: <ItalicIcon {...ICON} />,
    run: (e) => e.chain().focus().toggleItalic().run(),
    active: (e) => e.isActive("italic"),
  },
  underline: {
    label: "Underline",
    keys: "U",
    icon: <UnderlineIcon {...ICON} />,
    run: (e) => e.chain().focus().toggleUnderline().run(),
    active: (e) => e.isActive("underline"),
  },
  strike: {
    label: "Strikethrough",
    keys: "Shift+S",
    icon: <StrikethroughIcon {...ICON} />,
    run: (e) => e.chain().focus().toggleStrike().run(),
    active: (e) => e.isActive("strike"),
  },
  bulletList: {
    label: "Bulleted list",
    keys: "Shift+8",
    icon: <ListIcon {...ICON} />,
    run: (e) => e.chain().focus().toggleBulletList().run(),
    active: (e) => e.isActive("bulletList"),
  },
  orderedList: {
    label: "Numbered list",
    keys: "Shift+7",
    icon: <ListOrderedIcon {...ICON} />,
    run: (e) => e.chain().focus().toggleOrderedList().run(),
    active: (e) => e.isActive("orderedList"),
  },
  quote: {
    label: "Quote",
    keys: "Shift+B",
    icon: <QuoteIcon {...ICON} />,
    run: (e) => e.chain().focus().toggleBlockquote().run(),
    active: (e) => e.isActive("blockquote"),
  },
  clear: {
    label: "Clear formatting",
    keys: "",
    icon: <RemoveFormattingIcon {...ICON} />,
    run: (e) => e.chain().focus().unsetAllMarks().clearNodes().run(),
  },
} satisfies Record<string, ToolSpec>;

type Toggle = keyof typeof TOGGLES;

/** Toolbar groups, in order: block style, text, colour, blocks, clear, history. */
const GROUPS: readonly (readonly RichTool[])[] = [
  ["textStyle"],
  ["bold", "italic", "underline", "strike"],
  ["colour"],
  ["bulletList", "orderedList", "quote"],
  ["clear"],
  ["history"],
];

const TOOL_BUTTON = cn(
  "text-pw-ink-2 relative grid h-11 min-w-11 shrink-0 cursor-pointer place-items-center rounded-[10px] outline-none",
  "in-data-[density=desk]:h-8 in-data-[density=desk]:min-w-8 in-data-[density=desk]:rounded-[8px]",
  "[&_svg]:size-5 in-data-[density=desk]:[&_svg]:size-4",
  "focus-visible:outline-pw-focus focus-visible:outline-2 focus-visible:outline-offset-0",
  "aria-pressed:bg-pw-accent-tint aria-pressed:text-pw-accent-text data-[popup-open]:bg-pw-surface-3",
  "data-[disabled]:text-pw-ink-4 data-[disabled]:cursor-not-allowed data-[disabled]:after:hidden",
  STATE,
);

/**
 * The written content. One line height for every block (26 px for patients, 22 px at the desk: headings are
 * sized to land on it) and one gap between blocks and list items, so a format never moves the text below.
 */
const PROSE = cn(
  "text-pw-ink min-h-[8.5rem] max-h-[60vh] group-data-[sized]/size:h-full group-data-[sized]/size:max-h-none overflow-y-auto px-4 py-3 text-[1.0625rem] leading-[1.55] outline-none [overflow-wrap:anywhere]",
  "in-data-[density=desk]:min-h-[6.5rem] in-data-[density=desk]:px-3 in-data-[density=desk]:py-2 in-data-[density=desk]:text-sm",
  "[&>*+*]:mt-2 [&_li+li]:mt-2 [&_li>*+*]:mt-2",
  "[&_h2]:text-[1.3125rem] [&_h2]:leading-[1.25] [&_h2]:font-semibold",
  "in-data-[density=desk]:[&_h2]:text-lg in-data-[density=desk]:[&_h2]:leading-[1.2]",
  "[&_h3]:text-[1.125rem] [&_h3]:leading-[1.45] [&_h3]:font-semibold",
  "in-data-[density=desk]:[&_h3]:text-base in-data-[density=desk]:[&_h3]:leading-[1.35]",
  "[&_strong]:font-semibold [&_em]:italic [&_u]:underline [&_u]:underline-offset-2 [&_s]:line-through",
  "[&_span[style*=background]]:rounded-[3px] [&_span[style*=background]]:[box-decoration-break:clone]",
  "[&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:marker:text-pw-ink-3",
  "[&_blockquote]:text-pw-ink-2 [&_blockquote]:pl-4 [&_blockquote]:italic",
  "[&_p.is-editor-empty:first-child]:before:text-pw-ink-4 [&_p.is-editor-empty:first-child]:before:pointer-events-none",
  "[&_p.is-editor-empty:first-child]:before:float-left [&_p.is-editor-empty:first-child]:before:h-0",
  "[&_p.is-editor-empty:first-child]:before:content-[attr(data-placeholder)]",
);

const noSubscribe = () => () => {};
/** The shortcut key's name on this device: ⌘ on Apple, Ctrl elsewhere. */
const modKey = () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl+");

/** A toolbar chip: a word, a fixed-width badge that shows the current choice, and a chevron (after the image). */
const CHIP = cn(
  TOOL_BUTTON,
  "[grid-auto-flow:column] gap-1.5 px-2.5 in-data-[density=desk]:gap-1 in-data-[density=desk]:px-2",
);
const CHIP_WORD =
  "text-pw-ink-2 text-[0.9375rem] font-semibold in-data-[density=desk]:text-[0.8125rem]";
const BADGE =
  "border-pw-line bg-pw-surface-2 text-pw-ink grid h-7 w-8 place-items-center rounded-[7px] border text-[0.8125rem] font-semibold in-data-[density=desk]:h-5 in-data-[density=desk]:w-7 in-data-[density=desk]:rounded-[5px] in-data-[density=desk]:text-[0.6875rem]";
const CHEVRON = (
  <ChevronDownIcon
    {...ICON}
    className="ease-expo-out size-3.5! opacity-70 transition-transform duration-150 group-data-[popup-open]:rotate-180 motion-reduce:transition-none"
  />
);

/** A floating list from a toolbar chip, dressed like the kit's other popups and at the field's density. */
function ToolMenu({
  label,
  trigger,
  disabled,
  children,
}: {
  label: string;
  trigger: ReactNode;
  disabled?: boolean;
  children: ReactNode;
}) {
  const density = useDensity();
  return (
    <Menu.Root modal={false}>
      <Toolbar.Button
        render={<Menu.Trigger />}
        aria-label={label}
        title={label}
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        className={cn(CHIP, "group")}
      >
        {trigger}
        {CHEVRON}
      </Toolbar.Button>
      <Menu.Portal>
        <Menu.Positioner
          sideOffset={6}
          align="start"
          className="z-50 outline-none"
          data-pw=""
          data-density={density}
        >
          <Menu.Popup className={POPUP}>{children}</Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

const SWATCH = cn(
  "relative grid size-6 cursor-pointer place-items-center outline-none in-data-[density=desk]:size-5",
  "focus-visible:outline-pw-focus focus-visible:outline-2 focus-visible:outline-offset-2",
  "aria-pressed:outline-pw-ink aria-pressed:outline-2 aria-pressed:outline-offset-2",
  "transition-[scale] duration-150 ease-expo-out pointer-fine:active:scale-[0.92] motion-reduce:transition-none",
  "[&_svg]:size-3.5 in-data-[density=desk]:[&_svg]:size-3",
);

/**
 * The colour panel (after the image, made compact on the owner's word): text colours as dots and highlights as tiles,
 * sixteen of each; the chip's badge is the preview.
 * Each swatch is a named toggle ("Text colour: Teal") and the chosen names are written under each grid, so colour
 * is never alone. It stays open while choosing; Escape or a click outside closes it.
 */
function ColourPanel({
  color,
  highlight,
  onColor,
  onHighlight,
  disabled,
}: {
  color: string;
  highlight: string;
  onColor: (id: string) => void;
  onHighlight: (id: string) => void;
  disabled?: boolean;
}) {
  const density = useDensity();
  const c = RICH_COLOURS.text.find((x) => x.id === color) ?? RICH_COLOURS.text[0];
  const hl = RICH_COLOURS.highlight.find((x) => x.id === highlight) ?? RICH_COLOURS.highlight[0];
  const sample = () => (
    <span
      aria-hidden
      className="font-semibold"
      style={{
        ...(c.value ? { color: c.value } : {}),
        ...(hl.value ? { background: hl.value } : {}),
      }}
    >
      A
    </span>
  );
  const label = `Colour: ${c.label}${hl.value ? ` on ${hl.label}` : ""}`;
  return (
    <Popover.Root>
      <Toolbar.Button
        render={<Popover.Trigger />}
        aria-label={label}
        title={label}
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        className={cn(CHIP, "group")}
      >
        <span className={CHIP_WORD}>Colour</span>
        <span className={cn(BADGE, "overflow-hidden")}>{sample()}</span>
        {CHEVRON}
      </Toolbar.Button>
      <Popover.Portal>
        <Popover.Positioner
          sideOffset={6}
          align="start"
          collisionPadding={16}
          className="z-50 outline-none"
          data-pw=""
          data-density={density}
        >
          <Popover.Popup
            aria-label="Text colour and highlight"
            className={cn(
              POPUP,
              "flex max-w-[calc(100vw-2rem)] min-w-0 flex-col gap-3 p-3 in-data-[density=desk]:gap-2.5 in-data-[density=desk]:p-2.5",
            )}
          >
            <SwatchGrid title="Text colour" chosen={c.label}>
              {RICH_COLOURS.text.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={o.id === c.id}
                  aria-label={`Text colour: ${o.label}`}
                  title={o.label}
                  onClick={() => onColor(o.id)}
                  className={cn(SWATCH, "rounded-full")}
                  style={{ background: o.value ?? "var(--pw-ink)" }}
                >
                  {o.id === c.id ? (
                    <CheckIcon {...ICON} strokeWidth={3} className="text-pw-surface" />
                  ) : null}
                </button>
              ))}
            </SwatchGrid>
            <SwatchGrid title="Highlight" chosen={hl.label}>
              {RICH_COLOURS.highlight.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={o.id === hl.id}
                  aria-label={`Highlight: ${o.label}`}
                  title={o.label}
                  onClick={() => onHighlight(o.id)}
                  className={cn(
                    SWATCH,
                    "border-pw-line overflow-hidden rounded-[8px] border in-data-[density=desk]:rounded-[6px]",
                  )}
                  style={o.value ? { background: o.value } : undefined}
                >
                  {o.value || o.id === hl.id ? null : (
                    <span aria-hidden className="bg-pw-ink-3 absolute h-px w-[140%] -rotate-45" />
                  )}
                  {o.id === hl.id ? (
                    <CheckIcon {...ICON} strokeWidth={3} className="text-pw-ink relative" />
                  ) : null}
                </button>
              ))}
            </SwatchGrid>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function SwatchGrid({
  title,
  chosen,
  children,
}: {
  title: string;
  chosen: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <span className="flex items-baseline justify-between gap-3 text-[0.8125rem] in-data-[density=desk]:text-xs">
        <span id={id} className="text-pw-ink-2 font-semibold">
          {title}
        </span>
        <span className="text-pw-ink-3">{chosen}</span>
      </span>
      <div
        role="group"
        aria-labelledby={id}
        className="grid grid-cols-8 gap-1.5 in-data-[density=desk]:gap-1"
      >
        {children}
      </div>
    </div>
  );
}

function Choice({ value, children }: { value: string; children: ReactNode }) {
  return (
    <Menu.RadioItem value={value} closeOnClick className={POPUP_ROW}>
      <span className="flex min-w-0 flex-1 items-center gap-3">{children}</span>
      <Menu.RadioItemIndicator className="text-pw-accent-text">
        <CheckIcon {...ICON} strokeWidth={2.2} className="size-4" />
      </Menu.RadioItemIndicator>
    </Menu.RadioItem>
  );
}

/**
 * The box's height, set by the grip: null grows with the text (up to 60% of the screen); a number is the person's
 * own height, from the box's smallest up to 80% of the screen. Arrow keys move it by 24 px, Shift by 96; Home and End
 * go to the ends; Enter or a double click fits the text again.
 */
function useResize(box: RefObject<HTMLDivElement | null>) {
  const start = useRef<{ y: number; h: number } | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  const [range, setRange] = useState({ min: 0, max: 0, now: 0 });
  const limits = () => {
    const pm = box.current?.querySelector<HTMLElement>(".ProseMirror");
    const min = pm ? parseFloat(getComputedStyle(pm).minHeight) || 96 : 96;
    return { min: Math.round(min), max: Math.round(window.innerHeight * 0.8) };
  };
  const set = (h: number) => {
    const { min, max } = limits();
    const next = Math.round(Math.min(max, Math.max(min, h)));
    setHeight(next);
    setRange({ min, max, now: next });
  };
  const current = () => box.current?.getBoundingClientRect().height ?? 0;
  return {
    height,
    ...range,
    down(e: PointerEvent<HTMLDivElement>) {
      e.currentTarget.setPointerCapture(e.pointerId);
      start.current = { y: e.clientY, h: current() };
    },
    move(e: PointerEvent<HTMLDivElement>) {
      if (start.current) set(start.current.h + e.clientY - start.current.y);
    },
    up() {
      start.current = null;
    },
    reset() {
      setHeight(null);
    },
    key(e: KeyboardEvent<HTMLDivElement>) {
      const step = e.shiftKey ? 96 : 24;
      const { min, max } = limits();
      const by: Record<string, () => void> = {
        ArrowDown: () => set(current() + step),
        ArrowUp: () => set(current() - step),
        Home: () => set(min),
        End: () => set(max),
        Enter: () => setHeight(null),
      };
      const go = by[e.key];
      if (go) {
        e.preventDefault();
        go();
      }
    },
  };
}

export function RichTextarea({
  defaultValue,
  onChange,
  placeholder,
  maxLength,
  tools = ALL,
  name,
  disabled,
  readOnly,
  resizable = true,
  className,
  "aria-label": ariaLabel,
}: {
  /** Starting content, as HTML from an earlier save. */
  defaultValue?: string;
  /** After each change: the HTML to save and the plain text (for a preview or a search index). */
  onChange?: (html: string, text: string) => void;
  /** An example, never the label. */
  placeholder?: string;
  /** Counts "24 of 500 characters" and stops at the limit, like Textarea. */
  maxLength?: number;
  /** Which controls to show, in the toolbar's fixed order. */
  tools?: readonly RichTool[];
  /** Sends the HTML with a form, in a hidden input of this name. */
  name?: string;
  disabled?: boolean;
  readOnly?: boolean;
  /** A grip along the bottom edge to make the box taller or shorter: drag it, or focus it and use the arrow keys. */
  resizable?: boolean;
  className?: string;
  /** Only when there is no Field around it. */
  "aria-label"?: string;
}) {
  const field = useContext(FieldState);
  const off = disabled || field.disabled;
  const editable = !off && !readOnly;
  const [html, setHtml] = useState(defaultValue ?? "");
  const [used, setUsed] = useState(0);
  const mod = useSyncExternalStore(noSubscribe, modKey, () => "Ctrl+");
  const box = useRef<HTMLDivElement>(null);
  const sizer = useResize(box);

  const countId = useId();
  const describedBy =
    [field.errorId, field.hintId, maxLength != null ? countId : undefined]
      .filter(Boolean)
      .join(" ") || undefined;
  const attributes = {
    role: "textbox",
    "aria-multiline": "true",
    ...(field.labelId && !ariaLabel ? { "aria-labelledby": field.labelId } : {}),
    ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
    ...(describedBy ? { "aria-describedby": describedBy } : {}),
    ...(field.invalid ? { "aria-invalid": "true" } : {}),
    ...(readOnly ? { "aria-readonly": "true" } : {}),
    ...(off ? { "aria-disabled": "true" } : {}),
    class: PROSE,
  };

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    editable,
    content: defaultValue ?? "",
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        horizontalRule: false,
        link: false,
        // No forced empty paragraph after a list: what is saved is what was written. Enter twice leaves a list.
        trailingNode: false,
      }),
      TextStyle,
      Color,
      BackgroundColor,
      Placeholder.configure({ placeholder: placeholder ?? "" }),
      CharacterCount.configure({ limit: maxLength ?? null }),
    ],
    editorProps: { attributes },
    onCreate: ({ editor: e }) => setUsed(e.storage.characterCount.characters()),
    onUpdate: ({ editor: e }) => {
      const out = e.isEmpty ? "" : e.getHTML();
      setHtml(out);
      setUsed(e.storage.characterCount.characters());
      onChange?.(out, e.getText());
    },
  });

  // Keep the box's names and states in step with its Field.
  const attrKey = JSON.stringify(attributes);
  useEffect(() => {
    if (!editor) return;
    editor.setOptions({ editorProps: { attributes: JSON.parse(attrKey) } });
    editor.setEditable(editable, false);
  }, [editor, attrKey, editable]);

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e) return null;
      const on: Partial<Record<Toggle, boolean>> = {};
      for (const k of Object.keys(TOGGLES) as Toggle[]) {
        const a = (TOGGLES[k] as ToolSpec).active;
        if (a) on[k] = a(e);
      }
      const ts = e.getAttributes("textStyle") as { color?: string; backgroundColor?: string };
      return {
        on,
        style: e.isActive("heading", { level: 2 })
          ? "h2"
          : e.isActive("heading", { level: 3 })
            ? "h3"
            : "p",
        color: RICH_COLOURS.text.find((c) => c.value === (ts.color ?? null))?.id ?? "default",
        highlight:
          RICH_COLOURS.highlight.find((c) => c.value === (ts.backgroundColor ?? null))?.id ??
          "none",
        undo: e.can().undo(),
        redo: e.can().redo(),
      };
    },
  });

  const setStyle = (id: string) => {
    if (!editor) return;
    const c = editor.chain().focus();
    if (id === "h2") c.setHeading({ level: 2 }).run();
    else if (id === "h3") c.setHeading({ level: 3 }).run();
    else c.setParagraph().run();
  };
  const setColour = (id: string) => {
    const v = RICH_COLOURS.text.find((c) => c.id === id)?.value;
    if (editor) (v ? editor.chain().setColor(v) : editor.chain().unsetColor()).run();
  };
  const setHighlight = (id: string) => {
    const v = RICH_COLOURS.highlight.find((c) => c.id === id)?.value;
    if (editor)
      (v ? editor.chain().setBackgroundColor(v) : editor.chain().unsetBackgroundColor()).run();
  };

  const history = [
    {
      label: "Undo",
      keys: "Z",
      icon: <Undo2Icon {...ICON} />,
      can: state?.undo,
      run: () => editor?.chain().focus().undo().run(),
    },
    {
      label: "Redo",
      keys: "Shift+Z",
      icon: <Redo2Icon {...ICON} />,
      can: state?.redo,
      run: () => editor?.chain().focus().redo().run(),
    },
  ];

  const left = maxLength != null ? maxLength - used : null;
  const shown = new Set(tools);
  const groups = GROUPS.map((g) => g.filter((t) => shown.has(t))).filter((g) => g.length);
  const style = STYLES.find((x) => x.id === (state?.style ?? "p")) ?? STYLES[0];

  const control = (t: RichTool) => {
    if (t === "history")
      return history.map((h) => (
        <Toolbar.Button
          key={h.label}
          aria-label={h.label}
          title={`${h.label} (${mod}${h.keys})`}
          disabled={off || !h.can}
          focusableWhenDisabled
          onMouseDown={(e) => e.preventDefault()}
          onClick={h.run}
          className={TOOL_BUTTON}
        >
          {h.icon}
        </Toolbar.Button>
      ));
    if (t === "textStyle")
      return (
        <ToolMenu
          key={t}
          label={`Text style: ${style.label}`}
          disabled={off}
          trigger={
            <>
              <span className={CHIP_WORD}>Text</span>
              <span className={BADGE}>{style.badge}</span>
            </>
          }
        >
          <Menu.RadioGroup value={state?.style ?? "p"} onValueChange={(v) => setStyle(String(v))}>
            {STYLES.map((s) => (
              <Choice key={s.id} value={s.id}>
                <span
                  className={cn(
                    s.id === "h2" &&
                      "text-[1.3125rem] font-semibold in-data-[density=desk]:text-lg",
                    s.id === "h3" &&
                      "text-[1.125rem] font-semibold in-data-[density=desk]:text-base",
                  )}
                >
                  {s.label}
                </span>
              </Choice>
            ))}
          </Menu.RadioGroup>
        </ToolMenu>
      );
    if (t === "colour")
      return (
        <ColourPanel
          key={t}
          color={state?.color ?? "default"}
          highlight={state?.highlight ?? "none"}
          onColor={setColour}
          onHighlight={setHighlight}
          disabled={off}
        />
      );
    const spec: ToolSpec = TOGGLES[t];
    return (
      <Toolbar.Button
        key={t}
        aria-label={spec.label}
        {...(spec.active ? { "aria-pressed": Boolean(state?.on[t]) } : {})}
        title={spec.keys ? `${spec.label} (${mod}${spec.keys})` : spec.label}
        disabled={off}
        focusableWhenDisabled
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor && spec.run(editor)}
        className={TOOL_BUTTON}
      >
        {spec.icon}
      </Toolbar.Button>
    );
  };

  return (
    <div className={cn("grid w-full min-w-0 grid-cols-[minmax(0,40rem)] gap-1.5", className)}>
      <div
        {...useFrameState(disabled, readOnly)}
        className={cn(
          FIELD_FRAME,
          "rounded-pw-field flex-col in-data-[density=desk]:rounded-[12px]",
        )}
      >
        {readOnly ? null : (
          <Toolbar.Root
            aria-label="Formatting"
            className={cn(
              "border-pw-line bg-pw-surface flex items-center gap-1 border-b p-1 in-data-[density=desk]:p-0.5",
              // One line that scrolls sideways (owner ruling): its width never feeds the layout, and a thin bar
              // shows there is more.
              "[scrollbar-width:thin] [scrollbar-color:var(--pw-line-strong)_transparent] overflow-x-auto overscroll-x-contain [contain:inline-size]",
            )}
          >
            {groups.map((g, i) => (
              <Fragment key={g.join()}>
                {i > 0 ? (
                  <Toolbar.Separator className="bg-pw-line h-6 w-px shrink-0 in-data-[density=desk]:h-5" />
                ) : null}
                <Toolbar.Group className="flex shrink-0 items-center gap-0.5">
                  {g.map(control)}
                </Toolbar.Group>
              </Fragment>
            ))}
          </Toolbar.Root>
        )}
        <div
          ref={box}
          data-sized={sizer.height != null || undefined}
          style={sizer.height != null ? { height: sizer.height } : undefined}
          className="group/size flex min-h-0 flex-col"
        >
          <EditorContent
            editor={editor}
            className={cn(
              "min-h-0 min-w-0 flex-1",
              off && "bg-pw-surface-2 text-pw-ink-3 cursor-not-allowed",
              readOnly && "bg-pw-surface-2",
            )}
          />
        </div>
        {resizable && editable ? (
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize the text box"
            aria-valuemin={sizer.min}
            aria-valuemax={sizer.max}
            aria-valuenow={sizer.now}
            tabIndex={0}
            title="Drag to resize. Double-click to fit the text."
            onPointerDown={sizer.down}
            onPointerMove={sizer.move}
            onPointerUp={sizer.up}
            onPointerCancel={sizer.up}
            onDoubleClick={sizer.reset}
            onKeyDown={sizer.key}
            className={cn(
              "group/grip grid h-5 shrink-0 cursor-row-resize touch-none place-items-center outline-none select-none in-data-[density=desk]:h-4",
              "focus-visible:outline-pw-focus focus-visible:outline-2 focus-visible:-outline-offset-2",
            )}
          >
            <span
              aria-hidden
              className="bg-pw-line-strong ease-expo-out group-hover/grip:bg-pw-ink-3 group-active/grip:bg-pw-ink-2 h-1 w-10 rounded-full transition-[background-color,width] duration-150 group-active/grip:w-14 in-data-[density=desk]:w-8 motion-reduce:transition-none"
            />
          </div>
        ) : null}
        {name ? <input type="hidden" name={name} value={html} /> : null}
      </div>
      {maxLength != null ? (
        <>
          <span
            id={countId}
            className="text-pw-ink-2 justify-self-end text-[0.8125rem] tabular-nums in-data-[density=desk]:text-xs"
          >
            {used} of {maxLength} characters
          </span>
          <span className="sr-only" aria-live="polite">
            {left != null && used > 0 && left <= Math.min(20, Math.ceil(maxLength / 4))
              ? left === 0
                ? "No characters left"
                : `${left} characters left`
              : ""}
          </span>
        </>
      ) : null}
    </div>
  );
}
