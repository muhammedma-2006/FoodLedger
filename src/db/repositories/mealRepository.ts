import { db, type FoodLedgerDatabase } from '../database';
import { buildMealsForWeekFromTemplate } from '../seed';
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
        name: input.name !== undefined ? input.name.trim() : existing.name,
        notes: input.notes !== undefined ? input.notes.trim() || undefined : existing.notes,
        updatedAt: new Date().toISOString(),
      };
      await database.meals.put(updated);
      return updated;
    },

    async setStatus(id: string, status: MealStatus): Promise<Meal> {
      return this.update(id, { status });
    },

    async remove(id: string): Promise<void> {
      await database.meals.delete(id);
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

      const now = new Date().toISOString();
      const cloned: Meal[] = sourceMeals.map((m) => ({
        id: crypto.randomUUID(),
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

      return cloned;
    },

    async applyTemplateToWeek(weekStartKey: string, replaceExisting = false): Promise<Meal[]> {
      const days = getWeekDays(weekStartKey);
      const start = days[0];
      const end = days[6];
      const templateMeals = buildMealsForWeekFromTemplate(weekStartKey, false);

      await database.transaction('rw', database.meals, async () => {
        if (replaceExisting) {
          await database.meals.where('date').between(start, end, true, true).delete();
        }
        await database.meals.bulkAdd(templateMeals);
      });

      return templateMeals;
    },

    async copyPreviousWeek(targetWeekStartKey: string, replaceExisting = false): Promise<Meal[]> {
      const prevStart = addDays(targetWeekStartKey, -7);
      const prevEnd = addDays(targetWeekStartKey, -1);
      const prevMeals = await database.meals.where('date').between(prevStart, prevEnd, true, true).toArray();
      if (prevMeals.length === 0) return [];

      const now = new Date().toISOString();
      const cloned: Meal[] = prevMeals.map((m) => ({
        id: crypto.randomUUID(),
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

      const targetEnd = addDays(targetWeekStartKey, 6);
      await database.transaction('rw', database.meals, async () => {
        if (replaceExisting) {
          await database.meals.where('date').between(targetWeekStartKey, targetEnd, true, true).delete();
        }
        await database.meals.bulkAdd(cloned);
      });

      return cloned;
    },
  };
}

export const mealRepository = createMealRepository();
