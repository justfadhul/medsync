/* The pharmacy desk's one store, as the ward desk has (`ward-store.ts`): the pages read it and change it. */
import type { Page, PharmState, Role } from "./pharmacy-data";
import { createContext, useContext } from "react";

export interface PharmDesk {
  s: PharmState;
  mut: (fn: (d: PharmState) => void) => void;
  say: (text: string) => void;
  /** Go to a page, and to one of its views when named. */
  go: (page: Page, view?: string) => void;
  /** The view each page is showing, so Today can send someone straight to the right tab. */
  view: (page: Page, first: string) => string;
  setView: (page: Page, view: string) => void;
  role: Role;
  me: string;
  inCharge: boolean;
}

export const PharmContext = createContext<PharmDesk | null>(null);
export function usePharm(): PharmDesk {
  const d = useContext(PharmContext);
  if (!d) throw new Error("The pharmacy desk is not mounted");
  return d;
}

/** Why an in-charge-only action is off for everyone else. */
export const IN_CHARGE_ONLY = "Only the in-charge does this. Change who is signed in under Demo.";
