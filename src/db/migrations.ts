import type { FoodLedgerDatabase } from './database';

export function applyMigrations(database: FoodLedgerDatabase): void {
  database.version(1).stores({
    meals: 'id, date, category, status, [date+category]',
    expenses: 'id, mealId, date, category, amount, [date+category]',
    budgets: 'id',
    journalEntries: 'id, date, category, mealId, expenseId, [date+category]',
    settings: 'id',
  });

  database
    .version(2)
    .stores({
      meals: 'id, date, category, status, [date+category]',
      expenses: 'id, mealId, date, category, amount, [date+category]',
      budgets: 'id',
      journalEntries: 'id, date, category, mealId, expenseId, [date+category], rating',
      settings: 'id',
    })
    .upgrade(async (tx) => {
      await tx
        .table('settings')
        .toCollection()
        .modify((setting: Record<string, unknown>) => {
          if (setting.seededInitialPlan === undefined) {
            setting.seededInitialPlan = true;
          }
          if (!setting.profileLabel) {
            setting.profileLabel = 'My Food Account';
          }
        });
    });

  database.version(3).stores({
    meals: 'id, userId, date, category, status, [date+category]',
    expenses: 'id, userId, mealId, date, category, amount, [date+category]',
    budgets: 'id, userId',
    journalEntries: 'id, userId, date, category, mealId, expenseId, [date+category], rating',
    settings: 'id, userId',
    syncQueue: 'id, userId, entity, recordId, createdAt',
  });
}
