import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { rlsState, mockSupabaseClient } = vi.hoisted(() => {
  const rlsState = {
    currentUid: null as string | null,
    tables: {
      profiles: [] as Array<Record<string, unknown>>,
      meals: [] as Array<Record<string, unknown>>,
      expenses: [] as Array<Record<string, unknown>>,
      budgets: [] as Array<Record<string, unknown>>,
      journal_entries: [] as Array<Record<string, unknown>>,
      user_settings: [] as Array<Record<string, unknown>>,
    } as Record<string, Array<Record<string, unknown>>>,
  };

  function makeRlsQuery(tableName: string) {
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let headOnly = false;
    let countMode = false;

    const checkRlsRead = (row: Record<string, unknown>) => {
      if (!rlsState.currentUid) return false;
      const ownerCol = tableName === 'profiles' ? 'id' : 'user_id';
      return row[ownerCol] === rlsState.currentUid;
    };

    const builder: Record<string, unknown> = {
      select(_cols?: string, opts?: { count?: string; head?: boolean }) {
        if (opts?.head) headOnly = true;
        if (opts?.count) countMode = true;
        return builder;
      },
      eq(col: string, val: unknown) {
        filters.push((row) => row[col] === val);
        return builder;
      },
      order() {
        return builder;
      },
      async maybeSingle() {
        const rows = rlsState.tables[tableName].filter(
          (r) => checkRlsRead(r) && filters.every((f) => f(r))
        );
        return { data: rows[0] ?? null, error: null };
      },
      async single() {
        const rows = rlsState.tables[tableName].filter(
          (r) => checkRlsRead(r) && filters.every((f) => f(r))
        );
        if (!rows[0]) return { data: null, error: new Error('Row not found or RLS denied') };
        return { data: rows[0], error: null };
      },
      insert(payload: Record<string, unknown> | Array<Record<string, unknown>>) {
        const list = Array.isArray(payload) ? payload : [payload];
        const ownerCol = tableName === 'profiles' ? 'id' : 'user_id';
        for (const row of list) {
          if (!rlsState.currentUid || row[ownerCol] !== rlsState.currentUid) {
            return Promise.resolve({
              data: null,
              error: { message: 'new row violates row-level security policy' },
            });
          }
          const copy = {
            ...row,
            created_at: row.created_at ?? new Date().toISOString(),
            updated_at: row.updated_at ?? new Date().toISOString(),
          };
          rlsState.tables[tableName].push(copy);
        }
        return {
          select: () => ({
            single: async () => ({
              data: rlsState.tables[tableName][rlsState.tables[tableName].length - 1],
              error: null,
            }),
          }),
          then: (resolve: (val: unknown) => void) => resolve({ data: list, error: null }),
        };
      },
      upsert(payload: Record<string, unknown>, opts?: { onConflict?: string }) {
        const ownerCol = tableName === 'profiles' ? 'id' : 'user_id';
        if (!rlsState.currentUid || payload[ownerCol] !== rlsState.currentUid) {
          return {
            select: () => ({
              single: async () => ({
                data: null,
                error: { message: 'new row violates row-level security policy' },
              }),
            }),
          };
        }
        const conflictKey = opts?.onConflict ?? 'id';
        const idx = rlsState.tables[tableName].findIndex(
          (r) => r[conflictKey] === payload[conflictKey]
        );
        const nextRow = {
          ...payload,
          updated_at: new Date().toISOString(),
        };
        if (idx >= 0) rlsState.tables[tableName][idx] = { ...rlsState.tables[tableName][idx], ...nextRow };
        else rlsState.tables[tableName].push(nextRow);

        return {
          select: () => ({
            single: async () => ({ data: nextRow, error: null }),
          }),
        };
      },
      update(patch: Record<string, unknown>) {
        return {
          eq(col: string, val: unknown) {
            filters.push((r) => r[col] === val);
            return this;
          },
          then(resolve: (val: unknown) => void) {
            rlsState.tables[tableName] = rlsState.tables[tableName].map((r) => {
              if (checkRlsRead(r) && filters.every((f) => f(r))) {
                return { ...r, ...patch, updated_at: new Date().toISOString() };
              }
              return r;
            });
            resolve({ data: null, error: null });
          },
        };
      },
      delete() {
        return {
          eq(col: string, val: unknown) {
            filters.push((r) => r[col] === val);
            return this;
          },
          then(resolve: (val: unknown) => void) {
            rlsState.tables[tableName] = rlsState.tables[tableName].filter(
              (r) => !(checkRlsRead(r) && filters.every((f) => f(r)))
            );
            resolve({ data: null, error: null });
          },
        };
      },
      then(resolve: (val: unknown) => void) {
        const rows = rlsState.tables[tableName].filter(
          (r) => checkRlsRead(r) && filters.every((f) => f(r))
        );
        resolve({
          data: headOnly ? null : rows,
          count: countMode ? rows.length : undefined,
          error: null,
        });
      },
    };

    return builder;
  }

  const mockSupabaseClient = {
    from(tableName: string) {
      return makeRlsQuery(tableName);
    },
  };

  return { rlsState, mockSupabaseClient };
});

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: mockSupabaseClient,
  getSupabaseClient: () => mockSupabaseClient,
}));

import { clearUserLocalCache, db } from '../db/database';
import { createExpenseRepository } from '../db/repositories/expenseRepository';
import { createMealRepository } from '../db/repositories/mealRepository';
import {
  mapBudgetToDb,
  mapExpenseToDb,
  mapMealToDb,
  mapSettingsToDb,
} from '../services/mappers';
import { ensureCloudOnboarding, fetchAllUserCloudData } from '../services/supabaseDataService';
import { syncService } from '../services/syncService';
import {
  validateLoginInput,
  validatePasswordResetInput,
  validateSignupInput,
} from '../utils/validation';

function resetRlsTables() {
  rlsState.currentUid = null;
  for (const key of Object.keys(rlsState.tables)) {
    rlsState.tables[key] = [];
  }
}

describe('Auth Input Validation & Policy', () => {
  it('validates signup fields, email format, password complexity, and confirmation match', () => {
    const bad = validateSignupInput({
      fullName: 'A',
      email: 'invalid-email',
      password: 'weak',
      confirmPassword: 'other',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.fullName).toBeDefined();
    expect(bad.errors.email).toBeDefined();
    expect(bad.errors.password).toBeDefined();
    expect(bad.errors.confirmPassword).toBeDefined();

    const good = validateSignupInput({
      fullName: 'Muhammed',
      email: 'user@foodledger.in',
      password: 'Password1',
      confirmPassword: 'Password1',
    });
    expect(good.valid).toBe(true);
    expect(validateLoginInput({ email: 'user@foodledger.in', password: 'Password1' }).valid).toBe(true);
    expect(validatePasswordResetInput({ password: 'Password1', confirmPassword: 'Password1' }).valid).toBe(true);
  });
});

describe('Multi-User Onboarding, RLS Isolation & Offline Sync', () => {
  beforeEach(async () => {
    resetRlsTables();
    syncService.setActiveUserId(null);
    await clearUserLocalCache(db);
  });

  afterEach(async () => {
    syncService.setActiveUserId(null);
    await clearUserLocalCache(db);
    vi.restoreAllMocks();
  });

  it('TEST 1, 7 & 8: Initializes each new user once with ₹7,850 budget & 21 meals, isolates Account A vs Account B, and enforces RLS', async () => {
    const userA = '11111111-1111-4111-8111-111111111111';
    const userB = '22222222-2222-4222-8222-222222222222';

    // Onboard Account A
    rlsState.currentUid = userA;
    await ensureCloudOnboarding({
      userId: userA,
      email: 'a@example.com',
      fullName: 'Account A',
      referenceDateKey: '2026-11-28',
    });

    // Re-running onboarding must NOT duplicate meals
    await ensureCloudOnboarding({
      userId: userA,
      email: 'a@example.com',
      fullName: 'Account A',
      referenceDateKey: '2026-11-28',
    });

    const dataA = await fetchAllUserCloudData(userA);
    expect(dataA.meals).toHaveLength(21);
    expect(dataA.expenses).toHaveLength(0);
    expect(dataA.budget.weeklyLimit).toBe(7850);

    // Add an expense owned by Account A
    rlsState.tables.expenses.push(
      mapExpenseToDb(
        {
          id: crypto.randomUUID(),
          userId: userA,
          date: '2026-11-24',
          category: 'breakfast',
          mealName: 'Biscuit & Tea',
          amount: 10,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        userA
      ) as unknown as Record<string, unknown>
    );

    // Switch to Account B: RLS prevents Account B from seeing Account A's records
    rlsState.currentUid = userB;
    await ensureCloudOnboarding({
      userId: userB,
      email: 'b@example.com',
      fullName: 'Account B',
      referenceDateKey: '2026-11-28',
    });

    const bReadingA = await fetchAllUserCloudData(userA);
    expect(bReadingA.meals).toHaveLength(0);
    expect(bReadingA.expenses).toHaveLength(0);

    const dataB = await fetchAllUserCloudData(userB);
    expect(dataB.meals).toHaveLength(21);
    expect(dataB.expenses).toHaveLength(0);

    // Account B attempting to insert a meal claiming user_id = userA is blocked by RLS
    const rlsAttempt = await (mockSupabaseClient as never as {
      from: (t: string) => { insert: (p: unknown) => Promise<{ error: { message: string } | null }> };
    })
      .from('meals')
      .insert(
        mapMealToDb(
          {
            id: crypto.randomUUID(),
            date: '2026-11-24',
            category: 'lunch',
            name: 'Spoofed Meal',
            estimatedMin: 50,
            estimatedMax: 50,
            status: 'planned',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          userA
        )
      );
    expect(rlsAttempt.error?.message).toContain('row-level security');
  });

  it('TEST 6 & 9: Queues offline mutations, syncs on reconnect, raises explicit conflicts on newer cloud edits, and clears cache on logout', async () => {
    const userA = '33333333-3333-4333-8333-333333333333';
    rlsState.currentUid = userA;
    syncService.setActiveUserId(userA);

    await ensureCloudOnboarding({
      userId: userA,
      email: 'sync@example.com',
      fullName: 'Sync User',
      referenceDateKey: '2026-11-28',
    });

    // Simulate going offline
    const onlineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    const mealRepo = createMealRepository(db);
    const expenseRepo = createExpenseRepository(db);

    const meal = await mealRepo.create({
      date: '2026-11-28',
      category: 'dinner',
      name: 'Offline Dosa',
      estimatedMin: 30,
      estimatedMax: 30,
    });
    const exp = await expenseRepo.create({
      mealId: meal.id,
      date: '2026-11-28',
      category: 'dinner',
      mealName: 'Offline Dosa',
      amount: 35,
    });

    // Both mutations queued in IndexedDB syncQueue
    const queued = await db.syncQueue.where('userId').equals(userA).toArray();
    expect(queued).toHaveLength(2);

    // Simulate conflicting newer edit on cloud for a separate meal
    const conflictMealId = crypto.randomUUID();
    const olderBaseTime = '2026-11-28T10:00:00.000Z';
    const newerCloudTime = '2026-11-28T12:00:00.000Z';
    rlsState.tables.meals.push({
      ...mapMealToDb(
        {
          id: conflictMealId,
          userId: userA,
          date: '2026-11-28',
          category: 'lunch',
          name: 'Cloud Biriyani (Newer)',
          estimatedMin: 120,
          estimatedMax: 120,
          status: 'completed',
          createdAt: olderBaseTime,
          updatedAt: newerCloudTime,
        },
        userA
      ),
      updated_at: newerCloudTime,
    });

    await db.syncQueue.put({
      id: `meals:${conflictMealId}`,
      userId: userA,
      entity: 'meals',
      recordId: conflictMealId,
      action: 'upsert',
      baseUpdatedAt: olderBaseTime,
      createdAt: '2026-11-28T11:00:00.000Z',
      payload: {
        id: conflictMealId,
        userId: userA,
        date: '2026-11-28',
        category: 'lunch',
        name: 'Local Stale Meals',
        estimatedMin: 50,
        estimatedMax: 60,
        status: 'planned',
        createdAt: olderBaseTime,
        updatedAt: '2026-11-28T11:00:00.000Z',
      },
    });

    // Reconnect and sync
    onlineSpy.mockReturnValue(true);
    await syncService.syncNow(userA, db);

    // Offline meal & expense pushed to cloud; conflict detected instead of silent overwrite!
    expect(rlsState.tables.expenses.some((e) => e.id === exp.id)).toBe(true);
    const cloudConflictMeal = rlsState.tables.meals.find((m) => m.id === conflictMealId);
    expect(cloudConflictMeal?.name).toBe('Cloud Biriyani (Newer)');
    expect(syncService.getStatus().conflicts).toHaveLength(1);

    // Resolve conflict keeping cloud version
    await syncService.resolveConflict(`meals:${conflictMealId}`, 'cloud', db);
    expect(syncService.getStatus().conflicts).toHaveLength(0);

    // Logout purges local IndexedDB tables completely while cloud tables stay preserved
    syncService.setActiveUserId(null);
    await clearUserLocalCache(db);
    expect(await db.meals.count()).toBe(0);
    expect(await db.expenses.count()).toBe(0);
    expect(await db.syncQueue.count()).toBe(0);
    expect(rlsState.tables.expenses.some((e) => e.id === exp.id)).toBe(true);

    // Verify mappers round-trip budget & settings cleanly
    const budgetRow = mapBudgetToDb(
      { id: crypto.randomUUID(), weeklyLimit: 7850, warningThreshold: 80, currency: 'INR' },
      userA
    );
    expect(budgetRow.weekly_limit).toBe(7850);
    const settingsRow = mapSettingsToDb(
      {
        id: crypto.randomUUID(),
        appName: 'FoodLedger',
        profileLabel: 'Account A',
        currency: 'INR',
        weekStartDay: 'monday',
        theme: 'dark',
        dateFormat: 'DD MMM YYYY',
        browserNotifications: false,
        seededInitialPlan: true,
        updatedAt: new Date().toISOString(),
      },
      userA
    );
    expect(settingsRow.seeded_initial_plan).toBe(true);
  });
});
