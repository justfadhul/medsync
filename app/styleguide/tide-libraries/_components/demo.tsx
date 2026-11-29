"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Count } from "@/components/ui/count";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";

const WARDS = ["Ward 4 · Medical", "Ward 5 · Surgical", "Emergency unit", "Paediatrics"];

/** One card per library part, each used the way a screen would use it. */
export function LibrariesDemo() {
  const [waiting, setWaiting] = useState(12);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="bg-card shadow-card flex flex-col gap-3 rounded-xl p-5">
        <h2 className="text-heading-m text-foreground">Select</h2>
        <Select name="ward" defaultValue={WARDS[0]}>
          <SelectTrigger aria-label="Admit to">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {WARDS.map((w) => (
              <SelectItem key={w} value={w}>
                {w}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </section>

      <section className="bg-card shadow-card flex flex-col gap-3 rounded-xl p-5">
        <h2 className="text-heading-m text-foreground">Tabs</h2>
        <Tabs defaultValue="waiting">
          <TabsList aria-label="Queue">
            <TabsTab value="waiting">Waiting 12</TabsTab>
            <TabsTab value="doctor">With doctor 5</TabsTab>
            <TabsTab value="done">Done today 31</TabsTab>
          </TabsList>
          <TabsPanel value="waiting" className="text-body-s text-muted-foreground">
            Triaged and waiting to be called.
          </TabsPanel>
          <TabsPanel value="doctor" className="text-body-s text-muted-foreground">
            In a consultation room.
          </TabsPanel>
          <TabsPanel value="done" className="text-body-s text-muted-foreground">
            Visits closed since 00:00.
          </TabsPanel>
        </Tabs>
      </section>

      <section className="bg-card shadow-card flex flex-col gap-3 rounded-xl p-5">
        <h2 className="text-heading-m text-foreground">Toasts (Sonner)</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => toast("Observations saved")}>
            Saved
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              toast("Removed from the queue", {
                action: { label: "Undo", onClick: () => toast("Back in the queue") },
              })
            }
          >
            With Undo
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              toast.promise(new Promise((r) => setTimeout(r, 1500)), {
                loading: "Sending to pharmacy…",
                success: "Sent to pharmacy",
                error: "Couldn't send. Try again.",
              })
            }
          >
            Send
          </Button>
        </div>
      </section>

      <section className="bg-card shadow-card flex flex-col gap-3 rounded-xl p-5">
        <h2 className="text-heading-m text-foreground">Count (NumberFlow)</h2>
        <p className="text-body-s text-muted-foreground">
          Waiting at triage:{" "}
          <span className="text-foreground text-heading-m">
            <Count value={waiting} />
          </span>
        </p>
        <Button variant="secondary" onClick={() => setWaiting((n) => Math.max(0, n - 1))}>
          Call next patient
        </Button>
      </section>

      <section className="bg-card shadow-card flex flex-col gap-3 rounded-xl p-5">
        <h2 className="text-heading-m text-foreground">Drawer (phone width only)</h2>
        <Drawer>
          <DrawerTrigger render={<Button variant="secondary" />}>Filters</DrawerTrigger>
          <DrawerContent>
            <DrawerTitle>Filter visits</DrawerTitle>
            <DrawerDescription>Drag the handle down or flick to close.</DrawerDescription>
            <DrawerClose render={<Button className="mt-4" />}>Show 3 visits</DrawerClose>
          </DrawerContent>
        </Drawer>
      </section>
    </div>
  );
}
