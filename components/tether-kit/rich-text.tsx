"use client";

import type { Editor } from "@tiptap/react";
import type { ReactNode } from "react";
import { useContext, useEffect, useId, useState, useSyncExternalStore } from "react";
import { Toolbar } from "@base-ui/react/toolbar";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  BoldIcon,
  Heading2Icon,
  Heading3Icon,
  ItalicIcon,
  ListIcon,
  ListOrderedIcon,
  QuoteIcon,
  Redo2Icon,
  Undo2Icon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { FIELD_FRAME, ICON, STATE } from "./core";
import { FieldState, useFrameState } from "./field";

/**
 * Set 2 · Typing, owner comment 28 Nov 2026: a text area with formatting. Behaviour from Tiptap (ProseMirror) for
 * the text and Base UI Toolbar for the buttons, so the toolbar is one tab stop with arrow keys between its buttons.
 * The formatting is a short, fixed list (headings, bold, italics, lists, a quote), so what is saved is plain,
 * predictable HTML: the editor's schema drops anything else, pasted or typed. Markdown shortcuts work as you type
 * ("## " for a heading, "- " for a list, **bold**).
 */

export type RichTool =
  | "heading"
  | "subheading"
  | "bold"
  | "italic"
  | "bulletList"
  | "orderedList"
  | "quote"
  | "history";

const ALL: readonly RichTool[] = [
  "heading",
  "subheading",
  "bold",
  "italic",
  "bulletList",
  "orderedList",
  "quote",
  "history",
];

interface ToolSpec {
  label: string;
  /** The shortcut after Ctrl or ⌘. */
  keys: string;
  icon: ReactNode;
  run: (e: Editor) => boolean;
  active: (e: Editor) => boolean;
}

const TOOLS: Record<Exclude<RichTool, "history">, ToolSpec> = {
  heading: {
    label: "Heading",
    keys: "Alt+2",
    icon: <Heading2Icon {...ICON} />,
    run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(),
    active: (e) => e.isActive("heading", { level: 2 }),
  },
  subheading: {
    label: "Subheading",
    keys: "Alt+3",
    icon: <Heading3Icon {...ICON} />,
    run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(),
    active: (e) => e.isActive("heading", { level: 3 }),
  },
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
};

/** Groups split by a hairline: block styles, text styles, lists and quote, history. */
const GROUPS: readonly (readonly RichTool[])[] = [
  ["heading", "subheading"],
  ["bold", "italic"],
  ["bulletList", "orderedList", "quote"],
  ["history"],
];

const TOOL_BUTTON = cn(
  "text-pw-ink-2 relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-[10px] outline-none",
  "in-data-[density=desk]:size-8 in-data-[density=desk]:rounded-[8px] [&_svg]:size-5 in-data-[density=desk]:[&_svg]:size-4",
  "focus-visible:outline-pw-focus focus-visible:outline-2 focus-visible:outline-offset-0",
  "aria-pressed:bg-pw-accent-tint aria-pressed:text-pw-accent-text",
  "data-[disabled]:text-pw-ink-4 data-[disabled]:cursor-not-allowed data-[disabled]:after:hidden",
  STATE,
);

/** The written content: headings, paragraphs, lists and quotes in the kit's type, tokens only. No edge bars. */
const PROSE = cn(
  "text-pw-ink min-h-[8.5rem] max-h-[60vh] overflow-y-auto px-4 py-3 text-[1.0625rem] leading-[1.55] outline-none",
  "in-data-[density=desk]:min-h-[6.5rem] in-data-[density=desk]:px-3 in-data-[density=desk]:py-2 in-data-[density=desk]:text-sm",
  "[&_p]:my-0 [&_p+p]:mt-2",
  "[&_h2]:mt-4 [&_h2]:mb-1 [&_h2]:text-[1.375rem] [&_h2]:leading-tight [&_h2]:font-semibold first:[&_h2]:mt-0",
  "in-data-[density=desk]:[&_h2]:text-lg",
  "[&_h3]:mt-3 [&_h3]:mb-1 [&_h3]:text-[1.1875rem] [&_h3]:leading-snug [&_h3]:font-semibold first:[&_h3]:mt-0",
  "in-data-[density=desk]:[&_h3]:text-base",
  "[&_strong]:font-semibold [&_em]:italic",
  "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-0.5 [&_li_p]:my-0",
  "[&_li]:marker:text-pw-ink-3",
  "[&_blockquote]:text-pw-ink-2 [&_blockquote]:my-2 [&_blockquote]:pl-4 [&_blockquote]:italic",
  "[&_p.is-editor-empty:first-child]:before:text-pw-ink-4 [&_p.is-editor-empty:first-child]:before:pointer-events-none",
  "[&_p.is-editor-empty:first-child]:before:float-left [&_p.is-editor-empty:first-child]:before:h-0",
  "[&_p.is-editor-empty:first-child]:before:content-[attr(data-placeholder)]",
);

const noSubscribe = () => () => {};
/** The shortcut key's name on this device: ⌘ on Apple, Ctrl elsewhere. */
const modKey = () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl+");

export function RichTextarea({
  defaultValue,
  onChange,
  placeholder,
  maxLength,
  tools = ALL,
  name,
  disabled,
  readOnly,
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
  /** Which buttons to show, in the toolbar's fixed order. */
  tools?: readonly RichTool[];
  /** Sends the HTML with a form, in a hidden input of this name. */
  name?: string;
  disabled?: boolean;
  readOnly?: boolean;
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
        strike: false,
        underline: false,
        link: false,
        // No forced empty paragraph after a list: what is saved is what was written. Enter twice leaves a list.
        trailingNode: false,
      }),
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
      const on: Partial<Record<RichTool, boolean>> = {};
      for (const k of Object.keys(TOOLS) as (keyof typeof TOOLS)[]) on[k] = TOOLS[k].active(e);
      return { on, undo: e.can().undo(), redo: e.can().redo() };
    },
  });

  const left = maxLength != null ? maxLength - used : null;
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
  const shown = new Set(tools);
  const groups = GROUPS.map((g) => g.filter((t) => shown.has(t))).filter((g) => g.length);

  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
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
            className="border-pw-line bg-pw-surface flex [scrollbar-width:none] items-center gap-0.5 overflow-x-auto border-b p-1 [contain:inline-size] in-data-[density=desk]:p-0.5"
          >
            {groups.map((g, i) => (
              <Toolbar.Group key={g.join()} className="flex shrink-0 items-center gap-0.5">
                {i > 0 ? (
                  <Toolbar.Separator className="bg-pw-line mx-1 h-6 w-px in-data-[density=desk]:h-5" />
                ) : null}
                {g.map((t) =>
                  t === "history" ? (
                    history.map((h) => (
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
                    ))
                  ) : (
                    <Toolbar.Button
                      key={t}
                      aria-label={TOOLS[t].label}
                      aria-pressed={Boolean(state?.on[t])}
                      title={`${TOOLS[t].label} (${mod}${TOOLS[t].keys})`}
                      disabled={off}
                      focusableWhenDisabled
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => editor && TOOLS[t].run(editor)}
                      className={TOOL_BUTTON}
                    >
                      {TOOLS[t].icon}
                    </Toolbar.Button>
                  ),
                )}
              </Toolbar.Group>
            ))}
          </Toolbar.Root>
        )}
        <EditorContent
          editor={editor}
          className={cn(
            "min-w-0",
            off && "bg-pw-surface-2 text-pw-ink-3 cursor-not-allowed",
            readOnly && "bg-pw-surface-2",
          )}
        />
        {name ? <input type="hidden" name={name} value={html} /> : null}
      </div>
      {maxLength != null ? (
        <>
          <span
            id={countId}
            className="text-pw-ink-2 self-end text-[0.8125rem] tabular-nums in-data-[density=desk]:text-xs"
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
