"use client";

// GEN-03: the one way to confirm a destructive or irreversible action. shadcn's AlertDialogAction
// closes the dialog on click, before the request finishes; this keeps it open, disables both
// buttons while onConfirm runs, closes on success and stays open on failure.
// Two modes: pass `trigger` (uncontrolled, the dialog owns its open state), or `open` and
// `onOpenChange` (controlled, for example to open it from a DropdownMenuItem).

import * as React from "react";
import { Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type ConfirmDialogProps = {
  title: React.ReactNode;
  description: React.ReactNode;
  confirmLabel: React.ReactNode;
  /**
   * Runs on confirm. Resolve to close the dialog. On failure, throw or reject AND show the error
   * to the user yourself (for example toast.error): the dialog only stays open so they can retry.
   */
  onConfirm: () => void | Promise<void>;
  cancelLabel?: React.ReactNode;
  variant?: "destructive" | "default";
  trigger?: React.ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  onConfirm,
  cancelLabel,
  variant = "destructive",
  trigger,
  open,
  onOpenChange,
}: ConfirmDialogProps) {
  const t = useTranslations("ConfirmDialog");
  // One internal state; when `open` is provided it wins (controlled mode).
  const [internalOpen, setInternalOpen] = React.useState(false);
  const isOpen = open ?? internalOpen;
  const [pending, setPending] = React.useState(false);
  // State updates are not immediate, so a fast second click would still see pending === false.
  const pendingRef = React.useRef(false);

  function setOpen(next: boolean) {
    // While onConfirm runs, Escape and the cancel button must not close the dialog.
    if (!next && pendingRef.current) return;
    setInternalOpen(next);
    onOpenChange?.(next);
  }

  async function handleConfirm(event: React.MouseEvent<HTMLButtonElement>) {
    // Stop Radix from closing the dialog before onConfirm has finished.
    event.preventDefault();
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    let succeeded = false;
    try {
      await onConfirm();
      succeeded = true;
    } catch (error) {
      // Not rethrown: in an event handler that becomes an unhandled rejection. onConfirm has
      // already shown the error to the user; logging keeps it visible to developers.
      console.error("ConfirmDialog: onConfirm failed", error);
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
    if (succeeded) setOpen(false);
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={setOpen}>
      {trigger ? <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger> : null}
      <AlertDialogContent
        onEscapeKeyDown={(event) => {
          if (pendingRef.current) event.preventDefault();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {/* The spinner is aria-hidden; this tells screen reader users that the action runs. */}
          <span role="status" className="sr-only">
            {pending ? t("working") : null}
          </span>
          <AlertDialogCancel disabled={pending}>{cancelLabel ?? t("back")}</AlertDialogCancel>
          <AlertDialogAction
            variant={variant}
            disabled={pending}
            aria-busy={pending ? "true" : undefined}
            onClick={handleConfirm}
          >
            {pending ? (
              <Loader2Icon
                data-icon="inline-start"
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
              />
            ) : null}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
