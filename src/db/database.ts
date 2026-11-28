import Dexie, { type Table } from 'dexie';
import type {
  AppSettings,
  Budget,
  Expense,
  JournalEntry,
  Meal,
  SyncQueueItem,
} from '../types/models';
import { applyMigrations } from './migrations';

export class FoodLedgerDatabase extends Dexie {
  meals!: Table<Meal, string>;
  expenses!: Table<Expense, string>;
  budgets!: Table<Budget, string>;
  journalEntries!: Table<JournalEntry, string>;
  settings!: Table<AppSettings, string>;
  syncQueue!: Table<SyncQueueItem, string>;

  constructor(name = 'FoodLedgerDB') {
    super(name);
    applyMigrations(this);
  }
}

export const db = new FoodLedgerDatabase();

export async function clearUserLocalCache(database: FoodLedgerDatabase = db): Promise<void> {
  await database.transaction(
    'rw',
    [
      database.meals,
      database.expenses,
      database.budgets,
      database.journalEntries,
      database.settings,
      database.syncQueue,
    ],
    async () => {
      await Promise.all([
        database.meals.clear(),
        database.expenses.clear(),
        database.budgets.clear(),
        database.journalEntries.clear(),
        database.settings.clear(),
        database.syncQueue.clear(),
      ]);
    }
  );
}
