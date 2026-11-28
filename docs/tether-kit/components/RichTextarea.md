# RichTextarea

A text area with formatting, inside a `Field`: a text style menu (normal text, heading, subheading), bold, italic, underline, strikethrough, a text colour and highlight menu, bulleted and numbered lists, a quote, clear formatting, and undo and redo. For notices, instructions and longer notes that need structure. A plain paragraph is `Textarea`; a short answer is `Input`.

**It never changes size under the person's hand.** Like a native text area, its width comes from its column (up to 40rem, a comfortable line length), never from what is typed: the root is one grid track of `minmax(0, 40rem)`. Every block shares one line height (26 px for patients, 22 px at the desk; headings are sized to land on it) and one gap, so making a line a heading, a list or a quote does not move the text below. The style menu's button has a fixed width, so its label changing does not shift the toolbar. On a narrow screen the toolbar wraps to a second row once, and stays there.

Behaviour: Tiptap 3 (ProseMirror) for the text, Base UI Toolbar and Menu for the controls. The toolbar is one tab stop; arrow keys move along it. Each button is named ("Bold"), says whether it is on (`aria-pressed`) and shows its shortcut in a tooltip (Ctrl, or ⌘ on Apple). The style button says the current style ("Text style: Heading"). Markdown shortcuts work as you type: `## ` for a heading, `- ` or `1. ` for a list, `> ` for a quote, `**bold**`, `_italic_`, `~~struck~~`.

**Colour.** Text colours (Default, Grey, Accent, Blue) and highlights (None, Accent, Blue, Grey) are the kit's own tokens, saved as `var(--pw-…)`, so coloured text follows light and dark mode and stays readable in both. Each is a word with a swatch in the menu, never a swatch alone. Red, amber and green are not offered: in Tether they mean health.

The formats are a fixed list, so what is saved is plain, predictable HTML. The editor's schema drops anything else, pasted or typed (fonts, sizes, links, code, images). Show saved HTML with the same formats and the kit's tokens.

Props: `defaultValue` (HTML), `onChange(html, text)`, `tools` (which controls, in the toolbar's fixed order: `textStyle`, `bold`, `italic`, `underline`, `strike`, `colour`, `bulletList`, `orderedList`, `quote`, `clear`, `history`), `maxLength` (counts "24 of 500 characters" and stops at the limit; spoken only near it, as in Textarea), `placeholder`, `name` (sends the HTML in a hidden input), `readOnly` (no toolbar, a flat box), `disabled`.

The box is a multi-line text box named by the Field's label and described by its hint, error and count. Errors use the error red on the edge, with the Field's icon and word. Offer only the tools the text needs: a handover note needs lists, not headings or colour.
