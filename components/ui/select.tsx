"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import { CheckIcon, ChevronDownIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Tide select on Base UI (docs/tide-upgrade/TIDE.md). Replaces native `<select>`: keyboard, typeahead and a
 * hidden input (`name` on `Select`) so the value still submits with a form. Skinned by tokens, so it renders
 * Tide under `data-ds="tide"` and Chroma elsewhere.
 */
const Select = SelectPrimitive.Root;

function SelectTrigger({ className, children, ...props }: SelectPrimitive.Trigger.Props) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      className={cn(
        "border-input bg-card text-foreground text-body-s shadow-control flex h-[34px] w-full min-w-0 items-center gap-2 rounded-md border px-2.5 text-left outline-none",
        "ease-expo-out transition-[border-color,box-shadow] duration-150",
        "focus-visible:border-ring focus-visible:shadow-[0_0_0_3px_var(--teal-tint),0_0_0_1px_var(--ring)]",
        "data-[popup-open]:border-ring data-[placeholder]:text-ink-400",
        "data-[disabled]:bg-muted data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon className="text-muted-foreground ml-auto shrink-0">
        <ChevronDownIcon className="size-4" strokeWidth={1.75} aria-hidden />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
  return (
    <SelectPrimitive.Value
      data-slot="select-value"
      className={cn("min-w-0 flex-1 truncate", className)}
      {...props}
    />
  );
}

function SelectContent({
  className,
  children,
  sideOffset = 6,
  ...props
}: SelectPrimitive.Popup.Props & { sideOffset?: number }) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        sideOffset={sideOffset}
        alignItemWithTrigger={false}
        className="isolate z-50 outline-none"
      >
        <SelectPrimitive.Popup
          data-slot="select-content"
          className={cn(
            "bg-popover text-popover-foreground shadow-popover max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto rounded-lg p-1 outline-none",
            "ease-expo-out origin-(--transform-origin) transition-[opacity,transform] duration-150",
            "data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0",
            "data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0",
            "motion-reduce:data-[ending-style]:scale-100 motion-reduce:data-[starting-style]:scale-100",
            className,
          )}
          {...props}
        >
          <SelectPrimitive.List>{children}</SelectPrimitive.List>
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
}

function SelectItem({ className, children, ...props }: SelectPrimitive.Item.Props) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "text-body-s text-foreground flex min-h-9 cursor-default items-center gap-2 rounded-md px-2.5 py-1.5 outline-none select-none",
        "data-[highlighted]:bg-muted data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      <SelectPrimitive.ItemText className="min-w-0 flex-1">{children}</SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator className="text-primary shrink-0">
        <CheckIcon className="size-4" strokeWidth={1.75} aria-hidden />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}

function SelectGroupLabel({ className, ...props }: SelectPrimitive.GroupLabel.Props) {
  return (
    <SelectPrimitive.GroupLabel
      data-slot="select-group-label"
      className={cn("text-overline text-muted-foreground px-2.5 pt-2 pb-1", className)}
      {...props}
    />
  );
}

const SelectGroup = SelectPrimitive.Group;

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectTrigger,
  SelectValue,
};
