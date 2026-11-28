import Dexie, { type Table } from 'dexie';
import type { AppSettings, Budget, Expense, JournalEntry, Meal } from '../types/models';
import { applyMigrations } from './migrations';

export class FoodLedgerDatabase extends Dexie {
  meals!: Table<Meal, string>;
  expenses!: Table<Expense, string>;
  budgets!: Table<Budget, string>;
  journalEntries!: Table<JournalEntry, string>;
  settings!: Table<AppSettings, string>;

  constructor(name = 'FoodLedgerDB') {
    super(name);
    applyMigrations(this);
  }
}

export const db = new FoodLedgerDatabase();
