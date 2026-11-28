import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  Plus,
  ReceiptIndianRupee,
  SkipForward,
  Wallet,
} from 'lucide-react';
import { useFoodLedger } from '../../app/providers';
import { WeeklySpendingChart } from '../../components/charts/WeeklySpendingChart';
import { Badge } from '../../components/ui/Badge';
import { Dialog } from '../../components/ui/Dialog';
import { DashboardSkeleton } from '../../components/ui/Skeleton';
import { mealRepository } from '../../db/repositories/mealRepository';
import { useToast } from '../../hooks/useToast';
import type { Meal, MealStatus } from '../../types/models';
import {
  buildWeekDaySummaries,
  getEstimatedVsActualDifference,
  getMealCompletionStats,
  getMealExpensesTotal,
  getWeeklyActualExpenses,
  getWeeklyEstimatedRange,
} from '../../utils/calculations';
import { formatEstimateRange, formatINR } from '../../utils/currency';
import { formatDateKey, formatShortDate, getDayName, getWeekDays } from '../../utils/dates';

export function DashboardPage() {
  const {
    isReady,
    meals,
    expenses,
    budget,
    settings,
    todayKey,
    selectedWeekStart,
    weeklyBudgetStatus,
    openMealModal,
    openExpenseModal,
  } = useFoodLedger();
  const { showToast } = useToast();
  const [inspectingMeal, setInspectingMeal] = useState<Meal | null>(null);

  const weekDays = useMemo(() => getWeekDays(selectedWeekStart), [selectedWeekStart]);
  const weekDaysSet = useMemo(() => new Set(weekDays), [weekDays]);

  const weekMeals = useMemo(
    () => meals.filter((m) => weekDaysSet.has(m.date)),
    [meals, weekDaysSet]
  );

  const weekSummaries = useMemo(
    () => buildWeekDaySummaries(meals, expenses, selectedWeekStart),
    [meals, expenses, selectedWeekStart]
  );

  const weeklyActual = useMemo(
    () => getWeeklyActualExpenses(expenses, selectedWeekStart),
    [expenses, selectedWeekStart]
  );

  const weeklyEstimate = useMemo(
    () => getWeeklyEstimatedRange(meals, selectedWeekStart),
    [meals, selectedWeekStart]
  );

  const completionStats = useMemo(() => getMealCompletionStats(weekMeals), [weekMeals]);

  const inspectingMealLive = useMemo(
    () => (inspectingMeal ? meals.find((m) => m.id === inspectingMeal.id) ?? inspectingMeal : null),
    [meals, inspectingMeal]
  );

  const inspectingMealExpenses = useMemo(() => {
    if (!inspectingMealLive) return [];
    return expenses.filter((e) => e.mealId === inspectingMealLive.id);
  }, [expenses, inspectingMealLive]);

  const handleStatusChange = async (meal: Meal, status: MealStatus) => {
    await mealRepository.setStatus(meal.id, status);
    showToast(`${meal.name} marked as ${status}.`);
  };

  if (!isReady) {
    return <DashboardSkeleton />;
  }

  const progressWidth = Math.min(weeklyBudgetStatus.utilizationPct, 100);
  const progressColor =
    weeklyBudgetStatus.state === 'exceeded' || weeklyBudgetStatus.state === 'at_limit'
      ? 'var(--danger)'
      : weeklyBudgetStatus.state === 'warning'
        ? 'var(--warning)'
        : 'var(--accent-primary)';

  return (
    <div className="space-y-6">
      {/* Page Title & Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Dashboard</h1>
          <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Weekly food plan vs actual rupee ledger. Estimates never alter your actual spend.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openMealModal({ defaultDate: todayKey })}
            className="fl-btn fl-btn-secondary"
          >
            <Plus className="h-4 w-4" />
            Add Meal
          </button>
          <button
            type="button"
            onClick={() => openExpenseModal({ defaultDate: todayKey })}
            className="fl-btn fl-btn-primary"
          >
            <ReceiptIndianRupee className="h-4 w-4" />
            Record Expense
          </button>
          <Link to="/planner" className="fl-btn fl-btn-secondary">
            <CalendarDays className="h-4 w-4" />
            Edit Weekly Plan
          </Link>
          <Link to="/analytics" className="fl-btn fl-btn-secondary">
            <BarChart3 className="h-4 w-4" />
            View Analytics
          </Link>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <section aria-label="Weekly summary metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="fl-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Weekly Budget
            </span>
            <Wallet className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{formatINR(budget.weeklyLimit)}</div>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
            Alert threshold at {budget.warningThreshold}%
          </p>
        </div>

        <div className="fl-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Actual Spending
            </span>
            <ReceiptIndianRupee className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{formatINR(weeklyActual)}</div>
          <p className="mt-1 text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            Planned est.: {formatEstimateRange(weeklyEstimate.min, weeklyEstimate.max)}
          </p>
        </div>

        <div className="fl-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Remaining Budget
            </span>
            <Badge
              tone={
                weeklyBudgetStatus.state === 'exceeded' || weeklyBudgetStatus.state === 'at_limit'
                  ? 'danger'
                  : weeklyBudgetStatus.state === 'warning'
                    ? 'warning'
                    : 'success'
              }
            >
              {weeklyBudgetStatus.utilizationPct}% used
            </Badge>
          </div>
          <div
            className="mt-2 text-2xl font-bold tabular-nums"
            style={{
              color:
                weeklyBudgetStatus.remaining < 0 ? 'var(--danger)' : 'var(--text-primary)',
            }}
          >
            {formatINR(weeklyBudgetStatus.remaining)}
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {weeklyBudgetStatus.overspent > 0
              ? `Overspent by ${formatINR(weeklyBudgetStatus.overspent)}`
              : 'Available for this week'}
          </p>
        </div>

        <div className="fl-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Completed Meals
            </span>
            <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">
            {completionStats.completed} / {completionStats.total}
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {completionStats.planned} planned · {completionStats.skipped} skipped
          </p>
        </div>
      </section>

      {/* Spending Overview Chart & Budget Status */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="fl-card min-w-0 p-5 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Spending Overview</h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Day-wise planned maximum estimate vs actual recorded expenses
              </p>
            </div>
            <div className="text-right text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              <div>4-week est.: {formatEstimateRange(weeklyEstimate.fourWeekMin, weeklyEstimate.fourWeekMax)}</div>
            </div>
          </div>

          <WeeklySpendingChart daySummaries={weekSummaries} />
        </div>

        <div className="fl-card flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Budget Status</h2>
              <Link
                to="/budget"
                className="text-xs font-semibold hover:underline"
                style={{ color: 'var(--accent-primary)' }}
              >
                Configure
              </Link>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <div className="mb-2 flex items-baseline justify-between text-sm">
                  <span style={{ color: 'var(--text-secondary)' }}>Weekly Usage</span>
                  <span className="font-semibold tabular-nums">
                    {weeklyBudgetStatus.utilizationPct}%
                  </span>
                </div>
                <div
                  className="h-3 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--bg-secondary)' }}
                  role="progressbar"
                  aria-valuenow={Math.min(weeklyBudgetStatus.utilizationPct, 100)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Weekly budget utilization"
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${progressWidth}%`, backgroundColor: progressColor }}
                  />
                </div>
              </div>

              <dl className="space-y-2.5 border-t pt-4 text-sm tabular-nums" style={{ borderColor: 'var(--border-color)' }}>
                <div className="flex items-center justify-between">
                  <dt style={{ color: 'var(--text-secondary)' }}>Weekly Limit</dt>
                  <dd className="font-medium">{formatINR(budget.weeklyLimit)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt style={{ color: 'var(--text-secondary)' }}>Actual Spent</dt>
                  <dd className="font-semibold">{formatINR(weeklyActual)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt style={{ color: 'var(--text-secondary)' }}>Remaining</dt>
                  <dd
                    className="font-semibold"
                    style={{
                      color:
                        weeklyBudgetStatus.remaining < 0
                          ? 'var(--danger)'
                          : 'var(--accent-primary)',
                    }}
                  >
                    {formatINR(weeklyBudgetStatus.remaining)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="mt-5">
            {weeklyBudgetStatus.state === 'exceeded' && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border p-3 text-xs"
                style={{
                  backgroundColor: 'var(--danger-muted)',
                  borderColor: 'var(--danger)',
                  color: 'var(--danger)',
                }}
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Danger: Actual weekly spending exceeded your budget by{' '}
                  {formatINR(weeklyBudgetStatus.overspent)}.
                </span>
              </div>
            )}

            {weeklyBudgetStatus.state === 'at_limit' && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border p-3 text-xs"
                style={{
                  backgroundColor: 'var(--danger-muted)',
                  borderColor: 'var(--danger)',
                  color: 'var(--danger)',
                }}
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>You have reached 100% of your weekly budget limit.</span>
              </div>
            )}

            {weeklyBudgetStatus.state === 'warning' && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border p-3 text-xs"
                style={{
                  backgroundColor: 'var(--warning-muted)',
                  borderColor: 'var(--warning)',
                  color: 'var(--warning)',
                }}
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Warning: Actual spending crossed your {budget.warningThreshold}% threshold.
                </span>
              </div>
            )}

            {weeklyBudgetStatus.state === 'healthy' && (
              <div
                className="rounded-xl border p-3 text-xs"
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-secondary)',
                }}
              >
                On track. Budget warnings trigger only when actual spending reaches{' '}
                {budget.warningThreshold}% ({formatINR((budget.weeklyLimit * budget.warningThreshold) / 100)}).
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 7-Day Meal Overview */}
      <section aria-label="Weekly meal overview" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">7-Day Meal Overview</h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Click any meal to view details, mark completed/skipped, or record its actual expense.
            </p>
          </div>
          <Link
            to="/planner"
            className="text-xs font-semibold hover:underline"
            style={{ color: 'var(--accent-primary)' }}
          >
            Open Full Planner →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {weekSummaries.map((day) => {
            const isToday = day.date === todayKey;
            return (
              <div
                key={day.date}
                className="fl-card flex flex-col justify-between p-4"
                style={{
                  borderColor: isToday ? 'var(--accent-primary)' : 'var(--border-color)',
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 border-b pb-2.5" style={{ borderColor: 'var(--border-color)' }}>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{getDayName(day.date)}</span>
                        {isToday && <Badge tone="success">Today</Badge>}
                      </div>
                      <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {formatShortDate(day.date)}
                      </span>
                    </div>
                    <Badge tone={day.completedCount === day.totalMeals && day.totalMeals > 0 ? 'success' : 'neutral'}>
                      {day.completedCount}/{day.totalMeals} done
                    </Badge>
                  </div>

                  <div className="mt-3 space-y-2">
                    {day.meals.length === 0 ? (
                      <p className="py-4 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
                        No meals planned
                      </p>
                    ) : (
                      day.meals.map((meal) => {
                        const mealActual = getMealExpensesTotal(expenses, meal.id);
                        return (
                          <button
                            key={meal.id}
                            type="button"
                            onClick={() => setInspectingMeal(meal)}
                            className="flex w-full items-start justify-between gap-2 rounded-xl border p-2.5 text-left transition-colors hover:border-[var(--accent-primary)]"
                            style={{
                              backgroundColor: 'var(--bg-secondary)',
                              borderColor: 'var(--border-color)',
                            }}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="text-[10px] font-semibold uppercase tracking-wider"
                                  style={{ color: 'var(--text-secondary)' }}
                                >
                                  {meal.category}
                                </span>
                                {meal.status === 'completed' && (
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                                )}
                                {meal.status === 'skipped' && (
                                  <SkipForward className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--warning)' }} />
                                )}
                                {meal.status === 'planned' && (
                                  <Clock className="h-3 w-3 shrink-0" style={{ color: 'var(--text-secondary)' }} />
                                )}
                              </div>
                              <div className="mt-0.5 truncate text-xs font-medium">{meal.name}</div>
                            </div>

                            <div className="shrink-0 text-right tabular-nums">
                              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                                {formatEstimateRange(meal.estimatedMin, meal.estimatedMax)}
                              </div>
                              {mealActual > 0 && (
                                <div className="text-[11px] font-semibold" style={{ color: 'var(--accent-primary)' }}>
                                  Paid {formatINR(mealActual)}
                                </div>
                              )}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                <div
                  className="mt-3 flex items-center justify-between border-t pt-2.5 text-xs tabular-nums"
                  style={{ borderColor: 'var(--border-color)' }}
                >
                  <div>
                    <span style={{ color: 'var(--text-secondary)' }}>Est: </span>
                    <span className="font-medium">
                      {formatEstimateRange(day.estimatedMin, day.estimatedMax)}
                    </span>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-secondary)' }}>Actual: </span>
                    <span
                      className="font-semibold"
                      style={{
                        color: day.actualSpent > 0 ? 'var(--accent-primary)' : 'var(--text-primary)',
                      }}
                    >
                      {formatINR(day.actualSpent)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Meal Details Dialog */}
      <Dialog
        open={Boolean(inspectingMealLive)}
        onClose={() => setInspectingMeal(null)}
        title={inspectingMealLive?.name ?? 'Meal Details'}
        subtitle={
          inspectingMealLive
            ? `${getDayName(inspectingMealLive.date)}, ${formatDateKey(inspectingMealLive.date, settings.dateFormat)} · ${inspectingMealLive.category.toUpperCase()}`
            : undefined
        }
      >
        {inspectingMealLive && (
          <div className="space-y-4">
            <div
              className="grid grid-cols-2 gap-3 rounded-xl border p-3.5 text-sm"
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-color)',
              }}
            >
              <div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Estimated Cost
                </div>
                <div className="mt-0.5 font-semibold tabular-nums">
                  {formatEstimateRange(
                    inspectingMealLive.estimatedMin,
                    inspectingMealLive.estimatedMax
                  )}
                </div>
              </div>
              <div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Actual Recorded
                </div>
                <div className="mt-0.5 font-semibold tabular-nums" style={{ color: 'var(--accent-primary)' }}>
                  {formatINR(getMealExpensesTotal(expenses, inspectingMealLive.id))}
                </div>
              </div>
            </div>

            {inspectingMealExpenses.length > 0 && (
              <div>
                <div className="mb-1.5 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Linked Transactions ({inspectingMealExpenses.length})
                </div>
                <div className="space-y-1.5">
                  {inspectingMealExpenses.map((exp) => (
                    <div
                      key={exp.id}
                      className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs"
                      style={{ borderColor: 'var(--border-color)' }}
                    >
                      <span>
                        {exp.mealName} {exp.paymentMethod ? `· ${exp.paymentMethod}` : ''}
                      </span>
                      <span className="font-semibold tabular-nums">{formatINR(exp.amount)}</span>
                    </div>
                  ))}
                  <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Variance:{' '}
                    {
                      getEstimatedVsActualDifference(
                        inspectingMealLive.estimatedMin,
                        inspectingMealLive.estimatedMax,
                        getMealExpensesTotal(expenses, inspectingMealLive.id)
                      ).label
                    }
                  </div>
                </div>
              </div>
            )}

            {inspectingMealLive.notes && (
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                Notes: {inspectingMealLive.notes}
              </p>
            )}

            <div>
              <span className="mb-2 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Meal Status
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['planned', 'completed', 'skipped'] as MealStatus[]).map((st) => {
                  const active = inspectingMealLive.status === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => void handleStatusChange(inspectingMealLive, st)}
                      className="fl-btn !min-h-[38px] text-xs capitalize"
                      style={{
                        backgroundColor: active ? 'var(--accent-muted)' : 'var(--bg-secondary)',
                        borderColor: active ? 'var(--accent-primary)' : 'var(--border-color)',
                        color: active ? 'var(--accent-primary)' : 'var(--text-primary)',
                        borderWidth: '1px',
                      }}
                    >
                      {st === 'planned' ? 'Pending' : st}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t pt-4" style={{ borderColor: 'var(--border-color)' }}>
              <button
                type="button"
                onClick={() => {
                  const m = inspectingMealLive;
                  setInspectingMeal(null);
                  openMealModal({ editingMeal: m });
                }}
                className="fl-btn fl-btn-secondary"
              >
                Edit Meal
              </button>
              <button
                type="button"
                onClick={() => {
                  const m = inspectingMealLive;
                  setInspectingMeal(null);
                  openExpenseModal({ defaultMeal: m });
                }}
                className="fl-btn fl-btn-primary"
              >
                <ReceiptIndianRupee className="h-4 w-4" />
                Record Expense
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
