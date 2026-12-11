"use client";

// ITN-05 … ITN-14: the days of an itinerary as a vertical timeline (DESIGN.md: a thin line,
// small dots). Each day shows its date (derived from the start date and its position), city,
// notes, activities with images, budget entries and, when totals are loaded, its total.
// `editable` adds the owner's controls; the public view shows the same timeline read-only.

import { useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ClockIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { deleteActivity, deleteBudgetEntry, deleteDay, reorderDay } from "../lib/queries";
import { MediaUploadField } from "@/features/shared/media/media-upload-field";
import { MAX_ACTIVITY_IMAGES, type Activity, type BudgetEntry, type ItineraryDay } from "../lib/types";
import { ActivityImageList, toUploadedMedia } from "./activity-images";
import { DateText, Money } from "./bits";
import { DayBookings } from "./booking-links";
import { ActivityFormDialog, BudgetEntryFormDialog } from "./cost-forms";
import { DayFormDialog } from "./day-forms";
import { DataLabel } from "./page-shell";
import { useFailureToast, usePlanner } from "./planner-context";

type DayTimelineProps = {
  days: ItineraryDay[];
  cityName: (id: string) => string;
  editable: boolean;
  /** Each day's converted total, when the budget summary is loaded (ITN-16). */
  dayTotals?: { currency: string; byDay: Map<string, string> };
};

export function DayTimeline({ days, cityName, editable, dayTotals }: DayTimelineProps) {
  const t = useTranslations("Itineraries.planner");

  return (
    <ol className="flex flex-col" aria-label={t("daysLabel")}>
      {days.map((day, index) => (
        <li key={day.id} className="relative flex gap-5 pb-10 last:pb-0">
          {/* The timeline: a thin line between small dots. */}
          <div aria-hidden="true" className="relative flex w-3 shrink-0 justify-center">
            <span className="mt-2 size-2.5 rounded-full bg-foreground" />
            {index < days.length - 1 ? (
              <span className="absolute top-6 -bottom-8 w-px bg-border" />
            ) : null}
          </div>
          <DayCard
            day={day}
            index={index}
            count={days.length}
            cityName={cityName}
            editable={editable}
            total={dayTotals?.byDay.get(day.id)}
            totalCurrency={dayTotals?.currency}
          />
        </li>
      ))}
    </ol>
  );
}

type DayCardProps = {
  day: ItineraryDay;
  index: number;
  count: number;
  cityName: (id: string) => string;
  editable: boolean;
  total?: string;
  totalCurrency?: string;
};

function DayCard({ day, index, count, cityName, editable, total, totalCurrency }: DayCardProps) {
  const t = useTranslations("Itineraries.planner");

  return (
    <article
      aria-labelledby={`day-${day.id}`}
      className="flex min-w-0 flex-1 flex-col gap-5 rounded-xl border border-border p-5"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <DataLabel>
            {t("dayNumber", { number: day.dayNumber })} · <DateText date={day.date} />
          </DataLabel>
          <h3 id={`day-${day.id}`} className="text-xl font-semibold tracking-tight">
            {cityName(day.city)}
          </h3>
        </div>
        <div className="flex items-center gap-3">
          {total !== undefined && totalCurrency ? (
            <p className="text-end text-sm">
              <span className="block text-xs text-muted-foreground">{t("dayTotal")}</span>
              <Money amount={total} currency={totalCurrency} className="font-medium" />
            </p>
          ) : null}
          {editable ? <DayActions day={day} index={index} count={count} cityName={cityName} /> : null}
        </div>
      </header>

      {day.notes ? (
        <p className="text-sm whitespace-pre-line text-muted-foreground">
          <bdi>{day.notes}</bdi>
        </p>
      ) : null}

      <section aria-label={t("activitiesTitle")} className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <DataLabel>{t("activitiesTitle")}</DataLabel>
          {editable ? (
            <ActivityFormDialog
              dayId={day.id}
              dayNumber={day.dayNumber}
              trigger={
                <Button variant="ghost" size="sm">
                  <PlusIcon data-icon="inline-start" />
                  {t("addActivity")}
                </Button>
              }
            />
          ) : null}
        </div>
        {day.activities.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noActivities")}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {day.activities.map((activity) => (
              <ActivityRow key={activity.id} activity={activity} dayId={day.id} dayNumber={day.dayNumber} editable={editable} />
            ))}
          </ul>
        )}
      </section>

      <section aria-label={t("budgetTitle")} className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <DataLabel>{t("budgetTitle")}</DataLabel>
          {editable ? (
            <BudgetEntryFormDialog
              dayId={day.id}
              dayNumber={day.dayNumber}
              trigger={
                <Button variant="ghost" size="sm">
                  <PlusIcon data-icon="inline-start" />
                  {t("addCost")}
                </Button>
              }
            />
          ) : null}
        </div>
        {day.budgetEntries.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noCosts")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
            {day.budgetEntries.map((entry) => (
              <BudgetRow key={entry.id} entry={entry} dayId={day.id} dayNumber={day.dayNumber} editable={editable} />
            ))}
          </ul>
        )}
      </section>

      {/* ITN-27: the owner's linked bookings. The public view has none (the API leaves them out). */}
      {editable ? <DayBookings day={day} /> : null}
    </article>
  );
}

function DayActions({
  day,
  index,
  count,
  cityName,
}: {
  day: ItineraryDay;
  index: number;
  count: number;
  cityName: (id: string) => string;
}) {
  const t = useTranslations("Itineraries.planner");
  const { itinerary, apply } = usePlanner();
  const fail = useFailureToast();
  const [moving, setMoving] = useState(false);

  async function move(offset: -1 | 1) {
    setMoving(true);
    try {
      apply(await reorderDay(itinerary.id, day.id, index + 1 + offset));
      toast.success(t("moved", { number: index + 1 + offset }));
    } catch (error) {
      fail(t("moveFailed"), error);
    } finally {
      setMoving(false);
    }
  }

  async function remove() {
    try {
      apply(await deleteDay(itinerary.id, day.id));
      toast.success(t("dayDeleted"));
    } catch (error) {
      fail(t("dayDeleteFailed"), error);
      throw error;
    }
  }

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={moving || index === 0}
        onClick={() => move(-1)}
        aria-label={t("moveUp", { number: day.dayNumber })}
      >
        <ArrowUpIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={moving || index === count - 1}
        onClick={() => move(1)}
        aria-label={t("moveDown", { number: day.dayNumber })}
      >
        <ArrowDownIcon />
      </Button>
      <DayFormDialog
        day={day}
        trigger={
          <Button variant="ghost" size="icon-sm" aria-label={t("editDay", { number: day.dayNumber })}>
            <PencilIcon />
          </Button>
        }
      />
      <ConfirmDialog
        title={t("deleteDayTitle", { number: day.dayNumber })}
        description={t("deleteDayDescription", { city: cityName(day.city) })}
        confirmLabel={t("deleteDay")}
        onConfirm={remove}
        trigger={
          <Button variant="ghost" size="icon-sm" aria-label={t("deleteDayLabel", { number: day.dayNumber })}>
            <Trash2Icon />
          </Button>
        }
      />
    </div>
  );
}

function ActivityRow({
  activity,
  dayId,
  dayNumber,
  editable,
}: {
  activity: Activity;
  dayId: string;
  dayNumber: number;
  editable: boolean;
}) {
  const hasCost = activity.cost !== null && activity.currency !== null && Number(activity.cost) > 0;

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {activity.time ? (
              <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                <ClockIcon aria-hidden="true" className="size-3.5" />
                <time dir="ltr" className="font-mono tabular-nums">
                  {activity.time}
                </time>
              </span>
            ) : null}
            <span className="font-medium">
              <bdi>{activity.name}</bdi>
            </span>
          </p>
          {activity.description ? (
            <p className="text-sm whitespace-pre-line text-muted-foreground">
              <bdi>{activity.description}</bdi>
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {hasCost ? (
            <Money amount={activity.cost ?? "0"} currency={activity.currency ?? "USD"} className="text-sm" />
          ) : null}
          {editable ? <ActivityActions activity={activity} dayId={dayId} dayNumber={dayNumber} /> : null}
        </div>
      </div>
      {editable ? (
        <EditableImages activity={activity} />
      ) : (
        <ActivityImageList images={activity.images} label={activity.name} />
      )}
    </li>
  );
}

function EditableImages({ activity }: { activity: Activity }) {
  const { reload } = usePlanner();
  const [images, setImages] = useState(() => activity.images.map(toUploadedMedia));
  return (
    <MediaUploadField
      target={{ type: "ACTIVITY", id: activity.id }}
      maxFiles={MAX_ACTIVITY_IMAGES}
      value={images}
      onChange={(next) => {
        setImages(next);
        void reload();
      }}
      label={activity.name}
    />
  );
}

function ActivityActions({
  activity,
  dayId,
  dayNumber,
}: {
  activity: Activity;
  dayId: string;
  dayNumber: number;
}) {
  const t = useTranslations("Itineraries.planner");
  const { reload } = usePlanner();
  const fail = useFailureToast();

  async function remove() {
    try {
      await deleteActivity(activity.id);
      await reload();
      toast.success(t("activityDeleted"));
    } catch (error) {
      fail(t("activityDeleteFailed"), error);
      throw error;
    }
  }

  return (
    <div className="flex gap-1">
      <ActivityFormDialog
        dayId={dayId}
        dayNumber={dayNumber}
        activity={activity}
        trigger={
          <Button variant="ghost" size="icon-sm" aria-label={t("editActivity", { name: activity.name })}>
            <PencilIcon />
          </Button>
        }
      />
      <ConfirmDialog
        title={t("deleteActivityTitle")}
        description={t("deleteActivityDescription", { name: activity.name })}
        confirmLabel={t("deleteActivity")}
        onConfirm={remove}
        trigger={
          <Button variant="ghost" size="icon-sm" aria-label={t("deleteActivityLabel", { name: activity.name })}>
            <Trash2Icon />
          </Button>
        }
      />
    </div>
  );
}

function BudgetRow({
  entry,
  dayId,
  dayNumber,
  editable,
}: {
  entry: BudgetEntry;
  dayId: string;
  dayNumber: number;
  editable: boolean;
}) {
  const t = useTranslations("Itineraries.planner");
  const tCategory = useTranslations("Itineraries.categories");

  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <span className="flex-1 text-sm">{tCategory(entry.category)}</span>
      <Money amount={entry.amount} currency={entry.currency} className="text-sm" />
      {editable ? (
        <BudgetActions entry={entry} dayId={dayId} dayNumber={dayNumber} label={t("costLabel", { category: tCategory(entry.category) })} />
      ) : null}
    </li>
  );
}

function BudgetActions({
  entry,
  dayId,
  dayNumber,
  label,
}: {
  entry: BudgetEntry;
  dayId: string;
  dayNumber: number;
  label: string;
}) {
  const t = useTranslations("Itineraries.planner");
  const { reload } = usePlanner();
  const fail = useFailureToast();

  async function remove() {
    try {
      await deleteBudgetEntry(entry.id);
      await reload();
      toast.success(t("costDeleted"));
    } catch (error) {
      fail(t("costDeleteFailed"), error);
      throw error;
    }
  }

  return (
    <div className="flex gap-1">
      <BudgetEntryFormDialog
        dayId={dayId}
        dayNumber={dayNumber}
        entry={entry}
        trigger={
          <Button variant="ghost" size="icon-xs" aria-label={t("editCost", { label })}>
            <PencilIcon />
          </Button>
        }
      />
      <ConfirmDialog
        title={t("deleteCostTitle")}
        description={t("deleteCostDescription")}
        confirmLabel={t("deleteCost")}
        onConfirm={remove}
        trigger={
          <Button variant="ghost" size="icon-xs" aria-label={t("deleteCostLabel", { label })}>
            <Trash2Icon />
          </Button>
        }
      />
    </div>
  );
}
