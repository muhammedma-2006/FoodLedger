import type { AppSettings, Budget, Meal, MealCategory } from '../types/models';
import { getDayOfWeekIndex, getWeekDays, getWeekStart, toLocalDateKey } from '../utils/dates';
import type { FoodLedgerDatabase } from './database';

export interface MealTemplateSlot {
  category: MealCategory;
  name: string;
  estimatedMin: number;
  estimatedMax: number;
}

// Indexed by JS getDay() (0 = Sunday, 1 = Monday, ..., 6 = Saturday)
export const WEEKLY_TEMPLATE_BY_DAY: Record<number, MealTemplateSlot[]> = {
  1: [
    { category: 'breakfast', name: 'Biscuit & Tea', estimatedMin: 10, estimatedMax: 10 },
    { category: 'lunch', name: 'Mandhi / Rice Meals', estimatedMin: 48, estimatedMax: 60 },
    { category: 'dinner', name: 'Dosa', estimatedMin: 30, estimatedMax: 30 },
  ],
  2: [
    { category: 'breakfast', name: 'Biscuit & Tea', estimatedMin: 10, estimatedMax: 10 },
    { category: 'lunch', name: 'Mandhi / Rice Meals', estimatedMin: 48, estimatedMax: 60 },
    { category: 'dinner', name: 'Noodles', estimatedMin: 25, estimatedMax: 30 },
  ],
  3: [
    { category: 'breakfast', name: 'Biscuit & Tea', estimatedMin: 10, estimatedMax: 10 },
    { category: 'lunch', name: 'Mandhi / Rice Meals', estimatedMin: 48, estimatedMax: 60 },
    { category: 'dinner', name: 'Porotta & Beef', estimatedMin: 100, estimatedMax: 100 },
  ],
  4: [
    { category: 'breakfast', name: 'Biscuit & Tea', estimatedMin: 10, estimatedMax: 10 },
    { category: 'lunch', name: 'Mandhi / Rice Meals', estimatedMin: 48, estimatedMax: 60 },
    { category: 'dinner', name: 'Noodles', estimatedMin: 25, estimatedMax: 30 },
  ],
  5: [
    { category: 'breakfast', name: 'Biscuit & Tea', estimatedMin: 10, estimatedMax: 10 },
    { category: 'lunch', name: 'Biriyani', estimatedMin: 85, estimatedMax: 120 },
    { category: 'dinner', name: 'Dosa', estimatedMin: 30, estimatedMax: 30 },
  ],
  6: [
    { category: 'breakfast', name: 'Biscuit & Tea', estimatedMin: 10, estimatedMax: 10 },
    { category: 'lunch', name: 'Mandhi / Rice Meals', estimatedMin: 48, estimatedMax: 60 },
    { category: 'dinner', name: 'Dosa', estimatedMin: 30, estimatedMax: 30 },
  ],
  0: [
    { category: 'breakfast', name: 'Biscuit & Tea', estimatedMin: 10, estimatedMax: 10 },
    { category: 'lunch', name: 'Mandhi / Rice Meals', estimatedMin: 48, estimatedMax: 60 },
    { category: 'dinner', name: 'Noodles', estimatedMin: 25, estimatedMax: 30 },
  ],
};

export const DEFAULT_BUDGET_ID = 'default-budget';
export const DEFAULT_SETTINGS_ID = 'app-settings';

export function createDefaultBudget(userId?: string, id?: string): Budget {
  const now = new Date().toISOString();
  return {
    id: id ?? DEFAULT_BUDGET_ID,
    userId,
    weeklyLimit: 7850,
    dailyLimit: undefined,
    monthlyLimit: undefined,
    warningThreshold: 80,
    currency: 'INR',
    createdAt: now,
    updatedAt: now,
  };
}

export function createDefaultSettings(userId?: string, id?: string, profileLabel?: string): AppSettings {
  const now = new Date().toISOString();
  return {
    id: id ?? DEFAULT_SETTINGS_ID,
    userId,
    appName: 'FoodLedger',
    profileLabel: profileLabel?.trim() || 'My Food Account',
    currency: 'INR',
    weekStartDay: 'monday',
    theme: 'dark',
    dateFormat: 'DD MMM YYYY',
    browserNotifications: false,
    seededInitialPlan: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function buildMealsForWeekFromTemplate(
  weekStartKey: string,
  deterministicIds = false,
  userId?: string
): Meal[] {
  const days = getWeekDays(weekStartKey);
  const now = new Date().toISOString();
  const meals: Meal[] = [];

  for (const date of days) {
    const dow = getDayOfWeekIndex(date);
    const slots = WEEKLY_TEMPLATE_BY_DAY[dow] ?? WEEKLY_TEMPLATE_BY_DAY[1];
    for (const slot of slots) {
      meals.push({
        id: deterministicIds
          ? `seed-${date}-${slot.category}`
          : crypto.randomUUID(),
        userId,
        date,
        category: slot.category,
        name: slot.name,
        estimatedMin: slot.estimatedMin,
        estimatedMax: slot.estimatedMax,
        status: 'planned',
        notes: undefined,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  return meals;
}

const seedLocks = new WeakMap<FoodLedgerDatabase, Promise<void>>();

export async function ensureDatabaseSeeded(
  database: FoodLedgerDatabase,
  referenceDateKey: string = toLocalDateKey()
): Promise<void> {
  const existingLock = seedLocks.get(database);
  if (existingLock) return existingLock;

  const task = (async () => {
    await database.transaction(
      'rw',
      database.meals,
      database.budgets,
      database.settings,
      async () => {
        const existingSettings = await database.settings.get(DEFAULT_SETTINGS_ID);
        const existingBudget = await database.budgets.get(DEFAULT_BUDGET_ID);

        if (!existingBudget) {
          await database.budgets.put(createDefaultBudget());
        }

        const weekStartDay = existingSettings?.weekStartDay ?? 'monday';

        if (!existingSettings) {
          const initialWeekStart = getWeekStart(referenceDateKey, weekStartDay);
          const mealCount = await database.meals.count();
          if (mealCount === 0) {
            const initialMeals = buildMealsForWeekFromTemplate(initialWeekStart, true);
            await database.meals.bulkPut(initialMeals);
          }
          await database.settings.put({
            ...createDefaultSettings(),
            seededInitialPlan: true,
          });
        } else if (!existingSettings.seededInitialPlan) {
          const mealCount = await database.meals.count();
          if (mealCount === 0) {
            const initialWeekStart = getWeekStart(referenceDateKey, weekStartDay);
            const initialMeals = buildMealsForWeekFromTemplate(initialWeekStart, true);
            await database.meals.bulkPut(initialMeals);
          }
          await database.settings.update(DEFAULT_SETTINGS_ID, {
            seededInitialPlan: true,
            updatedAt: new Date().toISOString(),
          });
        }
      }
    );
  })();

  seedLocks.set(database, task);
  try {
    await task;
  } finally {
    seedLocks.delete(database);
  }
}
