import { Types } from 'mongoose';
import { ActivitiesService } from '../itineraries/activities.service';
import { BudgetsService } from '../itineraries/budgets.service';
import { DaysService } from '../itineraries/days.service';
import { ItinerariesService } from '../itineraries/itineraries.service';
import { PublicItinerariesService } from '../itineraries/public-itineraries.service';
import {
  BudgetCategory,
  Itinerary,
  TransportMode,
  Visibility,
} from '../itineraries/schemas/itinerary.schema';
import { type EvalContext, upload } from './eval-context';
import {
  ITINERARIES,
  type ItineraryDaySpec,
  type ItinerarySpec,
} from './eval-data';
import { drawJpeg } from './eval-images';

const CATEGORY: Record<
  NonNullable<ItineraryDaySpec['budget']>[number]['category'],
  BudgetCategory
> = {
  food: BudgetCategory.FOOD,
  accommodation: BudgetCategory.ACCOMMODATION,
  local_transport: BudgetCategory.LOCAL_TRANSPORT,
  activities: BudgetCategory.ACTIVITIES,
};

async function load(ctx: EvalContext, id: string): Promise<Itinerary> {
  const doc = await ctx.model(Itinerary).findById(id).lean<Itinerary>().exec();
  if (!doc) throw new Error(`Itinerary ${id} was not found`);
  return doc;
}

/**
 * Adds what the itinerary does not have yet, so a second run repeats nothing and
 * a run that stopped halfway is finished.
 */
async function ensureItinerary(
  ctx: EvalContext,
  spec: ItinerarySpec,
): Promise<string> {
  const owner = ctx.actor(spec.owner);
  const itineraries = ctx.get(ItinerariesService);
  const find = () =>
    ctx
      .model(Itinerary)
      .findOne({ userId: new Types.ObjectId(owner.userId), title: spec.title })
      .lean<Itinerary>()
      .exec();
  let doc = await find();
  if (!doc) {
    await itineraries.create(owner, {
      title: spec.title,
      countries: spec.countries,
      startDate: ctx.day(spec.start),
    });
    doc = await find();
  }
  if (!doc) throw new Error(`Itinerary ${spec.seedId} was not created`);
  const id = String(doc._id);

  for (const day of spec.days.slice(doc.days.length)) {
    await ctx
      .get(DaysService)
      .addDay(owner, id, { city: day.city, notes: day.notes });
  }
  doc = await load(ctx, id);
  for (const [index, day] of spec.days.entries()) {
    await fillDay(ctx, spec, doc, index, day);
  }
  if (doc.transportCosts.length === 0) {
    for (const leg of spec.transport ?? []) {
      await ctx.get(BudgetsService).createTransport(owner, id, {
        mode: TransportMode.FLIGHT,
        fromCity: leg.from,
        toCity: leg.to,
        amount: leg.amount,
        currency: leg.currency,
        dayId: String(doc.days[leg.day - 1]._id),
      });
    }
  }
  if (spec.isPublic && doc.visibility !== Visibility.PUBLIC) {
    await itineraries.setVisibility(owner, id, {
      visibility: Visibility.PUBLIC,
    });
  }
  ctx.out.add(
    spec.seedId,
    `${spec.owner}, ${spec.isPublic ? 'public' : 'private'}, ` +
      `${spec.days.length} days`,
    `"${spec.title}", id ${id}`,
  );
  return id;
}

async function fillDay(
  ctx: EvalContext,
  spec: ItinerarySpec,
  doc: Itinerary,
  index: number,
  day: ItineraryDaySpec,
): Promise<void> {
  const owner = ctx.actor(spec.owner);
  const id = String(doc._id);
  const stored = doc.days[index];
  const dayId = String(stored._id);
  const activities = ctx.get(ActivitiesService);

  for (const { image, ...activity } of day.activities ?? []) {
    const named = (a: { name: string }) => a.name === activity.name;
    let existing = stored.activities.find(named);
    if (!existing) {
      await activities.create(owner, id, dayId, activity);
      existing = (await load(ctx, id)).days[index].activities.find(named);
    }
    if (existing && image !== undefined && existing.images.length === 0) {
      await activities.addImage(
        owner,
        String(existing._id),
        upload(`activity-${image}.jpg`, drawJpeg(image)),
      );
    }
  }
  for (const entry of day.budget ?? []) {
    const category = CATEGORY[entry.category];
    if (stored.budgetEntries.some((e) => e.category === category)) continue;
    await ctx
      .get(BudgetsService)
      .createEntry(owner, id, dayId, { ...entry, category });
  }
}

/** I1 to I7, and I3c: the clone U2 made of I3. Returns the ids by Seed ID. */
export async function seedItineraries(
  ctx: EvalContext,
): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const spec of ITINERARIES) {
    ids.set(spec.seedId, await ensureItinerary(ctx, spec));
  }

  const source = ids.get('I3');
  if (!source) throw new Error('I3 has not been seeded yet');
  const cloner = ctx.actor('U2');
  const find = () =>
    ctx
      .model(Itinerary)
      .findOne({
        userId: new Types.ObjectId(cloner.userId),
        'clonedFrom.itineraryId': new Types.ObjectId(source),
      })
      .lean<Itinerary>()
      .exec();
  let clone = await find();
  if (!clone) {
    await ctx.get(PublicItinerariesService).clone(cloner, source);
    clone = await find();
  }
  if (!clone) throw new Error('I3c was not created');
  ctx.out.add(
    'I3c',
    `U2, clone of I3, ${clone.days.length} days`,
    `"${clone.title}", id ${String(clone._id)}`,
  );
  return ids;
}
