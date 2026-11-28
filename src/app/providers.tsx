import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ExpenseFormModal } from '../components/forms/ExpenseFormModal';
import { MealFormModal } from '../components/forms/MealFormModal';
import { Dialog } from '../components/ui/Dialog';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { settingsRepository } from '../db/repositories/settingsRepository';
import { useFoodLedgerData, type FoodLedgerState } from '../hooks/useFoodLedgerData';
import { ToastProvider, useToast } from '../hooks/useToast';
import { syncService } from '../services/syncService';
import type { Expense, Meal, MealCategory } from '../types/models';
import { getBudgetStatus, getWeeklyActualExpenses, type BudgetStatusSummary } from '../utils/calculations';
import { addDays, getWeekStart, toLocalDateKey } from '../utils/dates';

interface MealModalOptions {
  editingMeal?: Meal | null;
  defaultDate?: string;
  defaultCategory?: MealCategory;
}

interface ExpenseModalOptions {
  editingExpense?: Expense | null;
  defaultMeal?: Meal | null;
  defaultDate?: string;
}

interface FoodLedgerContextValue extends FoodLedgerState {
  todayKey: string;
  selectedWeekStart: string;
  setSelectedWeekStart: (weekStart: string) => void;
  goToPreviousWeek: () => void;
  goToNextWeek: () => void;
  goToCurrentWeek: () => void;
  weeklyBudgetStatus: BudgetStatusSummary;
  toggleTheme: () => Promise<void>;
  openMealModal: (opts?: MealModalOptions) => void;
  openExpenseModal: (opts?: ExpenseModalOptions) => void;
  syncNow: () => Promise<void>;
  resolveSyncConflict: (conflictId: string, resolution: 'cloud' | 'local') => Promise<void>;
}

const FoodLedgerContext = createContext<FoodLedgerContextValue | null>(null);

function FoodLedgerStateProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const state = useFoodLedgerData();
  const todayKey = useMemo(() => toLocalDateKey(), []);
  const [selectedWeekStart, setSelectedWeekStart] = useState<string>(() =>
    getWeekStart(toLocalDateKey(), 'monday')
  );

  // Sync week start day preference when settings change
  useEffect(() => {
    if (!state.isReady) return;
    setSelectedWeekStart((prev) => getWeekStart(prev, state.settings.weekStartDay));
  }, [state.isReady, state.settings.weekStartDay]);

  // Sync HTML theme class & meta theme-color
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', state.settings.theme === 'light' ? '#F5F7F5' : '#090D0B');
    }
  }, [state.settings.theme]);

  const [mealModal, setMealModal] = useState<{
    open: boolean;
    opts?: MealModalOptions;
  }>({ open: false });

  const [expenseModal, setExpenseModal] = useState<{
    open: boolean;
    opts?: ExpenseModalOptions;
  }>({ open: false });

  const openMealModal = useCallback((opts?: MealModalOptions) => {
    setMealModal({ open: true, opts });
  }, []);

  const openExpenseModal = useCallback((opts?: ExpenseModalOptions) => {
    setExpenseModal({ open: true, opts });
  }, []);

  // Keyboard shortcuts: Alt+M (Add Meal), Alt+E (Record Expense)
  useEffect(() => {
    if (!user) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isInput) return;

      if (e.altKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        openMealModal({ defaultDate: todayKey });
      } else if (e.altKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        openExpenseModal({ defaultDate: todayKey });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user, openExpenseModal, openMealModal, todayKey]);

  const weeklyBudgetStatus = useMemo(() => {
    const spent = getWeeklyActualExpenses(state.expenses, selectedWeekStart);
    return getBudgetStatus(
      state.budget.weeklyLimit,
      spent,
      state.budget.warningThreshold
    );
  }, [state.expenses, state.budget, selectedWeekStart]);

  const toggleTheme = useCallback(async () => {
    const next = state.settings.theme === 'dark' ? 'light' : 'dark';
    await settingsRepository.update({ theme: next });
  }, [state.settings.theme]);

  const goToPreviousWeek = useCallback(() => {
    setSelectedWeekStart((prev) => addDays(prev, -7));
  }, []);

  const goToNextWeek = useCallback(() => {
    setSelectedWeekStart((prev) => addDays(prev, 7));
  }, []);

  const goToCurrentWeek = useCallback(() => {
    setSelectedWeekStart(getWeekStart(todayKey, state.settings.weekStartDay));
  }, [todayKey, state.settings.weekStartDay]);

  const syncNow = useCallback(async () => {
    if (!user) return;
    await syncService.syncNow(user.id);
    showToast('Cloud data synchronized.');
  }, [user, showToast]);

  const resolveSyncConflict = useCallback(
    async (conflictId: string, resolution: 'cloud' | 'local') => {
      await syncService.resolveConflict(conflictId, resolution);
      showToast(
        resolution === 'cloud'
          ? 'Kept latest cloud version.'
          : 'Updated cloud with local changes.'
      );
    },
    [showToast]
  );

  const value: FoodLedgerContextValue = {
    ...state,
    todayKey,
    selectedWeekStart,
    setSelectedWeekStart,
    goToPreviousWeek,
    goToNextWeek,
    goToCurrentWeek,
    weeklyBudgetStatus,
    toggleTheme,
    openMealModal,
    openExpenseModal,
    syncNow,
    resolveSyncConflict,
  };

  const activeConflict = state.syncStatus.conflicts[0] ?? null;

  return (
    <FoodLedgerContext.Provider value={value}>
      {children}
      {user && (
        <>
          <MealFormModal
            open={mealModal.open}
            onClose={() => setMealModal({ open: false })}
            editingMeal={mealModal.opts?.editingMeal}
            defaultDate={mealModal.opts?.defaultDate ?? todayKey}
            defaultCategory={mealModal.opts?.defaultCategory}
          />
          <ExpenseFormModal
            open={expenseModal.open}
            onClose={() => setExpenseModal({ open: false })}
            meals={state.meals}
            editingExpense={expenseModal.opts?.editingExpense}
            defaultMeal={expenseModal.opts?.defaultMeal}
            defaultDate={mealModal.opts?.defaultDate ?? todayKey}
          />
          <Dialog
            open={Boolean(activeConflict)}
            onClose={() => undefined}
            title="Sync Conflict Detected"
            subtitle="Newer cloud changes exist for this record. Choose which version to keep."
          >
            {activeConflict && (
              <div className="space-y-4 text-xs">
                <div className="font-semibold text-sm">
                  {activeConflict.label} ({activeConflict.entity})
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border p-3" style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-secondary)' }}>
                    <div className="font-semibold mb-1">Local Offline Edit</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      Updated: {new Date(activeConflict.localUpdatedAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-xl border p-3" style={{ borderColor: 'var(--accent-primary)', backgroundColor: 'var(--accent-muted)' }}>
                    <div className="font-semibold mb-1">Cloud Version (Newer)</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      Updated: {new Date(activeConflict.cloudUpdatedAt).toLocaleString()}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => void resolveSyncConflict(activeConflict.id, 'local')}
                    className="fl-btn fl-btn-secondary"
                  >
                    Overwrite with Local
                  </button>
                  <button
                    type="button"
                    onClick={() => void resolveSyncConflict(activeConflict.id, 'cloud')}
                    className="fl-btn fl-btn-primary"
                  >
                    Keep Cloud Version
                  </button>
                </div>
              </div>
            )}
          </Dialog>
        </>
      )}
    </FoodLedgerContext.Provider>
  );
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <AuthProvider>
        <FoodLedgerStateProvider>{children}</FoodLedgerStateProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export function useFoodLedger(): FoodLedgerContextValue {
  const ctx = useContext(FoodLedgerContext);
  if (!ctx) {
    throw new Error('useFoodLedger must be used inside AppProviders');
  }
  return ctx;
}
