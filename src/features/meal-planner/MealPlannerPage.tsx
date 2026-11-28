import { useMemo, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Plus,
  ReceiptIndianRupee,
  RotateCcw,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { useFoodLedger } from '../../app/providers';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { DashboardSkeleton } from '../../components/ui/Skeleton';
import { mealRepository } from '../../db/repositories/mealRepository';
import { useToast } from '../../hooks/useToast';
import type { Meal, MealCategory, MealStatus } from '../../types/models';
import {
  buildWeekDaySummaries,
  getMealCompletionStats,
  getMealExpensesTotal,
  getWeeklyActualExpenses,
  getWeeklyEstimatedRange,
} from '../../utils/calculations';
import { formatEstimateRange, formatINR } from '../../utils/currency';
import { addDays, formatShortDate, getDayName, getWeekDays } from '../../utils/dates';

const CATEGORY_LABELS: Record<MealCategory, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
};

export function MealPlannerPage() {
  const {
    isReady,
    meals,
    expenses,
    todayKey,
    selectedWeekStart,
    openMealModal,
    openExpenseModal,
  } = useFoodLedger();
  const { showToast } = useToast();

  const [mealToDelete, setMealToDelete] = useState<Meal | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const weekDays = useMemo(() => getWeekDays(selectedWeekStart), [selectedWeekStart]);
  const daySummaries = useMemo(
    () => buildWeekDaySummaries(meals, expenses, selectedWeekStart),
    [meals, expenses, selectedWeekStart]
  );

  const weekMeals = useMemo(() => daySummaries.flatMap((d) => d.meals), [daySummaries]);
  const weeklyEst = useMemo(
    () => getWeeklyEstimatedRange(meals, selectedWeekStart),
    [meals, selectedWeekStart]
  );
  const weeklyActual = useMemo(
    () => getWeeklyActualExpenses(expenses, selectedWeekStart),
    [expenses, selectedWeekStart]
  );
  const stats = useMemo(() => getMealCompletionStats(weekMeals), [weekMeals]);

  const handleStatusChange = async (meal: Meal, status: MealStatus) => {
    await mealRepository.setStatus(meal.id, status);
    showToast(`${meal.name} marked as ${status === 'planned' ? 'pending' : status}.`);
  };

  const handleDuplicate = async (meal: Meal) => {
    await mealRepository.duplicate(meal.id);
    showToast(`Duplicated "${meal.name}" on ${getDayName(meal.date)}.`);
  };

  const handleCopyPreviousDay = async (targetDate: string) => {
    const prevDate = addDays(targetDate, -1);
    const copied = await mealRepository.copyDayPlan(prevDate, targetDate, false);
    if (copied.length === 0) {
      showToast(`No meals found on ${getDayName(prevDate)} to copy.`, 'info');
    } else {
      showToast(`Copied ${copied.length} meal(s) from ${getDayName(prevDate)}.`);
    }
  };

  const handleApplyDefaultTemplate = async () => {
    setBusyAction(true);
    try {
      await mealRepository.applyTemplateToWeek(selectedWeekStart, weekMeals.length > 0);
      showToast('Applied standard weekly meal plan.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCopyPreviousWeek = async () => {
    setBusyAction(true);
    try {
      const copied = await mealRepository.copyPreviousWeek(selectedWeekStart, false);
      if (copied.length === 0) {
        showToast('Previous week has no planned meals to copy.', 'info');
      } else {
        showToast(`Copied ${copied.length} meals from previous week.`);
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!mealToDelete) return;
    setBusyAction(true);
    try {
      await mealRepository.remove(mealToDelete.id);
      showToast(`Deleted "${mealToDelete.name}". Historical expenses remain intact.`);
      setMealToDelete(null);
    } finally {
      setBusyAction(false);
    }
  };

  if (!isReady) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Weekly Meal Planner</h1>
          <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Plan Breakfast, Lunch, and Dinner. Edits never overwrite past financial transactions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleCopyPreviousWeek()}
            className="fl-btn fl-btn-secondary"
          >
            <Copy className="h-4 w-4" />
            Copy Prev Week
          </button>
          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleApplyDefaultTemplate()}
            className="fl-btn fl-btn-secondary"
          >
            <RotateCcw className="h-4 w-4" />
            {weekMeals.length === 0 ? 'Apply Standard Plan' : 'Reset to Standard Plan'}
          </button>
          <button
            type="button"
            onClick={() => openMealModal({ defaultDate: weekDays.includes(todayKey) ? todayKey : weekDays[0] })}
            className="fl-btn fl-btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add Meal
          </button>
        </div>
      </div>

      {/* Weekly Estimate Summary Banner */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="fl-card p-4">
          <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Weekly Estimated Range
          </div>
          <div className="mt-1 text-xl font-bold tabular-nums">
            {formatEstimateRange(weeklyEst.min, weeklyEst.max)}
          </div>
          <div className="mt-0.5 text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            Min {formatINR(weeklyEst.min)} · Max {formatINR(weeklyEst.max)}
          </div>
        </div>

        <div className="fl-card p-4">
          <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            4-Week Projected Estimate
          </div>
          <div className="mt-1 text-xl font-bold tabular-nums">
            {formatEstimateRange(weeklyEst.fourWeekMin, weeklyEst.fourWeekMax)}
          </div>
          <div className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            Calculated dynamically from meals
          </div>
        </div>

        <div className="fl-card p-4">
          <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Actual Weekly Spending
          </div>
          <div className="mt-1 text-xl font-bold tabular-nums" style={{ color: 'var(--accent-primary)' }}>
            {formatINR(weeklyActual)}
          </div>
          <div className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            Separate from estimated costs
          </div>
        </div>

        <div className="fl-card p-4">
          <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Meal Status Progress
          </div>
          <div className="mt-1 text-xl font-bold tabular-nums">
            {stats.completed} / {stats.total} completed
          </div>
          <div className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {stats.planned} pending · {stats.skipped} skipped
          </div>
        </div>
      </section>

      {weekMeals.length === 0 ? (
        <EmptyState
          icon={CalendarPlus}
          title="No meals planned for this week"
          description="Apply your standard 7-day meal template, copy last week's meals, or add individual meals."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => void handleApplyDefaultTemplate()}
                className="fl-btn fl-btn-primary"
              >
                Apply Standard 7-Day Plan
              </button>
              <button
                type="button"
                onClick={() => openMealModal({ defaultDate: weekDays[0] })}
                className="fl-btn fl-btn-secondary"
              >
                Add First Meal
              </button>
            </div>
          }
        />
      ) : (
        <div className="space-y-4">
          {daySummaries.map((day) => {
            const isToday = day.date === todayKey;
            return (
              <section
                key={day.date}
                aria-label={`${getDayName(day.date)} meal plan`}
                className="fl-card p-4 sm:p-5"
                style={{
                  borderColor: isToday ? 'var(--accent-primary)' : 'var(--border-color)',
                }}
              >
                {/* Day Header */}
                <div className="flex flex-col gap-3 border-b pb-3.5 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: 'var(--border-color)' }}>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-base font-bold">{getDayName(day.date)}</h2>
                    <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {formatShortDate(day.date)}
                    </span>
                    {isToday && <Badge tone="success">Today</Badge>}
                    <Badge tone="neutral">
                      Est: {formatEstimateRange(day.estimatedMin, day.estimatedMax)}
                    </Badge>
                    <Badge tone={day.actualSpent > 0 ? 'success' : 'neutral'}>
                      Actual: {formatINR(day.actualSpent)}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyPreviousDay(day.date)}
                      className="fl-btn fl-btn-secondary !min-h-[36px] !px-2.5 text-xs"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy Prev Day
                    </button>
                    <button
                      type="button"
                      onClick={() => openMealModal({ defaultDate: day.date })}
                      className="fl-btn fl-btn-secondary !min-h-[36px] !px-2.5 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Meal
                    </button>
                  </div>
                </div>

                {/* Meals Grid by Category */}
                <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-3">
                  {(['breakfast', 'lunch', 'dinner'] as MealCategory[]).map((cat) => {
                    const catMeals = day.meals.filter((m) => m.category === cat);
                    return (
                      <div
                        key={cat}
                        className="rounded-xl border p-3"
                        style={{
                          backgroundColor: 'var(--bg-secondary)',
                          borderColor: 'var(--border-color)',
                        }}
                      >
                        <div className="mb-2.5 flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                            {CATEGORY_LABELS[cat]}
                          </span>
                          <button
                            type="button"
                            onClick={() => openMealModal({ defaultDate: day.date, defaultCategory: cat })}
                            aria-label={`Add ${cat} for ${getDayName(day.date)}`}
                            className="rounded-md p-1 text-xs hover:opacity-80"
                            style={{ color: 'var(--accent-primary)' }}
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>

                        {catMeals.length === 0 ? (
                          <p className="py-3 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
                            No {cat} planned
                          </p>
                        ) : (
                          <div className="space-y-2.5">
                            {catMeals.map((meal) => {
                              const actualForMeal = getMealExpensesTotal(expenses, meal.id);
                              return (
                                <div
                                  key={meal.id}
                                  className="rounded-xl border p-3 space-y-2.5"
                                  style={{
                                    backgroundColor: 'var(--bg-card)',
                                    borderColor: 'var(--border-color)',
                                  }}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="font-semibold text-sm leading-snug">
                                        {meal.name}
                                      </div>
                                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                                        <span style={{ color: 'var(--text-secondary)' }}>
                                          Est: {formatEstimateRange(meal.estimatedMin, meal.estimatedMax)}
                                        </span>
                                        {actualForMeal > 0 && (
                                          <span className="font-semibold" style={{ color: 'var(--accent-primary)' }}>
                                            Actual: {formatINR(actualForMeal)}
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    <Badge
                                      tone={
                                        meal.status === 'completed'
                                          ? 'success'
                                          : meal.status === 'skipped'
                                            ? 'warning'
                                            : 'neutral'
                                      }
                                    >
                                      {meal.status === 'planned' ? 'Pending' : meal.status}
                                    </Badge>
                                  </div>

                                  {meal.notes && (
                                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                                      {meal.notes}
                                    </p>
                                  )}

                                  {/* Status & Actions */}
                                  <div className="flex flex-wrap items-center justify-between gap-1.5 border-t pt-2" style={{ borderColor: 'var(--border-color)' }}>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => void handleStatusChange(meal, 'planned')}
                                        title="Mark Pending (Planned)"
                                        aria-label={`Mark ${meal.name} pending`}
                                        aria-pressed={meal.status === 'planned'}
                                        className="rounded-lg border p-1.5 text-xs transition-colors"
                                        style={{
                                          borderColor:
                                            meal.status === 'planned'
                                              ? 'var(--accent-primary)'
                                              : 'var(--border-color)',
                                          color:
                                            meal.status === 'planned'
                                              ? 'var(--accent-primary)'
                                              : 'var(--text-secondary)',
                                        }}
                                      >
                                        <Clock className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void handleStatusChange(meal, 'completed')}
                                        title="Mark Completed"
                                        aria-label={`Mark ${meal.name} completed`}
                                        aria-pressed={meal.status === 'completed'}
                                        className="rounded-lg border p-1.5 text-xs transition-colors"
                                        style={{
                                          borderColor:
                                            meal.status === 'completed'
                                              ? 'var(--accent-primary)'
                                              : 'var(--border-color)',
                                          backgroundColor:
                                            meal.status === 'completed'
                                              ? 'var(--accent-muted)'
                                              : 'transparent',
                                          color:
                                            meal.status === 'completed'
                                              ? 'var(--accent-primary)'
                                              : 'var(--text-secondary)',
                                        }}
                                      >
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void handleStatusChange(meal, 'skipped')}
                                        title="Mark Skipped"
                                        aria-label={`Mark ${meal.name} skipped`}
                                        aria-pressed={meal.status === 'skipped'}
                                        className="rounded-lg border p-1.5 text-xs transition-colors"
                                        style={{
                                          borderColor:
                                            meal.status === 'skipped'
                                              ? 'var(--warning)'
                                              : 'var(--border-color)',
                                          backgroundColor:
                                            meal.status === 'skipped'
                                              ? 'var(--warning-muted)'
                                              : 'transparent',
                                          color:
                                            meal.status === 'skipped'
                                              ? 'var(--warning)'
                                              : 'var(--text-secondary)',
                                        }}
                                      >
                                        <SkipForward className="h-3.5 w-3.5" />
                                      </button>
                                    </div>

                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => openExpenseModal({ defaultMeal: meal })}
                                        title="Record actual expense"
                                        aria-label={`Record expense for ${meal.name}`}
                                        className="rounded-lg border px-2 py-1 text-xs font-medium"
                                        style={{
                                          borderColor: 'var(--border-color)',
                                          color: 'var(--accent-primary)',
                                        }}
                                      >
                                        <ReceiptIndianRupee className="inline h-3.5 w-3.5 mr-1" />
                                        Pay
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void handleDuplicate(meal)}
                                        title="Duplicate meal"
                                        aria-label={`Duplicate ${meal.name}`}
                                        className="rounded-lg border p-1.5"
                                        style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
                                      >
                                        <Copy className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openMealModal({ editingMeal: meal })}
                                        title="Edit meal"
                                        aria-label={`Edit ${meal.name}`}
                                        className="rounded-lg border p-1.5"
                                        style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
                                      >
                                        <Edit3 className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setMealToDelete(meal)}
                                        title="Delete meal"
                                        aria-label={`Delete ${meal.name}`}
                                        className="rounded-lg border p-1.5"
                                        style={{ borderColor: 'var(--border-color)', color: 'var(--danger)' }}
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(mealToDelete)}
        onClose={() => setMealToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Planned Meal"
        description={`Are you sure you want to remove "${mealToDelete?.name}" from ${
          mealToDelete ? getDayName(mealToDelete.date) : ''
        }? Any actual expenses already recorded will remain untouched.`}
        confirmLabel="Delete Meal"
        loading={busyAction}
      />
    </div>
  );
}
