import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { createDefaultBudget, createDefaultSettings, ensureDatabaseSeeded } from '../db/seed';
import type { AppSettings, Budget, Expense, JournalEntry, Meal } from '../types/models';

export interface FoodLedgerState {
  isReady: boolean;
  meals: Meal[];
  expenses: Expense[];
  budget: Budget;
  journalEntries: JournalEntry[];
  settings: AppSettings;
}

const FALLBACK_BUDGET = createDefaultBudget();
const FALLBACK_SETTINGS = createDefaultSettings();

export function useFoodLedgerData(): FoodLedgerState {
  const [seeded, setSeeded] = useState(false);

  useEffect(() => {
    let active = true;
    ensureDatabaseSeeded(db)
      .catch((err) => {
        console.error('Failed to initialize FoodLedger database:', err);
      })
      .finally(() => {
        if (active) setSeeded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const data = useLiveQuery(async () => {
    const [meals, expenses, budgets, journalEntries, settingsList] = await Promise.all([
      db.meals.toArray(),
      db.expenses.toArray(),
      db.budgets.toArray(),
      db.journalEntries.toArray(),
      db.settings.toArray(),
    ]);
    return {
      meals,
      expenses,
      budget: budgets[0] ?? FALLBACK_BUDGET,
      journalEntries,
      settings: settingsList[0] ?? FALLBACK_SETTINGS,
    };
  }, []);

  return {
    isReady: seeded && data !== undefined,
    meals: data?.meals ?? [],
    expenses: data?.expenses ?? [],
    budget: data?.budget ?? FALLBACK_BUDGET,
    journalEntries: data?.journalEntries ?? [],
    settings: data?.settings ?? FALLBACK_SETTINGS,
  };
}
