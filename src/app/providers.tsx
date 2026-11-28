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
import { settingsRepository } from '../db/repositories/settingsRepository';
import { useFoodLedgerData, type FoodLedgerState } from '../hooks/useFoodLedgerData';
import { ToastProvider } from '../hooks/useToast';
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
}

const FoodLedgerContext = createContext<FoodLedgerContextValue | null>(null);

function FoodLedgerStateProvider({ children }: { children: ReactNode }) {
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
  }, [openExpenseModal, openMealModal, todayKey]);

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
  };

  return (
    <FoodLedgerContext.Provider value={value}>
      {children}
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
        defaultDate={expenseModal.opts?.defaultDate ?? todayKey}
      />
    </FoodLedgerContext.Provider>
  );
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <FoodLedgerStateProvider>{children}</FoodLedgerStateProvider>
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
