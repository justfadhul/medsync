import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Tide on libraries (ADR 0525, docs/tide-upgrade/TIDE.md). Ratchets from the 19 Nov 2026 baseline may only fall;
 * the rest hold the safety rules the libraries came with.
 */
const files = (pattern: string, where = "app components") =>
  execSync(`grep -rEl --include='*.tsx' --include='*.ts' '${pattern}' ${where} || true`, {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean)
    .sort();

const outsideLab = (list: string[]) =>
  list.filter((f) => !f.startsWith("app/lab/") && !f.startsWith("app/styleguide/"));

describe("Tide on libraries", () => {
  it("no new native selects (migrate to components/ui/select)", () =>
    expect(outsideLab(files("<select")).length).toBeLessThanOrEqual(114));

  it("no new hand-rolled tablists (use components/ui/tabs)", () =>
    expect(outsideLab(files('role="tablist"')).length).toBeLessThanOrEqual(19));

  it("NumberFlow only through Count, and Count only on reviewed aggregate counts", () => {
    expect(files("@number-flow/react")).toEqual(["components/ui/count.tsx"]);
    // A new user of Count is a clinical-safety review: counts only, never a dose, vital, lab value or price.
    expect(files('from "@/components/ui/count"')).toEqual([
      "app/styleguide/tide-libraries/_components/demo.tsx",
      "components/medsync/stat-card.tsx",
    ]);
  });

  it("one toaster, and the resus desk keeps its own toasts", () => {
    expect(files('from "@/components/ui/sonner"')).toEqual(["app/layout.tsx"]);
    expect(files('from "sonner"', "app/nurse/resus app/doctor")).toEqual([]);
  });

  it("the emergency surfaces never use the drawer (no flick-to-close)", () =>
    expect(files('components/ui/drawer"', "app/emergency components/emergency")).toEqual([]));

  it("Vaul and cmdk stay out (Base UI Drawer and Combobox cover them)", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
      dependencies: Record<string, string>;
    };
    expect(Object.keys(pkg.dependencies)).not.toContain("vaul");
    expect(Object.keys(pkg.dependencies)).not.toContain("cmdk");
  });
});
