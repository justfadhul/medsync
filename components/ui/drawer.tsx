"use client";

import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";

import { cn } from "@/lib/utils";

/**
 * Bottom sheet on Base UI's Drawer: drag the handle, flick down to close, focus trapped and returned.
 * Phone width only (ADR 0341, ADR 0525). Desks use the centred `EditorDialog` (ADR 0161): never open this
 * from a desk layout, and never for the emergency sheet, which must not close on a flick.
 */
function Drawer(props: DrawerPrimitive.Root.Props) {
  return <DrawerPrimitive.Root data-slot="drawer" swipeDirection="down" {...props} />;
}

const DrawerTrigger = DrawerPrimitive.Trigger;
const DrawerClose = DrawerPrimitive.Close;

function DrawerContent({ className, children, ...props }: DrawerPrimitive.Popup.Props) {
  return (
    <DrawerPrimitive.Portal>
      <DrawerPrimitive.Backdrop
        data-slot="drawer-backdrop"
        className={cn(
          "bg-ink-950/30 fixed inset-0 z-50 opacity-[calc(1-var(--drawer-swipe-progress,0))] dark:bg-black/60",
          "ease-expo-out transition-opacity duration-400 data-[swiping]:duration-0",
          "data-[ending-style]:opacity-0 data-[starting-style]:opacity-0",
        )}
      />
      <DrawerPrimitive.Viewport className="fixed inset-0 z-50 flex items-end justify-center">
        <DrawerPrimitive.Popup
          data-slot="drawer-content"
          className={cn(
            "bg-popover text-popover-foreground shadow-popover relative flex max-h-[85svh] w-full max-w-[640px] flex-col overflow-y-auto rounded-t-[28px] px-5 pt-2 pb-[max(20px,env(safe-area-inset-bottom))] outline-none",
            "[transform:translateY(var(--drawer-swipe-movement-y,0px))]",
            "ease-expo-out transition-[transform,opacity] duration-400 data-[swiping]:duration-0",
            "data-[ending-style]:[transform:translateY(100%)] data-[starting-style]:[transform:translateY(100%)]",
            "motion-reduce:data-[ending-style]:[transform:none] motion-reduce:data-[starting-style]:[transform:none]",
            "motion-reduce:data-[ending-style]:opacity-0 motion-reduce:data-[starting-style]:opacity-0",
            className,
          )}
          {...props}
        >
          <div
            aria-hidden
            className="bg-border mx-auto mt-1 mb-3 h-1.5 w-11 shrink-0 rounded-full"
          />
          {children}
        </DrawerPrimitive.Popup>
      </DrawerPrimitive.Viewport>
    </DrawerPrimitive.Portal>
  );
}

function DrawerTitle({ className, ...props }: DrawerPrimitive.Title.Props) {
  return (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      className={cn("text-heading-m text-foreground", className)}
      {...props}
    />
  );
}

function DrawerDescription({ className, ...props }: DrawerPrimitive.Description.Props) {
  return (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      className={cn("text-body-s text-muted-foreground", className)}
      {...props}
    />
  );
}

export { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerTitle, DrawerTrigger };
