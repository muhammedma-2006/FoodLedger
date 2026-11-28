import type { SupabaseClient } from '@supabase/supabase-js';
import {
  buildMealsForWeekFromTemplate,
  createDefaultBudget,
  createDefaultSettings,
} from '../db/seed';
import { getSupabaseClient } from '../lib/supabase';
import type {
  AppSettings,
  Budget,
  Expense,
  JournalEntry,
  Meal,
  SyncEntityType,
  UserProfile,
} from '../types/models';
import { getWeekStart, toLocalDateKey } from '../utils/dates';
import {
  mapBudgetFromDb,
  mapBudgetToDb,
  mapExpenseFromDb,
  mapExpenseToDb,
  mapJournalFromDb,
  mapJournalToDb,
  mapMealFromDb,
  mapMealToDb,
  mapProfileFromDb,
  mapSettingsFromDb,
  mapSettingsToDb,
  type DbBudgetRow,
  type DbExpenseRow,
  type DbJournalRow,
  type DbMealRow,
  type DbProfileRow,
  type DbSettingsRow,
} from './mappers';

export interface CloudSnapshot {
  meals: Meal[];
  expenses: Expense[];
  budget: Budget;
  journalEntries: JournalEntry[];
  settings: AppSettings;
}

export async function fetchUserProfile(
  userId: string,
  client: SupabaseClient = getSupabaseClient()
): Promise<UserProfile | null> {
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle<DbProfileRow>();
  if (error) throw error;
  return data ? mapProfileFromDb(data) : null;
}

export async function upsertUserProfile(
  profile: { id: string; fullName: string; email: string; avatarUrl?: string },
  client: SupabaseClient = getSupabaseClient()
): Promise<UserProfile> {
  const { data, error } = await client
    .from('profiles')
    .upsert(
      {
        id: profile.id,
        full_name: profile.fullName.trim(),
        email: profile.email,
        avatar_url: profile.avatarUrl ?? null,
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single<DbProfileRow>();

  if (error) throw error;
  return mapProfileFromDb(data);
}

/**
 * Ensures a newly verified/logged-in user has:
 * 1) profile, 2) default ₹7,850 budget, 3) user_settings,
 * 4) the 7-day FoodLedger meal template seeded ONCE (only if seeded_initial_plan is false and meals count is 0),
 * 5) zero actual expenses.
 */
export async function ensureCloudOnboarding(
  params: {
    userId: string;
    email: string;
    fullName?: string;
    avatarUrl?: string;
    referenceDateKey?: string;
  },
  client: SupabaseClient = getSupabaseClient()
): Promise<void> {
  const { userId, email, fullName, avatarUrl, referenceDateKey = toLocalDateKey() } = params;
  const displayName =
    fullName?.trim() || (email ? email.split('@')[0] : 'My Food Account');

  // 1. Ensure profile
  const existingProfile = await client
    .from('profiles')
    .select('id')
    .eq('id', userId)
    .maybeSingle();
  if (existingProfile.error) throw existingProfile.error;
  if (!existingProfile.data) {
    const { error } = await client.from('profiles').insert({
      id: userId,
      full_name: displayName,
      email,
      avatar_url: avatarUrl ?? null,
    });
    if (error) throw error;
  }

  // 2. Ensure default ₹7,850 budget
  const existingBudget = await client
    .from('budgets')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();
  if (existingBudget.error) throw existingBudget.error;
  if (!existingBudget.data) {
    const defBudget = createDefaultBudget(userId, crypto.randomUUID());
    const { error } = await client.from('budgets').insert(mapBudgetToDb(defBudget, userId));
    if (error) throw error;
  }

  // 3. Ensure user_settings & seed default 7-day meal plan once
  const existingSettingsRes = await client
    .from('user_settings')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle<DbSettingsRow>();
  if (existingSettingsRes.error) throw existingSettingsRes.error;

  let settingsRow = existingSettingsRes.data;
  if (!settingsRow) {
    const defSettings = createDefaultSettings(userId, crypto.randomUUID(), displayName);
    const { data, error } = await client
      .from('user_settings')
      .insert(mapSettingsToDb(defSettings, userId))
      .select('*')
      .single<DbSettingsRow>();
    if (error) throw error;
    settingsRow = data;
  }

  if (!settingsRow.seeded_initial_plan) {
    const { count, error: countError } = await client
      .from('meals')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId);
    if (countError) throw countError;

    if ((count ?? 0) === 0) {
      const weekStart = getWeekStart(referenceDateKey, settingsRow.week_start_day);
      const initialMeals = buildMealsForWeekFromTemplate(weekStart, false, userId);
      const rows = initialMeals.map((m) => mapMealToDb(m, userId));
      const { error: insertMealsErr } = await client.from('meals').insert(rows);
      if (insertMealsErr) throw insertMealsErr;
    }

    const { error: markSeededErr } = await client
      .from('user_settings')
      .update({ seeded_initial_plan: true })
      .eq('id', settingsRow.id)
      .eq('user_id', userId);
    if (markSeededErr) throw markSeededErr;
  }
}

export async function fetchAllUserCloudData(
  userId: string,
  client: SupabaseClient = getSupabaseClient()
): Promise<CloudSnapshot> {
  const [mealsRes, expensesRes, budgetsRes, journalRes, settingsRes] = await Promise.all([
    client.from('meals').select('*').eq('user_id', userId).order('date', { ascending: true }),
    client.from('expenses').select('*').eq('user_id', userId).order('date', { ascending: false }),
    client.from('budgets').select('*').eq('user_id', userId).maybeSingle<DbBudgetRow>(),
    client.from('journal_entries').select('*').eq('user_id', userId).order('date', { ascending: false }),
    client.from('user_settings').select('*').eq('user_id', userId).maybeSingle<DbSettingsRow>(),
  ]);

  if (mealsRes.error) throw mealsRes.error;
  if (expensesRes.error) throw expensesRes.error;
  if (budgetsRes.error) throw budgetsRes.error;
  if (journalRes.error) throw journalRes.error;
  if (settingsRes.error) throw settingsRes.error;

  return {
    meals: (mealsRes.data as DbMealRow[]).map(mapMealFromDb),
    expenses: (expensesRes.data as DbExpenseRow[]).map(mapExpenseFromDb),
    budget: budgetsRes.data
      ? mapBudgetFromDb(budgetsRes.data)
      : createDefaultBudget(userId, crypto.randomUUID()),
    journalEntries: (journalRes.data as DbJournalRow[]).map(mapJournalFromDb),
    settings: settingsRes.data
      ? mapSettingsFromDb(settingsRes.data)
      : createDefaultSettings(userId, crypto.randomUUID()),
  };
}

export async function fetchCloudRecordById(
  entity: SyncEntityType,
  recordId: string,
  userId: string,
  client: SupabaseClient = getSupabaseClient()
): Promise<Record<string, unknown> | null> {
  const { data, error } = await client
    .from(entity)
    .select('*')
    .eq('id', recordId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return (data as Record<string, unknown> | null) ?? null;
}

export async function upsertCloudEntity(
  entity: SyncEntityType,
  userId: string,
  payload: Record<string, unknown>,
  client: SupabaseClient = getSupabaseClient()
): Promise<Record<string, unknown>> {
  let dbPayload: Record<string, unknown>;
  if (entity === 'meals') dbPayload = mapMealToDb(payload as unknown as Meal, userId) as unknown as Record<string, unknown>;
  else if (entity === 'expenses') dbPayload = mapExpenseToDb(payload as unknown as Expense, userId) as unknown as Record<string, unknown>;
  else if (entity === 'budgets') dbPayload = mapBudgetToDb(payload as unknown as Budget, userId) as unknown as Record<string, unknown>;
  else if (entity === 'journal_entries') dbPayload = mapJournalToDb(payload as unknown as JournalEntry, userId) as unknown as Record<string, unknown>;
  else dbPayload = mapSettingsToDb(payload as unknown as AppSettings, userId) as unknown as Record<string, unknown>;

  const onConflict = entity === 'budgets' || entity === 'user_settings' ? 'user_id' : 'id';
  const { data, error } = await client
    .from(entity)
    .upsert(dbPayload, { onConflict })
    .select('*')
    .single();
  if (error) throw error;
  return data as Record<string, unknown>;
}

export async function deleteCloudEntity(
  entity: SyncEntityType,
  recordId: string,
  userId: string,
  client: SupabaseClient = getSupabaseClient()
): Promise<void> {
  const { error } = await client.from(entity).delete().eq('id', recordId).eq('user_id', userId);
  if (error) throw error;
}
