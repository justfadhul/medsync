/* eslint-disable react/no-children-prop -- `Field` takes its control as a render function, and `Select` its options. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  CodeField,
  Field,
  Input,
  NumberInput,
  PhoneField,
  Select,
  Textarea,
} from "@/components/tether-kit";
import { Input as ChromaInput } from "@/components/ui/input";

/**
 * Input fields (owner decision, Dec 2026; DESIGN-medsync.md "Input fields"): every shared field control carries a
 * visible label and renders its typed text at 16px or more (kit `text-title`, Chroma `text-body-l`), 40px tall on
 * desktop and 48px below `sm`. Errors and success stay ink, never red or green.
 */
const SIXTEEN = /(^|\s)(text-title|text-body-l)(\s|$)/;
const TALL = /h-12 sm:h-10/;

type Ids = { id: string; "aria-describedby"?: string; "aria-invalid"?: true };
const controls: [string, (ids: Ids) => ReturnType<typeof createElement>][] = [
  ["Input", (ids) => createElement(Input, { ...ids, value: "", onChange: () => {} })],
  [
    "Select",
    (ids) => createElement(Select, { ...ids, children: createElement("option", null, "One") }),
  ],
  ["Textarea", (ids) => createElement(Textarea, { ...ids })],
  [
    "NumberInput",
    (ids) =>
      createElement(NumberInput, {
        ...ids,
        label: "Weight",
        unit: "kg",
        value: "",
        onChange: () => {},
      }),
  ],
  ["PhoneField", (ids) => createElement(PhoneField, { ...ids, value: "", onChange: () => {} })],
  ["CodeField", (ids) => createElement(CodeField, { ...ids, value: "", onChange: () => {} })],
];

const wrapper = (html: string) =>
  html.match(/^<div[^>]*>.*?<\/label>(<span class="([^"]*)")/s)?.[2] ?? "";

describe("shared field controls", () => {
  it.each(controls)("%s has a label above it and 16px typed text", (_, render) => {
    const html = renderToStaticMarkup(createElement(Field, { label: "Answer", children: render }));
    const id = html.match(/<label for="([^"]+)"/)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`id="${id}"`);
    expect(html.indexOf("<label")).toBeLessThan(html.indexOf(`id="${id}"`));
    expect(wrapper(html)).toMatch(SIXTEEN);
  });

  it.each(controls.filter(([n]) => n !== "Textarea"))(
    "%s is 40px on desktop and 48px on a phone",
    (_, render) => {
      const html = renderToStaticMarkup(
        createElement(Field, { label: "Answer", children: render }),
      );
      expect(wrapper(html)).toMatch(TALL);
    },
  );

  it("the Chroma input is 16px and the same height", () => {
    const html = renderToStaticMarkup(createElement(ChromaInput, { "aria-label": "Answer" }));
    expect(html).toMatch(/text-body-l/);
    expect(html).toMatch(TALL);
    expect(html).not.toMatch(/destructive|text-xs|h-\[34px\]/);
  });

  it("error and success are words with an icon in ink, never red or green", () => {
    const bad = renderToStaticMarkup(
      createElement(Field, {
        label: "Phone",
        error: "Type 9 digits after +256.",
        children: (ids: Ids) => createElement(Input, ids),
      }),
    );
    const good = renderToStaticMarkup(
      createElement(Field, {
        label: "Phone",
        success: "Looks good",
        children: (ids: Ids) => createElement(Input, ids),
      }),
    );
    expect(bad).toContain("Type 9 digits after +256.");
    expect(bad).toContain('aria-invalid="true"');
    expect(good).toContain("Looks good");
    for (const html of [bad, good]) {
      expect(html).toContain("<svg");
      expect(html).not.toMatch(
        /(text|bg|border|fill|stroke)-[a-z-]*(red|green|critical|destructive|success)/,
      );
    }
  });

  it("a disabled field shows its reason under it", () => {
    const html = renderToStaticMarkup(
      createElement(Field, {
        label: "Ward",
        disabledReason: "Set by the admitting doctor",
        children: (ids: Ids) =>
          createElement(Input, { ...ids, disabledReason: "Set by the admitting doctor" }),
      }),
    );
    expect(html).toMatch(/<p id="[^"]+-d"[^>]*>.*Set by the admitting doctor/s);
  });
});
