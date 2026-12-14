/**
 * The medical card library: every card in the registry (`cards/registry.tsx`) with what it is, its sources (read,
 * or named and not read), its status, its data model and parts, and live renders of its states. A new card shows
 * here by its one registry entry. Samples only; nothing is CSO-signed.
 */
import type { BuiltCard, CardEntry } from "./cards/registry";
import type { DeskPageDef } from "./desk-frame";
import { useState } from "react";
import {
  BlocksIcon,
  BookOpenIcon,
  CircleHelpIcon,
  DatabaseIcon,
  ExternalLinkIcon,
  FileSearchIcon,
  LayoutListIcon,
  LibraryIcon,
} from "lucide-react";

import { Button, Code, DataTable, ICON, Props, Tag, useToasts } from "@/components/tether-kit";
import { CARDS } from "./cards/registry";
import { DeskFrame, Line, Lines, Panel } from "./desk-frame";

type Page = "all" | string;

const PAGES: Record<string, DeskPageDef> = {
  all: {
    title: "All cards",
    context: "Wave 0, internal medicine: what is built and what is not started.",
    hue: "violet",
    icon: LibraryIcon,
  },
  ...Object.fromEntries(
    CARDS.filter((c) => c.built).map((c) => [
      c.id,
      {
        title: c.short,
        context: `${c.title} · ${c.built!.status}`,
        hue: "sky",
        icon: BookOpenIcon,
      } satisfies DeskPageDef,
    ]),
  ),
};

const GROUPS = [
  { hue: "violet", ids: ["all"] },
  { title: "Built cards", hue: "sky", ids: CARDS.filter((c) => c.built).map((c) => c.id) },
] as const;

function AllCards({ onOpen }: { onOpen: (id: string) => void }) {
  return (
    <Panel
      title="Wave 0 cards"
      count={CARDS.length}
      icon={<LayoutListIcon {...ICON} className="size-4" />}
    >
      <Lines label="Wave 0 cards">
        {CARDS.map((c) => (
          <Line
            key={c.id}
            title={c.title}
            note={c.built ? c.built.what : "From the owner's wave 0 inventory. No source read yet."}
            tags={
              c.built ? (
                <Tag state="doing">Not yet CSO-signed</Tag>
              ) : (
                <Tag state="todo">Not started</Tag>
              )
            }
            action={
              c.built ? (
                <Button size="s" onClick={() => onOpen(c.id)}>
                  Open
                </Button>
              ) : null
            }
          />
        ))}
      </Lines>
    </Panel>
  );
}

function CardPage({ card, built }: { card: CardEntry; built: BuiltCard }) {
  const sectionTitle = (id: string) => {
    const s = built.sections.find((x) => x.id === id);
    const form = s?.form ? built.forms?.find((f) => f.id === s.form)?.title : undefined;
    return form ? `${form} · ${s!.title}` : (s?.title ?? id);
  };
  return (
    <div className="flex flex-col gap-6">
      <Panel title="What it is" icon={<BookOpenIcon {...ICON} className="size-4" />} pad>
        <Props
          items={[
            { label: "Card", value: card.title },
            { label: "What it records", value: built.what },
            { label: "Who fills and holds it", value: built.holder },
            { label: "Paper", value: built.paper },
            ...(built.forms
              ? [
                  {
                    label: "Forms",
                    value: (
                      <span className="flex flex-col gap-1">
                        {built.forms.map((f) => (
                          <span key={f.id}>
                            <span className="text-tk-ink font-medium">{f.title}</span>
                            <span className="text-tk-ink-3"> · {f.note}</span>
                          </span>
                        ))}
                      </span>
                    ),
                  },
                ]
              : []),
            { label: "Layout", value: "Tether's own, not the MoH paper layout." },
            { label: "Status", value: <Tag state="doing">{built.status}</Tag> },
            {
              label: "Fields",
              value: `${built.fields.length} in ${built.sections.length} sections`,
            },
          ]}
        />
      </Panel>

      <Panel
        title="Sources"
        count={built.sources.length}
        icon={<FileSearchIcon {...ICON} className="size-4" />}
      >
        <Lines label="Sources">
          {built.sources.map((s) => (
            <Line
              key={s.id}
              title={
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-tk-accent inline-flex items-start gap-1 underline-offset-2 hover:underline"
                >
                  {s.title}
                  <ExternalLinkIcon {...ICON} className="mt-0.5 size-3 shrink-0" />
                </a>
              }
              note={s.note}
              tags={
                s.status === "read" ? (
                  <Tag state="done">Read</Tag>
                ) : (
                  <Tag state="todo">Named, not read</Tag>
                )
              }
            />
          ))}
        </Lines>
      </Panel>

      <Panel
        title="Data model"
        count={built.fields.length}
        icon={<DatabaseIcon {...ICON} className="size-4" />}
      >
        <p className="text-cap text-tk-ink-3 m-0 px-3 py-2">
          An entry is{" "}
          <Code>
            {built.forms
              ? "{ id, savedAt, savedBy, form, values: Values }"
              : "{ id, savedAt, savedBy, values: Values }"}
          </Code>
          ; <Code>Values</Code> maps each key below to a string, or a list for a multi field.
          {built.forms
            ? " A card kept over years holds many entries, each saved on one of its forms."
            : ""}{" "}
          Saved entries are never changed.
        </p>
        <DataTable
          label="Fields"
          rowKey={(f) => f.key}
          rows={built.fields}
          columns={[
            {
              key: "field",
              head: "Field",
              primary: true,
              cell: (f) => (
                <span className="flex flex-col gap-0.5">
                  <span className="text-tk-ink font-medium">{f.label}</span>
                  <Code>{f.key}</Code>
                </span>
              ),
            },
            { key: "section", head: "Section", cell: (f) => sectionTitle(f.section) },
            { key: "kind", head: "Kind", cell: (f) => f.kind },
            {
              key: "answers",
              head: "Answers",
              cell: (f) => (f.options ? f.options.map((o) => o.label).join(" · ") : "Typed"),
            },
            {
              key: "rule",
              head: "Required · shown",
              cell: (f) =>
                [
                  f.required === "source"
                    ? "Required on the source"
                    : f.required === "record"
                      ? "Needed to keep the record"
                      : null,
                  f.showWords ?? "Always shown",
                ]
                  .filter(Boolean)
                  .join(" · "),
            },
            {
              key: "sensitive",
              head: "Sensitive",
              cell: (f) => (f.sensitive ? "Shows or implies HIV status" : "No"),
            },
            { key: "src", head: "Source", cell: (f) => built.srcWord[f.src] ?? f.src },
          ]}
        />
      </Panel>

      <Panel
        title="Parts and props"
        count={built.parts.length}
        icon={<BlocksIcon {...ICON} className="size-4" />}
      >
        <DataTable
          label="Parts and props"
          rowKey={(p) => p.name}
          rows={built.parts}
          columns={[
            {
              key: "name",
              head: "Part",
              primary: true,
              cell: (p) => (
                <span className="flex flex-col gap-0.5">
                  <Code>{p.name}</Code>
                  <span className="text-cap text-tk-ink-3">{p.file}</span>
                </span>
              ),
            },
            { key: "props", head: "Props", cell: (p) => <Code>{p.props}</Code> },
            { key: "note", head: "What it does", cell: (p) => p.note },
          ]}
        />
      </Panel>

      <section className="flex flex-col gap-4" aria-label="Live states">
        <h2 className="text-title text-tk-ink m-0 font-semibold">Live states</h2>
        {built.states.map((s) => (
          <Panel key={s.id} title={s.title} aside={s.note} pad>
            {s.render()}
          </Panel>
        ))}
      </section>

      <Panel
        title="For the owner to decide"
        count={built.open.length}
        icon={<CircleHelpIcon {...ICON} className="size-4" />}
      >
        <Lines label="For the owner to decide">
          {built.open.map((x) => (
            <Line key={x} title={x} />
          ))}
        </Lines>
      </Panel>
    </div>
  );
}

export function CardLibrarySite() {
  const [page, setPage] = useState<Page>("all");
  const toasts = useToasts();
  const go = (p: Page) => {
    setPage(p);
    window.scrollTo(0, 0);
  };
  const card = CARDS.find((c) => c.id === page);
  return (
    <DeskFrame<string>
      label="Medical card components"
      mark="C"
      title="Card library"
      sub="Medical card components"
      pages={PAGES}
      groups={GROUPS}
      counts={{ all: CARDS.length }}
      page={page}
      onGo={go}
      clock="Wave 0 · medical cards"
      footer={{ name: "Library viewer", role: "Demo", status: "Demo" }}
      find={{ label: "Find a card", placeholder: "Find a card", empty: "No card matches." }}
      commands={Object.keys(PAGES).map((id) => ({ id, label: PAGES[id]!.title, group: "Go to" }))}
      onRun={go}
      demoLabel="Demo"
      demo={() => (
        <p className="text-cap text-tk-ink-3 m-0">
          Each card’s live states keep their own access log. The people are fictional; nothing is
          CSO-signed yet.
        </p>
      )}
      onReset={() => go("all")}
      look="attio"
      notice="The people in these cards are fictional, the places real. Each card's fields are copied from the sources on its page; nothing is CSO-signed yet, and nothing is clinical advice."
      toasts={toasts}
    >
      {card?.built ? (
        <CardPage key={card.id} card={card} built={card.built} />
      ) : (
        <AllCards onOpen={go} />
      )}
    </DeskFrame>
  );
}
