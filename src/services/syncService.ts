import { clearUserLocalCache, db, type FoodLedgerDatabase } from '../db/database';
import { isSupabaseConfigured } from '../lib/supabase';
import type {
  AppSettings,
  Budget,
  Expense,
  JournalEntry,
  Meal,
  SyncConflict,
  SyncEntityType,
  SyncQueueItem,
  SyncStatusState,
} from '../types/models';
import {
  mapBudgetFromDb,
  mapExpenseFromDb,
  mapJournalFromDb,
  mapMealFromDb,
  mapSettingsFromDb,
  type DbBudgetRow,
  type DbExpenseRow,
  type DbJournalRow,
  type DbMealRow,
  type DbSettingsRow,
} from './mappers';
import {
  deleteCloudEntity,
  ensureCloudOnboarding,
  fetchAllUserCloudData,
  fetchCloudRecordById,
  upsertCloudEntity,
} from './supabaseDataService';

type SyncListener = (state: SyncStatusState) => void;

class CloudSyncManager {
  private activeUserId: string | null = null;
  private listeners = new Set<SyncListener>();
  private syncInFlight: Promise<void> | null = null;
  private status: SyncStatusState = {
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    isSyncing: false,
    pendingCount: 0,
    lastSyncedAt: null,
    lastError: null,
    conflicts: [],
  };

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.updateStatus({ isOnline: true });
        if (this.activeUserId) {
          void this.syncNow(this.activeUserId);
        }
      });
      window.addEventListener('offline', () => {
        this.updateStatus({ isOnline: false });
      });
    }
  }

  getActiveUserId(): string | null {
    return this.activeUserId;
  }

  setActiveUserId(userId: string | null): void {
    this.activeUserId = userId;
    if (!userId) {
      this.updateStatus({
        isSyncing: false,
        pendingCount: 0,
        lastSyncedAt: null,
        lastError: null,
        conflicts: [],
      });
    }
  }

  getStatus(): SyncStatusState {
    return this.status;
  }

  subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);
    listener(this.status);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private updateStatus(patch: Partial<SyncStatusState>): void {
    this.status = { ...this.status, ...patch };
    for (const listener of this.listeners) {
      listener(this.status);
    }
  }

  async refreshPendingCount(database: FoodLedgerDatabase = db): Promise<number> {
    if (!this.activeUserId) {
      this.updateStatus({ pendingCount: 0 });
      return 0;
    }
    const count = await database.syncQueue.where('userId').equals(this.activeUserId).count();
    this.updateStatus({ pendingCount: count });
    return count;
  }

  async enqueueOrPushMutation(
    params: {
      entity: SyncEntityType;
      recordId: string;
      action: 'upsert' | 'delete';
      payload?: Record<string, unknown>;
      baseUpdatedAt?: string;
    },
    database: FoodLedgerDatabase = db
  ): Promise<void> {
    const userId = this.activeUserId;
    if (!userId || !isSupabaseConfigured) return;

    const queueId = `${params.entity}:${params.recordId}`;
    const existingQueued = await database.syncQueue.get(queueId);

    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

    // If online and no pre-existing queued mutation for this record, push immediately
    if (isOnline && !existingQueued) {
      try {
        if (params.action === 'delete') {
          await deleteCloudEntity(params.entity, params.recordId, userId);
        } else if (params.payload) {
          const cloudRow = await upsertCloudEntity(params.entity, userId, params.payload);
          await this.applyServerRowToCache(params.entity, cloudRow, database);
        }
        this.updateStatus({ lastSyncedAt: new Date().toISOString(), lastError: null });
        return;
      } catch (err) {
        // Network / transient failure: fall through to durable sync queue
        this.updateStatus({
          lastError: err instanceof Error ? err.message : 'Network error. Queued for sync.',
        });
      }
    }

    const queueItem: SyncQueueItem = {
      id: queueId,
      userId,
      entity: params.entity,
      recordId: params.recordId,
      action: params.action,
      payload: params.payload,
      baseUpdatedAt: existingQueued?.baseUpdatedAt ?? params.baseUpdatedAt,
      createdAt: existingQueued?.createdAt ?? new Date().toISOString(),
    };

    await database.syncQueue.put(queueItem);
    await this.refreshPendingCount(database);
  }

  async hydrateAndSync(
    params: {
      userId: string;
      email: string;
      fullName?: string;
      avatarUrl?: string;
    },
    database: FoodLedgerDatabase = db
  ): Promise<void> {
    this.activeUserId = params.userId;

    // Ensure any leftover cached data from a different user account is purged immediately
    await this.purgeForeignCache(params.userId, database);

    if (!isSupabaseConfigured) return;

    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
    if (!isOnline) {
      await this.refreshPendingCount(database);
      return;
    }

    if (this.syncInFlight) return this.syncInFlight;

    this.syncInFlight = (async () => {
      this.updateStatus({ isSyncing: true, lastError: null });
      try {
        await ensureCloudOnboarding({
          userId: params.userId,
          email: params.email,
          fullName: params.fullName,
          avatarUrl: params.avatarUrl,
        });

        await this.flushQueue(params.userId, database);

        const cloud = await fetchAllUserCloudData(params.userId);
        await this.reconcileCloudToCache(params.userId, cloud, database);

        this.updateStatus({
          isSyncing: false,
          lastSyncedAt: new Date().toISOString(),
          lastError: null,
        });
      } catch (err) {
        this.updateStatus({
          isSyncing: false,
          lastError: err instanceof Error ? err.message : 'Cloud sync failed.',
        });
      } finally {
        await this.refreshPendingCount(database);
        this.syncInFlight = null;
      }
    })();

    return this.syncInFlight;
  }

  async syncNow(userId: string, database: FoodLedgerDatabase = db): Promise<void> {
    if (!isSupabaseConfigured) return;
    if (this.syncInFlight) return this.syncInFlight;

    this.syncInFlight = (async () => {
      this.updateStatus({ isSyncing: true, lastError: null });
      try {
        await this.flushQueue(userId, database);
        const cloud = await fetchAllUserCloudData(userId);
        await this.reconcileCloudToCache(userId, cloud, database);
        this.updateStatus({
          isSyncing: false,
          lastSyncedAt: new Date().toISOString(),
          lastError: null,
        });
      } catch (err) {
        this.updateStatus({
          isSyncing: false,
          lastError: err instanceof Error ? err.message : 'Sync failed.',
        });
      } finally {
        await this.refreshPendingCount(database);
        this.syncInFlight = null;
      }
    })();

    return this.syncInFlight;
  }

  private async purgeForeignCache(userId: string, database: FoodLedgerDatabase): Promise<void> {
    const [sampleMeal, sampleSetting] = await Promise.all([
      database.meals.limit(1).first(),
      database.settings.limit(1).first(),
    ]);
    const foreignDetected =
      (sampleMeal && sampleMeal.userId !== userId) ||
      (sampleSetting && sampleSetting.userId !== userId);

    if (foreignDetected) {
      await clearUserLocalCache(database);
    }
  }

  private async flushQueue(userId: string, database: FoodLedgerDatabase): Promise<void> {
    const items = await database.syncQueue
      .where('userId')
      .equals(userId)
      .sortBy('createdAt');

    const newConflicts: SyncConflict[] = [...this.status.conflicts];

    for (const item of items) {
      if (item.action === 'delete') {
        await deleteCloudEntity(item.entity, item.recordId, userId);
        await database.syncQueue.delete(item.id);
        continue;
      }

      if (!item.payload) {
        await database.syncQueue.delete(item.id);
        continue;
      }

      const cloudRow = await fetchCloudRecordById(item.entity, item.recordId, userId);
      const cloudUpdatedAt = typeof cloudRow?.updated_at === 'string' ? cloudRow.updated_at : null;

      // Conflict detection: never silently overwrite newer cloud data with stale local edits
      if (
        cloudRow &&
        cloudUpdatedAt &&
        item.baseUpdatedAt &&
        Date.parse(cloudUpdatedAt) > Date.parse(item.baseUpdatedAt)
      ) {
        const label =
          String(
            item.payload.name ??
              item.payload.mealName ??
              item.payload.foodName ??
              item.entity
          );
        const conflict: SyncConflict = {
          id: item.id,
          userId,
          entity: item.entity,
          recordId: item.recordId,
          label,
          localUpdatedAt: String(item.payload.updatedAt ?? item.createdAt),
          cloudUpdatedAt,
          localPayload: item.payload,
          cloudPayload: cloudRow,
        };
        const already = newConflicts.some((c) => c.id === conflict.id);
        if (!already) newConflicts.push(conflict);
        continue;
      }

      const saved = await upsertCloudEntity(item.entity, userId, item.payload);
      await this.applyServerRowToCache(item.entity, saved, database);
      await database.syncQueue.delete(item.id);
    }

    this.updateStatus({ conflicts: newConflicts });
  }

  async resolveConflict(
    conflictId: string,
    resolution: 'cloud' | 'local',
    database: FoodLedgerDatabase = db
  ): Promise<void> {
    const conflict = this.status.conflicts.find((c) => c.id === conflictId);
    if (!conflict) return;

    if (resolution === 'cloud') {
      await this.applyServerRowToCache(conflict.entity, conflict.cloudPayload, database);
      await database.syncQueue.delete(conflict.id);
    } else {
      const saved = await upsertCloudEntity(
        conflict.entity,
        conflict.userId,
        conflict.localPayload
      );
      await this.applyServerRowToCache(conflict.entity, saved, database);
      await database.syncQueue.delete(conflict.id);
    }

    this.updateStatus({
      conflicts: this.status.conflicts.filter((c) => c.id !== conflictId),
    });
    await this.refreshPendingCount(database);
  }

  private async reconcileCloudToCache(
    userId: string,
    cloud: {
      meals: Meal[];
      expenses: Expense[];
      budget: Budget;
      journalEntries: JournalEntry[];
      settings: AppSettings;
    },
    database: FoodLedgerDatabase
  ): Promise<void> {
    const pendingItems = await database.syncQueue.where('userId').equals(userId).toArray();
    const pendingIds = new Set(pendingItems.map((p) => p.id));

    await database.transaction(
      'rw',
      [
        database.meals,
        database.expenses,
        database.budgets,
        database.journalEntries,
        database.settings,
      ],
      async () => {
        // Preserve pending local items, replace synced records from authoritative cloud snapshot
        const localMeals = await database.meals.toArray();
        const pendingMeals = localMeals.filter((m) => pendingIds.has(`meals:${m.id}`));
        await database.meals.clear();
        await database.meals.bulkPut(cloud.meals);
        if (pendingMeals.length > 0) await database.meals.bulkPut(pendingMeals);

        const localExpenses = await database.expenses.toArray();
        const pendingExpenses = localExpenses.filter((e) => pendingIds.has(`expenses:${e.id}`));
        await database.expenses.clear();
        await database.expenses.bulkPut(cloud.expenses);
        if (pendingExpenses.length > 0) await database.expenses.bulkPut(pendingExpenses);

        const localJournal = await database.journalEntries.toArray();
        const pendingJournal = localJournal.filter((j) =>
          pendingIds.has(`journal_entries:${j.id}`)
        );
        await database.journalEntries.clear();
        await database.journalEntries.bulkPut(cloud.journalEntries);
        if (pendingJournal.length > 0) await database.journalEntries.bulkPut(pendingJournal);

        if (!pendingIds.has(`budgets:${cloud.budget.id}`)) {
          await database.budgets.clear();
          await database.budgets.put(cloud.budget);
        }

        if (!pendingIds.has(`user_settings:${cloud.settings.id}`)) {
          await database.settings.clear();
          await database.settings.put(cloud.settings);
        }
      }
    );
  }

  private async applyServerRowToCache(
    entity: SyncEntityType,
    row: Record<string, unknown>,
    database: FoodLedgerDatabase
  ): Promise<void> {
    if (entity === 'meals') {
      await database.meals.put(mapMealFromDb(row as unknown as DbMealRow));
    } else if (entity === 'expenses') {
      await database.expenses.put(mapExpenseFromDb(row as unknown as DbExpenseRow));
    } else if (entity === 'budgets') {
      await database.budgets.put(mapBudgetFromDb(row as unknown as DbBudgetRow));
    } else if (entity === 'journal_entries') {
      await database.journalEntries.put(mapJournalFromDb(row as unknown as DbJournalRow));
    } else if (entity === 'user_settings') {
      await database.settings.put(mapSettingsFromDb(row as unknown as DbSettingsRow));
    }
  }
}

export const syncService = new CloudSyncManager();
