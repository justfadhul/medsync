"use client";

/**
 * Print preview for lab documents (the patient report, a culture's final report): the document laid out on A4 or
 * A5 sheets as the printer will cut it, with the running head and "Page n of N" on each sheet, always on white
 * paper whatever the screen theme. It is a close preview, not the printer's own: a row the printer keeps whole
 * may move to the next sheet.
 */
import type { CSSProperties, ReactNode } from "react";
import { useLayoutEffect, useRef, useState } from "react";
import { Maximize2Icon, Minimize2Icon } from "lucide-react";

import { Button, cx, ICON, NUM, Segments } from "@/components/tether-kit";

export type Paper = "A4" | "A5";

/** Sheet size and margins in millimetres (top, sides, bottom), matching the print stylesheet. */
export const PAPER: Record<
  Paper,
  { w: number; h: number; m: [number, number, number]; pt: number }
> = {
  A4: { w: 210, h: 297, m: [14, 12, 16], pt: 10 },
  A5: { w: 148, h: 210, m: [10, 8, 12], pt: 8.5 },
};

/** The print palette from kit.css, set on the sheets so the preview is light in a dark theme too. */
const LIGHT = {
  "--tk-bg": "#ffffff",
  "--tk-surface": "#ffffff",
  "--tk-sunk": "#f5f6f9",
  "--tk-ink": "#1b2540",
  "--tk-ink-2": "#4a5574",
  "--tk-ink-3": "#66708c",
  "--tk-line": "#cdd2de",
  "--tk-act": "#1b2540",
  "--tk-on-act": "#ffffff",
  "--tk-shadow": "none",
  "--tk-ok-tint": "#dcfce7",
  "--tk-ok-text": "#15803d",
  "--tk-caution-tint": "#fef3c7",
  "--tk-caution-text": "#92400e",
  "--tk-critical-tint": "#fee2e2",
  "--tk-critical-text": "#b91c1c",
  "--tk-emergency": "#dc2626",
  "--tk-on-emergency": "#ffffff",
  colorScheme: "light",
} as CSSProperties;

export function PrintPreview({
  paper,
  head,
  children,
}: {
  paper: Paper;
  /** The running head printed at the top of every sheet: patient, number, specimen, test. */
  head: string;
  children: ReactNode;
}) {
  const P = PAPER[paper];
  const [top, side, bottom] = P.m;
  const bodyH = P.h - top - bottom;
  const measure = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState(1);
  useLayoutEffect(() => {
    const el = measure.current;
    if (!el) return;
    const count = () => {
      const mm = el.offsetWidth / (P.w - side * 2);
      setPages(Math.max(1, Math.ceil(el.scrollHeight / (bodyH * mm) - 0.01)));
    };
    count();
    const ro = new ResizeObserver(count);
    ro.observe(el);
    return () => ro.disconnect();
  }, [P.w, side, bodyH]);
  const text: CSSProperties = { fontSize: `${P.pt}pt`, lineHeight: 1.35 };
  const [full, setFull] = useState(false);
  const sheets = { paper, head, pages, children };
  const count = `${paper} · ${pages} ${pages === 1 ? "sheet" : "sheets"}`;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={cx("text-cap text-tk-ink-3", NUM)}>
          {count} · close preview; the printer may move a row that must stay whole to the next sheet
        </span>
        <Button
          size="s"
          icon={<Maximize2Icon {...ICON} className="size-4" />}
          onClick={() => setFull(true)}
        >
          Full screen
        </Button>
      </div>
      <div className="bg-tk-sunk rounded-panel overflow-x-auto p-4">
        <div className="mx-auto flex w-max flex-col items-center gap-4" style={LIGHT}>
          {/* The copy the sheets are counted from, laid out at the printed width and hidden. */}
          <div
            ref={measure}
            aria-hidden
            className="pointer-events-none invisible absolute"
            style={{ ...text, width: `${P.w - side * 2}mm` }}
          >
            {children}
          </div>
          <Sheets {...sheets} />
        </div>
      </div>
      {full ? <FullPreview {...sheets} count={count} onClose={() => setFull(false)} /> : null}
    </div>
  );
}

/** The sheets themselves, each cut from the one flowing copy at its own offset. */
function Sheets({
  paper,
  head,
  pages,
  children,
}: {
  paper: Paper;
  head: string;
  pages: number;
  children: ReactNode;
}) {
  const P = PAPER[paper];
  const [top, side, bottom] = P.m;
  const bodyH = P.h - top - bottom;
  const text: CSSProperties = { fontSize: `${P.pt}pt`, lineHeight: 1.35 };
  return (
    <>
      {Array.from({ length: pages }, (_, i) => (
        <div
          key={i}
          role="img"
          aria-label={`Sheet ${i + 1} of ${pages}`}
          className="bg-tk-surface text-tk-ink relative shrink-0 shadow-[0_1px_3px_rgb(0_0_0/0.18)]"
          style={{ width: `${P.w}mm`, height: `${P.h}mm` }}
        >
          <span
            className="text-tk-ink absolute"
            style={{ top: `${top / 2 - 2}mm`, left: `${side}mm`, fontSize: "8pt" }}
          >
            {head}
          </span>
          <div
            className="absolute overflow-hidden"
            style={{
              top: `${top}mm`,
              left: `${side}mm`,
              width: `${P.w - side * 2}mm`,
              height: `${bodyH}mm`,
            }}
          >
            <div style={{ ...text, transform: `translateY(-${i * bodyH}mm)` }}>{children}</div>
          </div>
          <span
            className={cx("text-tk-ink absolute", NUM)}
            style={{ bottom: `${bottom / 2 - 2}mm`, right: `${side}mm`, fontSize: "8pt" }}
          >
            Page {i + 1} of {pages}
          </span>
        </div>
      ))}
    </>
  );
}

type Zoom = "fit" | "page" | "100" | "150";
const ZOOMS: { value: Zoom; label: string }[] = [
  { value: "fit", label: "Fit width" },
  { value: "page", label: "Whole sheet" },
  { value: "100", label: "100%" },
  { value: "150", label: "150%" },
];
/** Millimetres to CSS pixels at 96 dpi. */
const MM = 96 / 25.4;

/**
 * The preview over the whole screen: a modal dialog in the top layer, above the print dialog, with zoom and the
 * sheets side by side when there is room. Escape or "Leave full screen" returns to the print dialog.
 */
function FullPreview({
  paper,
  head,
  pages,
  children,
  count,
  onClose,
}: {
  paper: Paper;
  head: string;
  pages: number;
  children: ReactNode;
  count: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<Zoom>("fit");
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    const el = area.current;
    if (!el) return;
    const size = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const P = PAPER[paper];
  const pad = 72;
  const scale =
    zoom === "100"
      ? 1
      : zoom === "150"
        ? 1.5
        : zoom === "page"
          ? Math.max(0.2, Math.min((box.w - pad) / (P.w * MM), (box.h - pad) / (P.h * MM)))
          : Math.max(0.2, Math.min(2, (box.w - pad) / (P.w * MM)));
  return (
    <dialog
      ref={ref}
      aria-label={`Print preview, full screen · ${head}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="bg-tk-bg text-tk-ink fixed inset-0 m-0 flex h-dvh max-h-none w-dvw max-w-none flex-col p-0 backdrop:bg-black/60"
    >
      <div className="border-tk-line bg-tk-surface flex flex-wrap items-center gap-2 border-b px-4 py-2">
        <div className="flex min-w-0 flex-1 basis-full flex-col sm:basis-auto">
          <span className="text-ui text-tk-ink font-semibold">Print preview</span>
          <span className={cx("text-cap text-tk-ink-3", NUM)}>
            {head} · {count}
          </span>
        </div>
        <Segments<Zoom> label="Zoom" value={zoom} onChange={setZoom} options={ZOOMS} />
        <Button size="s" icon={<Minimize2Icon {...ICON} className="size-4" />} onClick={onClose}>
          Leave full screen
        </Button>
      </div>
      <div ref={area} className="bg-tk-sunk min-h-0 flex-1 overflow-auto">
        <div
          className="mx-auto flex w-max flex-col items-center gap-6 p-6"
          style={{ ...LIGHT, zoom: scale }}
        >
          <Sheets paper={paper} head={head} pages={pages}>
            {children}
          </Sheets>
        </div>
      </div>
    </dialog>
  );
}
