"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";

import { cn } from "@/lib/utils";

/**
 * Tide segmented tabs on Base UI (docs/tide-upgrade/TIDE.md): pills on a sunken track, the selected one carries
 * the segment fill (lagoon under Tide, `app/tide-libraries.css`). Arrow keys move between tabs; counts stay in
 * ink, never coloured.
 */
function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex flex-col gap-3", className)}
      {...props}
    />
  );
}

function TabsList({ className, children, ...props }: TabsPrimitive.List.Props) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "bg-muted relative inline-flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-full p-1",
        className,
      )}
      {...props}
    >
      <TabsPrimitive.Indicator
        data-slot="tabs-indicator"
        className={cn(
          "absolute top-1 bottom-1 left-0 rounded-full bg-(--seg-fill)",
          "w-(--active-tab-width) translate-x-(--active-tab-left)",
          "ease-expo-out transition-[translate,width] duration-250 motion-reduce:transition-none",
        )}
      />
      {children}
    </TabsPrimitive.List>
  );
}

function TabsTab({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-tab"
      className={cn(
        "text-body-s text-muted-foreground relative z-[1] inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 font-semibold whitespace-nowrap outline-none",
        "ease-expo-out transition-colors duration-150",
        "hover:text-foreground data-[selected]:text-(--seg-on)",
        "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
        "data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

function TabsPanel({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-panel"
      className={cn("outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsPanel, TabsTab };
