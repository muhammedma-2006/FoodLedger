import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../db/database';
import { createDefaultBudget, createDefaultSettings } from '../db/seed';
import { syncService } from '../services/syncService';
import type {
  AppSettings,
  Budget,
  Expense,
  JournalEntry,
  Meal,
  SyncStatusState,
} from '../types/models';

export interface FoodLedgerState {
  isReady: boolean;
  meals: Meal[];
  expenses: Expense[];
  budget: Budget;
  journalEntries: JournalEntry[];
  settings: AppSettings;
  syncStatus: SyncStatusState;
}

const FALLBACK_BUDGET = createDefaultBudget();
const FALLBACK_SETTINGS = createDefaultSettings();

export function useFoodLedgerData(): FoodLedgerState {
  const { user, profile } = useAuth();
  const [hydratedUserId, setHydratedUserId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatusState>(() => syncService.getStatus());

  useEffect(() => {
    return syncService.subscribe(setSyncStatus);
  }, []);

  useEffect(() => {
    let active = true;

    if (!user) {
      setHydratedUserId(null);
      return;
    }

    syncService
      .hydrateAndSync({
        userId: user.id,
        email: user.email ?? '',
        fullName:
          profile?.fullName ??
          (user.user_metadata?.full_name as string | undefined) ??
          (user.user_metadata?.name as string | undefined),
        avatarUrl:
          profile?.avatarUrl ?? (user.user_metadata?.avatar_url as string | undefined),
      })
      .catch((err) => {
        console.error('Failed to sync FoodLedger cloud data:', err);
      })
      .finally(() => {
        if (active) setHydratedUserId(user.id);
      });

    return () => {
      active = false;
    };
  }, [user, profile?.fullName, profile?.avatarUrl]);

  const data = useLiveQuery(async () => {
    if (!user) {
      return {
        meals: [] as Meal[],
        expenses: [] as Expense[],
        budget: FALLBACK_BUDGET,
        journalEntries: [] as JournalEntry[],
        settings: FALLBACK_SETTINGS,
      };
    }

    const [meals, expenses, budgets, journalEntries, settingsList] = await Promise.all([
      db.meals.where('userId').equals(user.id).toArray(),
      db.expenses.where('userId').equals(user.id).toArray(),
      db.budgets.where('userId').equals(user.id).toArray(),
      db.journalEntries.where('userId').equals(user.id).toArray(),
      db.settings.where('userId').equals(user.id).toArray(),
    ]);

    return {
      meals,
      expenses,
      budget: budgets[0] ?? createDefaultBudget(user.id),
      journalEntries,
      settings: settingsList[0] ?? createDefaultSettings(user.id),
    };
  }, [user?.id]);

  const isCurrentUserHydrated = Boolean(user && hydratedUserId === user.id && data !== undefined);

  return {
    isReady: isCurrentUserHydrated,
    meals: data?.meals ?? [],
    expenses: data?.expenses ?? [],
    budget: data?.budget ?? FALLBACK_BUDGET,
    journalEntries: data?.journalEntries ?? [],
    settings: data?.settings ?? FALLBACK_SETTINGS,
    syncStatus,
  };
}
