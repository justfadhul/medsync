/**
 * National flags for the PhoneField's country codes (owner comment, 28 Nov 2026). Drawn as small SVGs rather than
 * emoji, because emoji flags show as two letters ("UG") on Windows. A flag's colours are the nation's, not the
 * kit's: this is the one file the tokens-only rule exempts (tests/design/tether-kit.test.ts), and its red is a
 * flag's red, never a state. Simplified to read at 20 px; always decorative, next to the country's name or code.
 */
import type { ReactNode } from "react";

/** A five-pointed star centred on (cx, cy), outer radius r. */
function star(cx: number, cy: number, r: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.4;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
}

const stripes = (rows: [string, number, number][]) =>
  rows.map(([fill, y, h]) => <rect key={`${y}`} x="0" y={y} width="30" height={h} fill={fill} />);

const DRAW: Record<string, ReactNode> = {
  // Uganda: black, yellow and red, twice, with the crested crane in a white disc.
  UG: (
    <>
      {stripes([
        ["#000000", 0, 3.34],
        ["#FCDC04", 3.33, 3.34],
        ["#D90000", 6.66, 3.34],
        ["#000000", 10, 3.34],
        ["#FCDC04", 13.33, 3.34],
        ["#D90000", 16.66, 3.34],
      ])}
      <circle cx="15" cy="10" r="4.4" fill="#FFFFFF" />
      <ellipse cx="15.3" cy="10.9" rx="1.4" ry="2.1" fill="#9CA3AF" />
      <circle cx="14.4" cy="7.9" r="0.75" fill="#000000" />
      <circle cx="14.1" cy="7.1" r="0.5" fill="#D90000" />
      <path d="M15 12.8 L14.6 14.4 M15.8 12.8 L16.1 14.4" stroke="#000000" strokeWidth="0.35" />
    </>
  ),
  // Kenya: black, red and green with white edges, and the Maasai shield.
  KE: (
    <>
      {stripes([
        ["#000000", 0, 6],
        ["#FFFFFF", 6, 1.2],
        ["#BB0000", 7.2, 5.6],
        ["#FFFFFF", 12.8, 1.2],
        ["#006600", 14, 6],
      ])}
      <ellipse cx="15" cy="10" rx="2.8" ry="6.8" fill="#000000" />
      <ellipse cx="15" cy="10" rx="1.6" ry="5.8" fill="#BB0000" />
      <ellipse cx="15" cy="10" rx="0.45" ry="2.6" fill="#FFFFFF" />
    </>
  ),
  // Tanzania: green and blue, split by a black band edged in yellow.
  TZ: (
    <>
      <polygon points="0,0 30,0 0,20" fill="#1EB53A" />
      <polygon points="30,0 30,20 0,20" fill="#00A3DD" />
      <line x1="0" y1="20" x2="30" y2="0" stroke="#FCD116" strokeWidth="7.5" />
      <line x1="0" y1="20" x2="30" y2="0" stroke="#000000" strokeWidth="5" />
    </>
  ),
  // Rwanda: blue, yellow and green, with the sun at the top right.
  RW: (
    <>
      {stripes([
        ["#00A1DE", 0, 10],
        ["#FAD201", 10, 5],
        ["#20603D", 15, 5],
      ])}
      <circle cx="24.5" cy="5" r="1.6" fill="#E5BE01" />
      <circle
        cx="24.5"
        cy="5"
        r="2.7"
        fill="none"
        stroke="#E5BE01"
        strokeWidth="1.1"
        strokeDasharray="0.75 0.6"
      />
    </>
  ),
  // South Sudan: black, red and green with white edges, a blue triangle and a gold star.
  SS: (
    <>
      {stripes([
        ["#000000", 0, 6],
        ["#FFFFFF", 6, 1.2],
        ["#DA121A", 7.2, 5.6],
        ["#FFFFFF", 12.8, 1.2],
        ["#078930", 14, 6],
      ])}
      <polygon points="0,0 13,10 0,20" fill="#0F47AF" />
      <polygon points={star(4.4, 10.3, 2.6)} fill="#FCDD09" />
    </>
  ),
  // DR Congo: sky blue, a red band edged in yellow, and a yellow star.
  CD: (
    <>
      <rect x="0" y="0" width="30" height="20" fill="#007FFF" />
      <line x1="0" y1="20" x2="30" y2="0" stroke="#F7D618" strokeWidth="7" />
      <line x1="0" y1="20" x2="30" y2="0" stroke="#CE1021" strokeWidth="5" />
      <polygon points={star(5.2, 4.6, 3)} fill="#F7D618" />
    </>
  ),
};

/** A small flag, 3:2, with a hairline so white parts keep their edge. Hidden from screen readers. */
export function Flag({ country, className }: { country: string; className?: string }) {
  const art = DRAW[country];
  if (!art) return null;
  return (
    <svg
      viewBox="0 0 30 20"
      aria-hidden
      className={className}
      style={{ borderRadius: 3, boxShadow: "0 0 0 1px var(--pw-line)" }}
    >
      {art}
    </svg>
  );
}
