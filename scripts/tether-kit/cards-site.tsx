/**
 * The cards workbench: where the paper cards and charts Ugandan hospital doctors use are digitised, card by card,
 * in the lab and pharmacy desks' frame. The side menu lists wave 0 (internal medicine) from the owner's inventory;
 * a built card opens on its Fill, Card and Print views, the rest say they are not started. Everything is a sample:
 * the client, places and results are invented, and nothing is CSO-signed.
 */
import type { CardEntry } from "./cards/registry";
import type { DeskPageDef } from "./desk-frame";
import { useState } from "react";
import {
  ActivityIcon,
  BookOpenIcon,
  BrainIcon,
  CalendarClockIcon,
  DropletIcon,
  FlaskConicalIcon,
  HeartPulseIcon,
  IdCardIcon,
  PillIcon,
} from "lucide-react";

import { EmptyState, ICON, Tag, useToasts } from "@/components/tether-kit";
import { CARDS } from "./cards/registry";
import { DeskFrame, Panel } from "./desk-frame";

const ICONS: Record<string, DeskPageDef["icon"]> = {
  hts: FlaskConicalIcon,
  "art-care": PillIcon,
  "art-appointment": CalendarClockIcon,
  tb: IdCardIcon,
  hypertension: HeartPulseIcon,
  diabetes: DropletIcon,
  "opd-book": BookOpenIcon,
  epilepsy: BrainIcon,
  warfarin: ActivityIcon,
};

const PAGES: Record<string, DeskPageDef> = Object.fromEntries(
  CARDS.map((c) => [
    c.id,
    {
      title: c.short,
      context: `${c.title} · wave ${c.wave} · ${c.built ? c.built.status : "Not started"}`,
      hue: c.built ? "sky" : "slate",
      icon: ICONS[c.id] ?? BookOpenIcon,
    } satisfies DeskPageDef,
  ]),
);

const GROUPS = [
  { title: "Built", hue: "sky", ids: CARDS.filter((c) => c.built).map((c) => c.id) },
  { title: "Not started", hue: "slate", ids: CARDS.filter((c) => !c.built).map((c) => c.id) },
] as const;

function NotStarted({ card }: { card: CardEntry }) {
  return (
    <Panel title="This card is not started" actions={<Tag state="todo">Not started</Tag>} pad>
      <EmptyState
        icon={<BookOpenIcon {...ICON} className="size-4" />}
        title={`${card.title}: no source read yet`}
        body="Listed from the owner's wave 0 inventory. It opens here once its source has been read and its fields, slip and paper are built."
      />
    </Panel>
  );
}

export function CardsSite() {
  const first = CARDS.find((c) => c.built)?.id ?? CARDS[0]!.id;
  const [page, setPage] = useState<string>(first);
  const toasts = useToasts();
  const card = CARDS.find((c) => c.id === page)!;
  return (
    <DeskFrame<string>
      label="Cards workbench"
      mark="C"
      title="Cards"
      sub="Wave 0 · internal medicine"
      pages={PAGES}
      groups={GROUPS}
      counts={{}}
      page={page}
      onGo={(p) => {
        setPage(p);
        window.scrollTo(0, 0);
      }}
      clock="Mon 14 Dec 2026 · sample cards"
      footer={{ name: "Sample counsellor", role: "Demo", status: "Demo" }}
      find={{ label: "Find a card", placeholder: "Find a card", empty: "No card matches." }}
      commands={CARDS.map((c) => ({
        id: c.id,
        label: c.title,
        group: c.built ? "Built" : "Not started",
      }))}
      onRun={(id) => setPage(id)}
      demoLabel="Demo"
      demo={() => (
        <p className="text-cap text-tk-ink-3 m-0">
          Sample cards over an invented client. Saved entries and the result log live in this page
          only.
        </p>
      )}
      onReset={() => {
        setPage(first);
        toasts.push("Back to the first card. Reload the page to clear saved entries.");
      }}
      look="attio"
      notice="Demo workbench: the client, health unit, places, entries and results are invented, and labelled as samples. The card's fields are copied from the sources cited on its paper and in the card library; nothing here is CSO-signed, and nothing is clinical advice."
      toasts={toasts}
    >
      {card.built ? (
        <div key={card.id}>{card.built.workbench((t) => toasts.push(t))}</div>
      ) : (
        <NotStarted card={card} />
      )}
    </DeskFrame>
  );
}
