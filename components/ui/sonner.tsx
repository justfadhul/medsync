"use client";

import type { ToasterProps } from "sonner";
import { Toaster as Sonner } from "sonner";

/**
 * The one toaster (app/layout.tsx), Sonner skinned to Tide: a navy band, 14px radius, bottom centre, clear of
 * the phone's bottom pill. Toasts stack three deep, fan out on hover or focus (the timer pauses), swipe down to
 * dismiss, and Alt+T reaches them. Grey and navy only: never red, amber or green, and never a clinical alert
 * (a critical result or an interaction is a blocking dialog or an inline banner). The resus desk keeps its own.
 */
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="bottom-center"
      offset={32}
      mobileOffset={{ bottom: 112 }}
      visibleToasts={3}
      gap={10}
      duration={4000}
      hotkey={["altKey", "KeyT"]}
      containerAriaLabel="Notifications"
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "bg-pw-band text-pw-on-band shadow-pw-float flex w-full items-center gap-3 rounded-[14px] px-4 py-3 text-[15px] font-semibold",
          title: "min-w-0 flex-1",
          description: "text-pw-on-band-2 text-[13px] font-normal",
          actionButton:
            "text-pw-on-band-accent focus-visible:outline-pw-on-band-accent min-h-11 shrink-0 rounded-full px-2 font-semibold focus-visible:outline-2",
          cancelButton: "text-pw-on-band-2 min-h-11 shrink-0 rounded-full px-2 font-semibold",
          icon: "text-pw-on-band-accent shrink-0",
        },
      }}
      {...props}
    />
  );
}
