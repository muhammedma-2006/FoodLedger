import { db, type FoodLedgerDatabase } from '../database';
import { buildMealsForWeekFromTemplate } from '../seed';
import { syncService } from '../../services/syncService';
import type { Meal, MealCategory, MealStatus } from '../../types/models';
import { addDays, getWeekDays } from '../../utils/dates';

export interface CreateMealInput {
  date: string;
  category: MealCategory;
  name: string;
  estimatedMin: number;
  estimatedMax: number;
  status?: MealStatus;
  notes?: string;
}

export interface UpdateMealInput {
  date?: string;
  category?: MealCategory;
  name?: string;
  estimatedMin?: number;
  estimatedMax?: number;
  status?: MealStatus;
  notes?: string;
}

export function createMealRepository(database: FoodLedgerDatabase = db) {
  const shouldSync = () => database === db && Boolean(syncService.getActiveUserId());
  const activeUserId = () => (database === db ? syncService.getActiveUserId() ?? undefined : undefined);

  return {
    async getAll(): Promise<Meal[]> {
      return database.meals.toArray();
    },

    async getByDateRange(startDate: string, endDate: string): Promise<Meal[]> {
      return database.meals.where('date').between(startDate, endDate, true, true).toArray();
    },

    async getById(id: string): Promise<Meal | undefined> {
      return database.meals.get(id);
    },

    async create(input: CreateMealInput): Promise<Meal> {
      const now = new Date().toISOString();
      const meal: Meal = {
        id: crypto.randomUUID(),
        userId: activeUserId(),
        date: input.date,
        category: input.category,
        name: input.name.trim(),
        estimatedMin: input.estimatedMin,
        estimatedMax: input.estimatedMax,
        status: input.status ?? 'planned',
        notes: input.notes?.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };
      await database.meals.add(meal);
      if (shouldSync()) {
        await syncService.enqueueOrPushMutation({
          entity: 'meals',
          recordId: meal.id,
          action: 'upsert',
          payload: meal as unknown as Record<string, unknown>,
          baseUpdatedAt: meal.updatedAt,
        });
      }
      return meal;
    },

    async update(id: string, input: UpdateMealInput): Promise<Meal> {
      const existing = await database.meals.get(id);
      if (!existing) {
        throw new Error('Meal not found.');
      }
      const updated: Meal = {
        ...existing,
        ...input,
        userId: existing.userId ?? activeUserId(),
        name: input.name !== undefined ? input.name.trim() : existing.name,
        notes: input.notes !== undefined ? input.notes.trim() || undefined : existing.notes,
        updatedAt: new Date().toISOString(),
      };
      await database.meals.put(updated);
      if (shouldSync()) {
        await syncService.enqueueOrPushMutation({
          entity: 'meals',
          recordId: updated.id,
          action: 'upsert',
          payload: updated as unknown as Record<string, unknown>,
          baseUpdatedAt: existing.updatedAt,
        });
      }
      return updated;
    },

    async setStatus(id: string, status: MealStatus): Promise<Meal> {
      return this.update(id, { status });
    },

    async remove(id: string): Promise<void> {
      const existing = await database.meals.get(id);
      await database.meals.delete(id);
      if (shouldSync()) {
        await syncService.enqueueOrPushMutation({
          entity: 'meals',
          recordId: id,
          action: 'delete',
          baseUpdatedAt: existing?.updatedAt,
        });
      }
    },

    async duplicate(id: string, targetDate?: string): Promise<Meal> {
      const existing = await database.meals.get(id);
      if (!existing) throw new Error('Meal not found.');
      return this.create({
        date: targetDate ?? existing.date,
        category: existing.category,
        name: existing.name,
        estimatedMin: existing.estimatedMin,
        estimatedMax: existing.estimatedMax,
        status: 'planned',
        notes: existing.notes,
      });
    },

    async copyDayPlan(sourceDate: string, targetDate: string, replaceExisting = false): Promise<Meal[]> {
      const sourceMeals = await database.meals.where('date').equals(sourceDate).toArray();
      if (sourceMeals.length === 0) return [];

      const existingTarget = replaceExisting
        ? await database.meals.where('date').equals(targetDate).toArray()
        : [];

      const now = new Date().toISOString();
      const userId = activeUserId();
      const cloned: Meal[] = sourceMeals.map((m) => ({
        id: crypto.randomUUID(),
        userId,
        date: targetDate,
        category: m.category,
        name: m.name,
        estimatedMin: m.estimatedMin,
        estimatedMax: m.estimatedMax,
        status: 'planned',
        notes: m.notes,
        createdAt: now,
        updatedAt: now,
      }));

      await database.transaction('rw', database.meals, async () => {
        if (replaceExisting) {
          await database.meals.where('date').equals(targetDate).delete();
        }
        await database.meals.bulkAdd(cloned);
      });

      if (shouldSync()) {
        for (const old of existingTarget) {
          await syncService.enqueueOrPushMutation({
            entity: 'meals',
            recordId: old.id,
            action: 'delete',
            baseUpdatedAt: old.updatedAt,
          });
        }
        for (const item of cloned) {
          await syncService.enqueueOrPushMutation({
            entity: 'meals',
            recordId: item.id,
            action: 'upsert',
            payload: item as unknown as Record<string, unknown>,
            baseUpdatedAt: item.updatedAt,
          });
        }
      }

      return cloned;
    },

    async applyTemplateToWeek(weekStartKey: string, replaceExisting = false): Promise<Meal[]> {
      const days = getWeekDays(weekStartKey);
      const start = days[0];
      const end = days[6];
      const existingWeek = replaceExisting
        ? await database.meals.where('date').between(start, end, true, true).toArray()
        : [];

      const templateMeals = buildMealsForWeekFromTemplate(weekStartKey, false, activeUserId());

      await database.transaction('rw', database.meals, async () => {
        if (replaceExisting) {
          await database.meals.where('date').between(start, end, true, true).delete();
        }
        await database.meals.bulkAdd(templateMeals);
      });

      if (shouldSync()) {
        for (const old of existingWeek) {
          await syncService.enqueueOrPushMutation({
            entity: 'meals',
            recordId: old.id,
            action: 'delete',
            baseUpdatedAt: old.updatedAt,
          });
        }
        for (const item of templateMeals) {
          await syncService.enqueueOrPushMutation({
            entity: 'meals',
            recordId: item.id,
            action: 'upsert',
            payload: item as unknown as Record<string, unknown>,
            baseUpdatedAt: item.updatedAt,
          });
        }
      }

      return templateMeals;
    },

    async copyPreviousWeek(targetWeekStartKey: string, replaceExisting = false): Promise<Meal[]> {
      const prevStart = addDays(targetWeekStartKey, -7);
      const prevEnd = addDays(targetWeekStartKey, -1);
      const prevMeals = await database.meals.where('date').between(prevStart, prevEnd, true, true).toArray();
      if (prevMeals.length === 0) return [];

      const targetEnd = addDays(targetWeekStartKey, 6);
      const existingTarget = replaceExisting
        ? await database.meals.where('date').between(targetWeekStartKey, targetEnd, true, true).toArray()
        : [];

      const now = new Date().toISOString();
      const userId = activeUserId();
      const cloned: Meal[] = prevMeals.map((m) => ({
        id: crypto.randomUUID(),
        userId,
        date: addDays(m.date, 7),
        category: m.category,
        name: m.name,
        estimatedMin: m.estimatedMin,
        estimatedMax: m.estimatedMax,
        status: 'planned',
        notes: m.notes,
        createdAt: now,
        updatedAt: now,
      }));

      await database.transaction('rw', database.meals, async () => {
        if (replaceExisting) {
          await database.meals.where('date').between(targetWeekStartKey, targetEnd, true, true).delete();
        }
        await database.meals.bulkAdd(cloned);
      });

      if (shouldSync()) {
        for (const old of existingTarget) {
          await syncService.enqueueOrPushMutation({
            entity: 'meals',
            recordId: old.id,
            action: 'delete',
            baseUpdatedAt: old.updatedAt,
          });
        }
        for (const item of cloned) {
          await syncService.enqueueOrPushMutation({
            entity: 'meals',
            recordId: item.id,
            action: 'upsert',
            payload: item as unknown as Record<string, unknown>,
            baseUpdatedAt: item.updatedAt,
          });
        }
      }

      return cloned;
    },
  };
}

export const mealRepository = createMealRepository();
