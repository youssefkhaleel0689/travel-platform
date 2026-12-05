"use client";

// Developer-only UI showcase (interactive parts). Hard-coded English text is allowed ONLY
// in this showcase; real pages must use next-intl messages.

import { useState } from "react";
import { toast } from "sonner";
import { InfoIcon, MoreHorizontalIcon, Trash2Icon } from "lucide-react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function ToastDemo() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        variant="outline"
        onClick={() => toast.success("Booking confirmed", { description: "CAI → RUH, 12 Dec" })}
      >
        Success toast
      </Button>
      <Button
        variant="outline"
        onClick={() => toast.error("Payment failed", { description: "Your card was declined." })}
      >
        Error toast
      </Button>
      <Button variant="outline" onClick={() => toast("Seat selection saved")}>
        Plain toast
      </Button>
    </div>
  );
}

export function OverlaysDemo() {
  const [menuConfirmOpen, setMenuConfirmOpen] = useState(false);
  const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline">Open dialog</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Passenger details</DialogTitle>
            <DialogDescription>
              Check the name matches the passport exactly before you continue.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter showCloseButton>
            <Button variant="brand">Continue</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Trigger mode: succeeds after 1.5 s and closes. */}
      <ConfirmDialog
        trigger={
          <Button variant="destructive">
            <Trash2Icon data-icon="inline-start" />
            Cancel booking
          </Button>
        }
        title="Cancel booking?"
        description="This cancels booking TP-48213. Refunds follow the fare rules and can take up to 14 days."
        cancelLabel="Keep booking"
        confirmLabel="Cancel booking"
        onConfirm={async () => {
          await wait(1500);
          toast.success("Booking cancelled");
        }}
      />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">
            Booking actions
            <MoreHorizontalIcon data-icon="inline-end" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuLabel>TP-48213</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem>View itinerary</DropdownMenuItem>
          <DropdownMenuItem>Download receipt</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setMenuConfirmOpen(true)}>
            Cancel booking
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Controlled mode, opened from the menu item: fails after 1.5 s and stays open. */}
      <ConfirmDialog
        open={menuConfirmOpen}
        onOpenChange={setMenuConfirmOpen}
        title="Cancel booking?"
        description="This cancels booking TP-48213. Refunds follow the fare rules and can take up to 14 days."
        cancelLabel="Keep booking"
        confirmLabel="Cancel booking"
        onConfirm={async () => {
          await wait(1500);
          toast.error("Cancellation failed", {
            description: "The dialog stays open so you can try again.",
          });
          throw new Error("Showcase: simulated cancellation failure");
        }}
      />

      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Fare rules">
            <InfoIcon />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Fare rules: non-refundable after 24 hours</TooltipContent>
      </Tooltip>
    </div>
  );
}
