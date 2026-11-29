import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TideScope } from "@/components/medsync/tide-scope";
import { LibrariesDemo } from "./_components/demo";

/**
 * Development fixture (ADR 0525): the library-backed Tide parts (Select, Tabs, Drawer, Sonner, Count) live,
 * for screenshots, keyboard checks and axe. Off unless MEDSYNC_FIXTURES=1; no database, no patient data.
 * The clickable design reference is docs/tide-upgrade/prototype.html.
 */
export const metadata: Metadata = { title: "Tide libraries", robots: { index: false } };

export default function Page() {
  if (process.env.MEDSYNC_FIXTURES !== "1") notFound();
  return (
    <TideScope group="public" force>
      <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-6 px-4 py-8 md:px-8">
        <p className="text-caption text-muted-foreground">
          Fixture. Illustrative, no real patients.
        </p>
        <h1 className="font-display text-display-s text-foreground">Tide on libraries</h1>
        <LibrariesDemo />
      </main>
    </TideScope>
  );
}
