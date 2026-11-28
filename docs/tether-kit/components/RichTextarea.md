# RichTextarea

A text area with formatting, inside a `Field`: headings, bold, italics, bulleted and numbered lists, a quote, and undo and redo. For notices, instructions and longer notes that need structure. A plain paragraph is `Textarea`; a short answer is `Input`.

Behaviour: Tiptap 3 (ProseMirror) for the text, Base UI Toolbar for the buttons. The toolbar is one tab stop; arrow keys move along it. Each button is named ("Bold"), says whether it is on (`aria-pressed`) and shows its shortcut in a tooltip (Ctrl, or ⌘ on Apple). Markdown shortcuts work as you type: `## ` for a heading, `- ` or `1. ` for a list, `> ` for a quote, `**bold**`, `_italic_`.

The formats are a short, fixed list, so what is saved is plain, predictable HTML. The editor's schema drops anything else, pasted or typed (no colours, sizes, links, code or images). Show saved HTML with the same formats and nothing more.

Props: `defaultValue` (HTML), `onChange(html, text)`, `tools` (which buttons, in the toolbar's fixed order), `maxLength` (counts "24 of 500 characters" and stops at the limit; the count is spoken only near it, as in Textarea), `placeholder`, `name` (sends the HTML in a hidden input), `readOnly` (no toolbar, a flat box), `disabled`.

The box is a multi-line text box named by the Field's label and described by its hint, error and count. Errors use the error red on the edge, with the Field's icon and word.

On a phone the toolbar stays one row and scrolls sideways. Offer only the tools the text needs: a handover note needs lists, not headings.
