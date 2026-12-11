/* Where each page sits on the desk: its place hue and its icon (kit rule C6). The side menu, the page title and the
   page body all read from here, so a part of the desk keeps one colour wherever it shows. */
import type { Page } from "./ward-store";
import type { Hue } from "@/components/tether-kit";
import {
  ArrowLeftRightIcon,
  CalendarClockIcon,
  CalendarDaysIcon,
  ClipboardCheckIcon,
  FileTextIcon,
  FlaskConicalIcon,
  LayoutDashboardIcon,
  ListOrderedIcon,
  LogOutIcon,
  MessagesSquareIcon,
  MonitorIcon,
  PhoneCallIcon,
  RouteIcon,
} from "lucide-react";

import { IC, ICON } from "@/components/tether-kit";

/** Ward, round and the clinic line violet; Inbox and clinic results sky; Leaving plum; Team cyan; the screen slate. A chart takes the hue of the page it was opened from. */
export const PAGE_HUE: Record<Exclude<Page, "chart">, Hue> = {
  home: "violet",
  clerk: "violet",
  round: "violet",
  calls: "sky",
  results: "sky",
  jobs: "sky",
  consults: "sky",
  rx: "sky",
  discharge: "plum",
  handover: "plum",
  schedule: "cyan",
  rota: "cyan",
  calendar: "cyan",
  line: "violet",
  tests: "sky",
  notes: "sky",
  screen: "slate",
};

export function pageIcon(page: Exclude<Page, "chart">, size: "s" | "m" = "s") {
  const c = size === "s" ? "size-3.5" : "size-5";
  switch (page) {
    case "home":
      return <LayoutDashboardIcon {...ICON} className={c} />;
    case "clerk":
      return <IC.note {...ICON} className={c} />;
    case "round":
      return <RouteIcon {...ICON} className={c} />;
    case "schedule":
      return <CalendarClockIcon {...ICON} className={c} />;
    case "calls":
      return <PhoneCallIcon {...ICON} className={c} />;
    case "results":
      return <IC.result {...ICON} className={c} />;
    case "jobs":
      return <ClipboardCheckIcon {...ICON} className={c} />;
    case "consults":
      return <MessagesSquareIcon {...ICON} className={c} />;
    case "rx":
      return <IC.medicine {...ICON} className={c} />;
    case "discharge":
      return <LogOutIcon {...ICON} className={c} />;
    case "handover":
      return <ArrowLeftRightIcon {...ICON} className={c} />;
    case "rota":
      return <IC.staff {...ICON} className={c} />;
    case "calendar":
      return <CalendarDaysIcon {...ICON} className={c} />;
    case "line":
      return <ListOrderedIcon {...ICON} className={c} />;
    case "tests":
      return <FlaskConicalIcon {...ICON} className={c} />;
    case "notes":
      return <FileTextIcon {...ICON} className={c} />;
    case "screen":
      return <MonitorIcon {...ICON} className={c} />;
  }
}
