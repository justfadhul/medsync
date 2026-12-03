"use client";

import type { ButtonTone } from "./button";
import type { ReactElement, ReactNode } from "react";
import { createContext, useContext, useRef, useState } from "react";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { Drawer } from "@base-ui/react/drawer";
import { Toast } from "@base-ui/react/toast";
import { useMediaQuery } from "@base-ui/react/unstable-use-media-query";
import { CircleAlertIcon, TriangleAlertIcon, XIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button, buttonClass } from "./button";
import { ERROR, FOCUS, ICON, STATE } from "./core";
import { useDensity } from "./root";

/**
 * Set 4 · Interrupting (docs/tether-kit/gate-a-proposal.md). Behaviour from Base UI Dialog, AlertDialog, Toast
 * (D-TK-06, signed 28 Nov 2026: Base UI Toast, not Sonner) and Drawer.
 *
 *   a short task that needs the screen ......... Dialog (centred; `wide` puts sections side by side)
 *   a step that cannot be undone ............... DangerDialog (the safe choice is focused first)
 *   news that needs nothing, or an Undo ........ toast, from `useToast()` (grey only, 4 seconds)
 *   a short task on a phone .................... Sheet (a bottom sheet at phone width; a Dialog everywhere else)
 *
 * Pop-ups are centred: nothing slides in from a side. The phone sheet rises from the bottom only at phone width
 * (plan ruling 1; ADR 0161 keeps the centred dialog on desks). Every pop-up has a title, closes with Escape and
 * returns focus to what opened it. Motion is opacity and a small scale on the expo-out curve, opacity only when
 * motion is reduced.
 */

// ─── shared ─────────────────────────────────────────────────────────────────────────────────────────

const SCRIM = cn(
  "bg-pw-scrim fixed inset-0 z-50",
  "transition-opacity duration-250 ease-expo-out data-[starting-style]:opacity-0 data-[ending-style]:opacity-0",
  "motion-reduce:transition-none",
);

const PANEL = cn(
  "bg-pw-raised text-pw-ink border-pw-line shadow-pw-float font-pw flex flex-col border outline-none",
  "transition-[opacity,scale] duration-250 ease-expo-out",
  "data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0",
  "motion-reduce:transition-opacity motion-reduce:data-[starting-style]:scale-100 motion-reduce:data-[ending-style]:scale-100",
);

const CENTRED = cn(
  "fixed top-1/2 left-1/2 z-50 max-h-[min(85dvh,48rem)] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2",
  "rounded-[20px] in-data-[density=desk]:rounded-[16px]",
);

const TITLE =
  "text-pw-ink text-[1.375rem] leading-tight font-semibold in-data-[density=desk]:text-lg";
const DESCRIPTION =
  "text-pw-ink-2 text-[0.9375rem] leading-snug in-data-[density=desk]:text-[0.8125rem]";
const PAD = "px-6 in-data-[density=desk]:px-5";

/** The round close button in a pop-up's corner. */
const CLOSE = cn(
  "text-pw-ink-2 relative -mt-1 -mr-2 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full",
  "in-data-[density=desk]:size-8 [&_svg]:size-5 in-data-[density=desk]:[&_svg]:size-4",
  FOCUS,
  STATE,
);

/** Footer actions: side by side on a wide screen, the main one last; stacked on a phone, the main one first. */
const ACTIONS = cn(
  "border-pw-line flex flex-col-reverse gap-2 border-t py-4 sm:flex-row sm:items-start sm:justify-end",
  "in-data-[density=desk]:py-3",
  PAD,
);

/**
 * Where focus starts when a Dialog or Sheet opens: the first field in its body, so a form is ready to type into;
 * otherwise Base UI's default (the first control).
 */
const FIRST_FIELD =
  "[data-body] :is(input:not([type=hidden]),textarea,[role=combobox],[contenteditable=true],[role=radio][aria-checked=true],[role=radio])";
function firstField(): HTMLElement | boolean {
  const popups = document.querySelectorAll<HTMLElement>("[data-pw][role=dialog]");
  return popups[popups.length - 1]?.querySelector<HTMLElement>(FIRST_FIELD) ?? true;
}

/** Lets an action inside a pop-up close it without knowing which kind of pop-up it is in. */
const CloseContext = createContext<() => void>(() => {});

/** A button that closes the pop-up it sits in: "Cancel", "Done". Pass `onClick` to act before closing. */
export function CloseButton({
  tone = "outline",
  onClick,
  children,
}: {
  tone?: ButtonTone;
  onClick?: () => void;
  children: ReactNode;
}) {
  const close = useContext(CloseContext);
  return (
    <Button
      tone={tone}
      onClick={() => {
        onClick?.();
        close();
      }}
    >
      {children}
    </Button>
  );
}

interface PopupProps {
  /** What opens it: usually a Button. Leave out when `open` is controlled from elsewhere. */
  trigger?: ReactElement;
  /** Says what the pop-up is for, as a short phrase. Always present: it names the pop-up for screen readers. */
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  /** The footer: a `CloseButton` and the main action. */
  actions?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function useOpen(p: Pick<PopupProps, "open" | "defaultOpen" | "onOpenChange">) {
  const [inner, setInner] = useState(p.defaultOpen ?? false);
  const open = p.open ?? inner;
  const set = (o: boolean) => {
    setInner(o);
    p.onOpenChange?.(o);
  };
  return [open, set] as const;
}

// ─── Dialog ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * A short task that needs the whole screen's attention: centred, with a title, an optional description, a body that
 * scrolls, and the actions at the foot. `wide` (56rem) is for sections side by side; the default (34rem) is for a
 * short form; `workspace` (80rem, a fixed height so nothing jumps as it fills) is for a task with columns of its
 * own, such as Prescribe, whose columns scroll on their own. Escape, the close button or a click on the scrim
 * closes it, unless `dismissible` is false.
 */
export function Dialog({
  wide,
  workspace,
  dismissible = true,
  ...p
}: PopupProps & {
  wide?: boolean;
  /** 80rem wide and a fixed height: the body's child can fill it (`h-full`) and scroll its own columns. */
  workspace?: boolean;
  /** False keeps it open until an action closes it: for a form with unsaved answers. */
  dismissible?: boolean;
}) {
  const density = useDensity();
  const [open, setOpen] = useOpen(p);
  return (
    <BaseDialog.Root
      open={open}
      onOpenChange={(o) => setOpen(o)}
      disablePointerDismissal={!dismissible}
    >
      {p.trigger ? <BaseDialog.Trigger render={p.trigger} /> : null}
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className={SCRIM} />
        <BaseDialog.Popup
          initialFocus={firstField}
          data-pw=""
          data-density={density}
          className={cn(
            PANEL,
            CENTRED,
            workspace
              ? "h-[min(92dvh,56rem)] max-h-[min(92dvh,56rem)] max-w-[80rem]"
              : wide
                ? "max-w-[56rem]"
                : "max-w-[34rem]",
          )}
        >
          <CloseContext.Provider value={() => setOpen(false)}>
            <DialogBody
              {...p}
              body={p.children}
              Title={BaseDialog.Title}
              Description={BaseDialog.Description}
            >
              {dismissible ? (
                <BaseDialog.Close aria-label="Close" className={CLOSE}>
                  <XIcon {...ICON} />
                </BaseDialog.Close>
              ) : null}
            </DialogBody>
          </CloseContext.Provider>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}

/** The inside of a Dialog or Sheet: header, scrolling body, footer. */
function DialogBody({
  title,
  description,
  children: close,
  actions,
  Title,
  Description,
  body,
  wrapBody = (n) => n,
}: Pick<PopupProps, "title" | "description" | "actions"> & {
  children?: ReactNode;
  body?: ReactNode;
  /** The Sheet wraps only its body in Drawer.Content, so a drag on the header closes it. */
  wrapBody?: (body: ReactNode) => ReactNode;
  Title: typeof BaseDialog.Title | typeof Drawer.Title;
  Description: typeof BaseDialog.Description | typeof Drawer.Description;
}) {
  return (
    <>
      <div className={cn("flex items-start gap-4 pt-6 pb-3 in-data-[density=desk]:pt-5", PAD)}>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Title className={TITLE}>{title}</Title>
          {description ? <Description className={DESCRIPTION}>{description}</Description> : null}
        </div>
        {close}
      </div>
      {body
        ? wrapBody(
            <div
              data-body=""
              className={cn(
                "min-h-0 flex-1 overflow-y-auto pb-5 text-[1.0625rem] in-data-[density=desk]:pb-4 in-data-[density=desk]:text-sm",
                PAD,
              )}
            >
              {body}
            </div>,
          )
        : null}
      {actions ? <div className={ACTIONS}>{actions}</div> : null}
    </>
  );
}

// ─── DangerDialog ───────────────────────────────────────────────────────────────────────────────────

/**
 * Before a step that cannot be undone: cancelling a visit, removing a family member. It says what will happen, names
 * the action on its button ("Cancel visit", never "OK" or "Yes"), and focuses the safe choice first. Only Escape or
 * the safe button closes it; a click on the scrim does not. If `onConfirm` returns a promise, the button is busy until
 * it settles; a failure keeps the dialog open and says so.
 */
export function DangerDialog({
  trigger,
  title,
  description,
  confirmLabel,
  cancelLabel = "Go back",
  onConfirm,
  failure = "That did not work. Nothing was changed. Try again.",
  open: openProp,
  defaultOpen,
  onOpenChange,
}: {
  trigger?: ReactElement;
  /** A question that names the step: "Cancel this visit?". */
  title: string;
  /** What will happen, plainly: "The clinic will be told and your place given to someone else." */
  description: ReactNode;
  /** Names the action: "Cancel visit". */
  confirmLabel: string;
  /** The safe choice: "Keep visit". */
  cancelLabel?: string;
  onConfirm: () => void | Promise<void>;
  /** Shown when `onConfirm` throws. */
  failure?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const density = useDensity();
  const [open, setOpen] = useOpen({ open: openProp, defaultOpen, onOpenChange });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const safe = useRef<HTMLButtonElement>(null);
  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(o) => {
        if (busy) return;
        setFailed(false);
        setOpen(o);
      }}
    >
      {trigger ? <AlertDialog.Trigger render={trigger} /> : null}
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={SCRIM} />
        <AlertDialog.Popup
          initialFocus={safe}
          data-pw=""
          data-density={density}
          className={cn(PANEL, CENTRED, "max-w-[28rem]")}
        >
          <div className={cn("flex flex-col gap-3 pt-6 pb-5 in-data-[density=desk]:pt-5", PAD)}>
            <span
              aria-hidden
              className="bg-pw-critical-tint text-pw-critical-text grid size-12 place-items-center rounded-[14px] in-data-[density=desk]:size-10 [&_svg]:size-6 in-data-[density=desk]:[&_svg]:size-5"
            >
              <TriangleAlertIcon {...ICON} />
            </span>
            <AlertDialog.Title className={TITLE}>{title}</AlertDialog.Title>
            <AlertDialog.Description className={DESCRIPTION}>{description}</AlertDialog.Description>
            {failed ? (
              <p role="alert" className={ERROR}>
                <CircleAlertIcon {...ICON} strokeWidth={2.2} className="mt-px size-4 shrink-0" />
                <span>{failure}</span>
              </p>
            ) : null}
          </div>
          <div className={ACTIONS}>
            <AlertDialog.Close
              ref={safe}
              disabled={busy}
              className={buttonClass("outline", undefined, busy)}
            >
              {cancelLabel}
            </AlertDialog.Close>
            <Button
              tone="danger"
              busy={busy}
              busyLabel={`${confirmLabel}: working`}
              onClick={async () => {
                setBusy(true);
                setFailed(false);
                try {
                  await onConfirm();
                  setBusy(false);
                  setOpen(false);
                } catch {
                  setBusy(false);
                  setFailed(true);
                }
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

// ─── Sheet ──────────────────────────────────────────────────────────────────────────────────────────

/**
 * A short task on a phone: rises from the bottom within thumb reach, drags down to close, and keeps its actions
 * above the home bar. At any wider screen it is a centred Dialog, so a desk never gets a sliding panel.
 */
export function Sheet(p: PopupProps) {
  const phone = useMediaQuery("(max-width: 639px)", { defaultMatches: false });
  const density = useDensity();
  const [open, setOpen] = useOpen(p);
  if (!phone) return <Dialog {...p} open={open} onOpenChange={setOpen} />;
  return (
    <Drawer.Root open={open} onOpenChange={(o) => setOpen(o)} swipeDirection="down">
      {p.trigger ? <Drawer.Trigger render={p.trigger} /> : null}
      <Drawer.Portal>
        <Drawer.Backdrop
          className={cn(
            SCRIM,
            "opacity-[calc(1-var(--drawer-swipe-progress,0))] data-[swiping]:transition-none",
          )}
        />
        <Drawer.Viewport className="fixed inset-0 z-50 flex items-end justify-center">
          <Drawer.Popup
            initialFocus={firstField}
            data-pw=""
            data-density={density}
            className={cn(
              "bg-pw-raised text-pw-ink border-pw-line shadow-pw-float font-pw flex w-full flex-col border-t outline-none",
              "max-h-[90dvh] rounded-t-[24px] pb-[env(safe-area-inset-bottom)]",
              "ease-expo-out [transform:translateY(var(--drawer-swipe-movement-y,0px))] transition-transform duration-400",
              "data-[ending-style]:[transform:translateY(100%)] data-[starting-style]:[transform:translateY(100%)]",
              "data-[swiping]:duration-0 motion-reduce:transition-opacity motion-reduce:data-[starting-style]:opacity-0",
            )}
          >
            <span
              aria-hidden
              className="bg-pw-line-strong mx-auto mt-2.5 h-1 w-10 shrink-0 cursor-grab rounded-full"
            />
            <CloseContext.Provider value={() => setOpen(false)}>
              <DialogBody
                {...p}
                body={p.children}
                Title={Drawer.Title}
                Description={Drawer.Description}
                wrapBody={(n) => (
                  <Drawer.Content className="flex min-h-0 flex-1 flex-col">{n}</Drawer.Content>
                )}
              >
                <Drawer.Close aria-label="Close" className={CLOSE}>
                  <XIcon {...ICON} />
                </Drawer.Close>
              </DialogBody>
            </CloseContext.Provider>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

// ─── Toast ──────────────────────────────────────────────────────────────────────────────────────────

/**
 * Wrap the app (or a surface) once. Toasts stack at the foot of the screen (centred on a phone, at the right on a
 * wide screen), at most three, each for four seconds (six with an Undo); a pointer or focus on the stack holds and
 * spreads them. Swipe one down or right to dismiss it.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <Toast.Provider timeout={4000} limit={3}>
      {children}
      <Toaster />
    </Toast.Provider>
  );
}

/**
 * `toast.show({ title, description?, undo? })`: news that needs nothing back ("Visit booked"), or a step that can
 * be taken back ("Visit cancelled · Undo"). Grey only: a toast never carries a status colour; a problem that needs
 * action is not a toast.
 */
export function useToast() {
  const m = Toast.useToastManager();
  return {
    show({
      title,
      description,
      undo,
      actionLabel = "Undo",
    }: {
      title: ReactNode;
      description?: ReactNode;
      /** Takes the step back; adds the action and gives the toast six seconds. */
      undo?: () => void;
      actionLabel?: string;
    }) {
      const id: string = m.add({
        title,
        description,
        timeout: undo ? 6000 : 4000,
        actionProps: undo
          ? {
              children: actionLabel,
              onClick: () => {
                undo();
                m.close(id);
              },
            }
          : undefined,
      });
      return id;
    },
    close: m.close,
  };
}

function Toaster() {
  const { toasts } = Toast.useToastManager();
  const density = useDensity();
  return (
    <Toast.Portal>
      <Toast.Viewport
        data-pw=""
        data-density={density}
        className="font-pw fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[60] mx-auto w-auto max-w-[24rem] sm:right-6 sm:bottom-6 sm:left-auto sm:mx-0 sm:w-[22rem]"
      >
        {toasts.map((t) => (
          <Toast.Root
            key={t.id}
            toast={t}
            swipeDirection={["down", "right"]}
            className={cn(
              "bg-pw-band text-pw-on-band shadow-pw-float absolute right-0 bottom-0 left-0 rounded-[16px] select-none",
              "[--gap:0.625rem] [--peek:0.625rem] [--scale:calc(max(0,1-(var(--toast-index)*0.06)))]",
              "[--height:var(--toast-frontmost-height,var(--toast-height))] [--shrink:calc(1-var(--scale))]",
              "[--offset-y:calc(var(--toast-offset-y)*-1+calc(var(--toast-index)*var(--gap)*-1)+var(--toast-swipe-movement-y))]",
              "z-[calc(1000-var(--toast-index))] h-[var(--height)] origin-bottom",
              "[transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)-(var(--toast-index)*var(--peek))-(var(--shrink)*var(--height))))_scale(var(--scale))]",
              "data-[expanded]:h-[var(--toast-height)] data-[expanded]:[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--offset-y))]",
              "data-[ending-style]:opacity-0 data-[limited]:opacity-0 data-[starting-style]:[transform:translateY(150%)]",
              "[&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:[transform:translateY(150%)]",
              "data-[ending-style]:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]",
              "data-[ending-style]:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]",
              "after:absolute after:top-full after:left-0 after:h-[calc(var(--gap)+1px)] after:w-full after:content-['']",
              "[transition:transform_400ms_cubic-bezier(0.16,1,0.3,1),opacity_400ms,height_150ms] data-[swiping]:[transition:none]",
              "motion-reduce:[transition:opacity_150ms]",
            )}
          >
            <Toast.Content className="flex items-center gap-3 overflow-hidden py-3 pr-2 pl-4 in-data-[density=desk]:py-2.5">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <Toast.Title className="text-pw-on-band m-0 text-[0.9375rem] leading-snug font-semibold in-data-[density=desk]:text-[0.8125rem]" />
                <Toast.Description className="text-pw-on-band-2 m-0 text-[0.875rem] leading-snug in-data-[density=desk]:text-xs" />
              </div>
              <Toast.Action className="text-pw-on-band-accent focus-visible:outline-pw-on-band-accent relative shrink-0 cursor-pointer rounded-full px-3 py-2 text-[0.9375rem] font-semibold outline-none after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:bg-current after:opacity-0 hover:after:opacity-[0.12] focus-visible:outline-2 in-data-[density=desk]:text-[0.8125rem]" />
              <Toast.Close
                aria-label="Dismiss"
                className="text-pw-on-band-2 focus-visible:outline-pw-on-band-accent relative grid size-9 shrink-0 cursor-pointer place-items-center rounded-full outline-none after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:bg-current after:opacity-0 hover:after:opacity-[0.12] focus-visible:outline-2 [&_svg]:size-4"
              >
                <XIcon {...ICON} />
              </Toast.Close>
            </Toast.Content>
          </Toast.Root>
        ))}
      </Toast.Viewport>
    </Toast.Portal>
  );
}
