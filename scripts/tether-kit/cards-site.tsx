/**
 * The cards workbench: where the paper cards and charts Ugandan hospital doctors use are digitised, card by card.
 * The rail lists wave 0 (internal medicine) from the owner's inventory: a built card opens on its views (New visit,
 * the patient-held card, Print); a card not started is dimmed and cannot be chosen. Everything is a sample: the
 * people are fictional, and nothing is CSO-signed yet.
 */
import type { RailItem } from "./cards/card-ui";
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

import { ICON, useToasts } from "@/components/tether-kit";
import { CardFrame, TAG } from "./cards/card-ui";
import { CARDS } from "./cards/registry";

const ICONS: Record<string, RailItem["icon"]> = {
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

const item = (c: (typeof CARDS)[number]): RailItem => ({
  id: c.id,
  label: c.short,
  icon: ICONS[c.id] ?? BookOpenIcon,
  off: !c.built,
});

const GROUPS = [
  { title: "Built", items: CARDS.filter((c) => c.built).map(item) },
  { title: "Not started", items: CARDS.filter((c) => !c.built).map(item) },
];

export function CardsSite() {
  const first = CARDS.find((c) => c.built)?.id ?? CARDS[0]!.id;
  const [page, setPage] = useState<string>(first);
  const toasts = useToasts();
  const card = CARDS.find((c) => c.id === page && c.built) ?? CARDS.find((c) => c.id === first)!;
  const Icon = ICONS[card.id] ?? BookOpenIcon;
  return (
    <CardFrame
      label="Cards"
      mark="T"
      title="Cards"
      sub="Wave 0 · internal medicine"
      groups={GROUPS}
      page={card.id}
      onGo={(p) => {
        if (!CARDS.find((c) => c.id === p)?.built) return;
        setPage(p);
        window.scrollTo(0, 0);
      }}
      crumb={card.short}
      date="Mon 14 Dec 2026"
      foot={{ initials: "CS", name: "Clinic staff", role: "HTS, ART and TB clinics" }}
      heading={{
        icon: <Icon {...ICON} className="size-[18px]" />,
        title: card.short,
        sub: (
          <>
            <span>{card.title}</span>
            <span className={TAG}>Wave {card.wave}</span>
            <span className={TAG}>{card.built?.status ?? "Not started"}</span>
          </>
        ),
      }}
      notice="The people on these cards are fictional, the places real. Fields are copied from the sources cited in the card library; nothing is CSO-signed yet, and nothing is clinical advice."
      toasts={toasts}
    >
      <div key={card.id} className="@container flex flex-col gap-5">
        {card.built?.workbench((t) => toasts.push(t))}
      </div>
    </CardFrame>
  );
}
