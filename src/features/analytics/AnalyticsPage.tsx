import { useMemo, useState } from 'react';
import { BarChart3, Calendar, Plus, TrendingDown, TrendingUp } from 'lucide-react';
import { useFoodLedger } from '../../app/providers';
import {
  CategoryPieChart,
  DailyAverageTrendChart,
  DayWiseBarChart,
  EstimateVsActualChart,
  MonthlyLineChart,
} from '../../components/charts/AnalyticsCharts';
import { WeeklySpendingChart } from '../../components/charts/WeeklySpendingChart';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { DashboardSkeleton } from '../../components/ui/Skeleton';
import {
  buildWeekDaySummaries,
  getAnalyticsInsights,
  getCategoryBreakdown,
  getMonthlyActualExpenses,
} from '../../utils/calculations';
import { addInr, formatEstimateRange, formatINR } from '../../utils/currency';
import {
  addDays,
  formatDateKey,
  formatShortDate,
  getDayName,
  getMonthDays,
  getMonthEnd,
  getMonthStart,
  getPreviousMonthYearMonth,
  getWeekStart,
  getYearMonth,
  isDateInRange,
} from '../../utils/dates';

type DatePreset = 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'custom';

export function AnalyticsPage() {
  const { isReady, meals, expenses, settings, todayKey, openExpenseModal } = useFoodLedger();

  const [preset, setPreset] = useState<DatePreset>('this_week');
  const [customStart, setCustomStart] = useState(() => getMonthStart(todayKey));
  const [customEnd, setCustomEnd] = useState(() => todayKey);

  const { startKey, endKey, rangeLabel } = useMemo(() => {
    const thisWeekStart = getWeekStart(todayKey, settings.weekStartDay);
    if (preset === 'this_week') {
      return {
        startKey: thisWeekStart,
        endKey: addDays(thisWeekStart, 6),
        rangeLabel: 'This Week',
      };
    }
    if (preset === 'last_week') {
      const lastStart = addDays(thisWeekStart, -7);
      return {
        startKey: lastStart,
        endKey: addDays(lastStart, 6),
        rangeLabel: 'Last Week',
      };
    }
    if (preset === 'this_month') {
      return {
        startKey: getMonthStart(todayKey),
        endKey: getMonthEnd(todayKey),
        rangeLabel: 'This Month',
      };
    }
    if (preset === 'last_month') {
      const prevYm = getPreviousMonthYearMonth(todayKey);
      const prevSample = `${prevYm}-01`;
      return {
        startKey: getMonthStart(prevSample),
        endKey: getMonthEnd(prevSample),
        rangeLabel: 'Last Month',
      };
    }
    const s = customStart <= customEnd ? customStart : customEnd;
    const e = customStart <= customEnd ? customEnd : customStart;
    return { startKey: s, endKey: e, rangeLabel: 'Custom Range' };
  }, [preset, todayKey, settings.weekStartDay, customStart, customEnd]);

  const filteredExpenses = useMemo(
    () => expenses.filter((e) => isDateInRange(e.date, startKey, endKey)),
    [expenses, startKey, endKey]
  );

  const filteredMeals = useMemo(
    () => meals.filter((m) => isDateInRange(m.date, startKey, endKey)),
    [meals, startKey, endKey]
  );

  const insights = useMemo(
    () => getAnalyticsInsights(meals, expenses, startKey, endKey),
    [meals, expenses, startKey, endKey]
  );

  const categoryBreakdown = useMemo(
    () => getCategoryBreakdown(filteredExpenses),
    [filteredExpenses]
  );

  const thisMonthActual = useMemo(
    () => getMonthlyActualExpenses(expenses, getYearMonth(todayKey)),
    [expenses, todayKey]
  );

  const weekStartForBar = useMemo(
    () =>
      preset === 'last_week'
        ? addDays(getWeekStart(todayKey, settings.weekStartDay), -7)
        : getWeekStart(todayKey, settings.weekStartDay),
    [preset, todayKey, settings.weekStartDay]
  );

  const weeklySummaries = useMemo(
    () => buildWeekDaySummaries(meals, expenses, weekStartForBar),
    [meals, expenses, weekStartForBar]
  );

  // Monthly line chart data (current month or selected range days)
  const monthlySeries = useMemo(() => {
    const ym = getYearMonth(startKey);
    const days = getMonthDays(ym);
    return days.map((date) => {
      const dayExp = expenses.filter((e) => e.date === date);
      const dayMeals = meals.filter((m) => m.date === date && m.status !== 'skipped');
      return {
        label: date.slice(8),
        actual: addInr(...dayExp.map((e) => e.amount)),
        estimatedMax: addInr(...dayMeals.map((m) => m.estimatedMax)),
      };
    });
  }, [expenses, meals, startKey]);

  // Estimate vs Actual grouped by category
  const estimateVsActualByCategory = useMemo(() => {
    return (['breakfast', 'lunch', 'dinner'] as const).map((cat) => {
      const catMeals = filteredMeals.filter((m) => m.category === cat && m.status !== 'skipped');
      const catExp = filteredExpenses.filter((e) => e.category === cat);
      return {
        label: cat.charAt(0).toUpperCase() + cat.slice(1),
        estimatedMin: addInr(...catMeals.map((m) => m.estimatedMin)),
        estimatedMax: addInr(...catMeals.map((m) => m.estimatedMax)),
        actual: addInr(...catExp.map((e) => e.amount)),
      };
    });
  }, [filteredMeals, filteredExpenses]);

  // Day-wise spending comparison (Mon..Sun aggregated across range)
  const dayWiseComparison = useMemo(() => {
    const weekdayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const jsOrder = [1, 2, 3, 4, 5, 6, 0];
    const avg = insights.averageDailySpending;

    return jsOrder.map((dow, idx) => {
      const matching = filteredExpenses.filter((e) => {
        const [y, m, d] = e.date.split('-').map(Number);
        return new Date(y, m - 1, d, 12).getDay() === dow;
      });
      return {
        day: weekdayNames[idx],
        actual: addInr(...matching.map((e) => e.amount)),
        average: avg,
      };
    });
  }, [filteredExpenses, insights.averageDailySpending]);

  // Daily average cumulative trend
  const dailyAverageTrend = useMemo(() => {
    const byDate = new Map<string, number>();
    for (const exp of filteredExpenses) {
      byDate.set(exp.date, addInr(byDate.get(exp.date) ?? 0, exp.amount));
    }
    const sortedDates = Array.from(byDate.keys()).sort();
    let runningTotal = 0;
    return sortedDates.map((date, idx) => {
      runningTotal = addInr(runningTotal, byDate.get(date) ?? 0);
      return {
        label: formatShortDate(date),
        dailyAvg: Math.round((runningTotal / (idx + 1)) * 100) / 100,
      };
    });
  }, [filteredExpenses]);

  if (!isReady) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      {/* Header & Date Filters */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Spending Analytics</h1>
          <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Insights derived strictly from stored actual expenses and planned estimates ({rangeLabel}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'this_week', label: 'This Week' },
              { id: 'last_week', label: 'Last Week' },
              { id: 'this_month', label: 'This Month' },
              { id: 'last_month', label: 'Last Month' },
              { id: 'custom', label: 'Custom Range' },
            ] as Array<{ id: DatePreset; label: string }>
          ).map((tab) => {
            const active = preset === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPreset(tab.id)}
                className="fl-btn !min-h-[38px] !px-3 text-xs"
                style={{
                  backgroundColor: active ? 'var(--accent-muted)' : 'var(--bg-card)',
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-color)',
                  color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
                  borderWidth: '1px',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {preset === 'custom' && (
        <div className="fl-card flex flex-wrap items-end gap-4 p-4">
          <div>
            <label htmlFor="analytics-start" className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Start Date
            </label>
            <input
              id="analytics-start"
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="fl-input !min-h-[40px]"
            />
          </div>
          <div>
            <label htmlFor="analytics-end" className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              End Date
            </label>
            <input
              id="analytics-end"
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="fl-input !min-h-[40px]"
            />
          </div>
        </div>
      )}

      {/* Analytical Insights Summary */}
      {!insights.hasActualData ? (
        <EmptyState
          icon={BarChart3}
          title={`No actual expenses recorded for ${rangeLabel}`}
          description={`FoodLedger never invents sample spending. Your planned estimate for ${formatDateKey(startKey, settings.dateFormat)} – ${formatDateKey(endKey, settings.dateFormat)} is ${formatEstimateRange(insights.totalEstimatedMin, insights.totalEstimatedMax)}. Record actual expenses to unlock charts and spending insights.`}
          action={
            <button
              type="button"
              onClick={() => openExpenseModal({ defaultDate: todayKey })}
              className="fl-btn fl-btn-primary"
            >
              <Plus className="h-4 w-4" />
              Record Expense
            </button>
          }
        />
      ) : (
        <>
          <section aria-label="Spending insights" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="fl-card p-4">
              <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Total Spending ({rangeLabel})
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums" style={{ color: 'var(--accent-primary)' }}>
                {formatINR(insights.totalActualSpending)}
              </div>
              <div className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {insights.transactionCount} transaction(s) across {insights.activeDaysCount} day(s)
              </div>
            </div>

            <div className="fl-card p-4">
              <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                This Month Total
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums">
                {formatINR(thisMonthActual)}
              </div>
              <div className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                Average daily: {formatINR(insights.averageDailySpending)}
              </div>
            </div>

            <div className="fl-card p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Most Expensive Day
                </span>
                <TrendingUp className="h-4 w-4" style={{ color: 'var(--danger)' }} />
              </div>
              <div className="mt-1 text-xl font-bold tabular-nums">
                {insights.mostExpensiveDay ? formatINR(insights.mostExpensiveDay.amount) : '—'}
              </div>
              <div className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {insights.mostExpensiveDay
                  ? `${getDayName(insights.mostExpensiveDay.date)}, ${formatDateKey(insights.mostExpensiveDay.date, settings.dateFormat)}`
                  : 'No data'}
              </div>
            </div>

            <div className="fl-card p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Cheapest Active Day
                </span>
                <TrendingDown className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              </div>
              <div className="mt-1 text-xl font-bold tabular-nums">
                {insights.cheapestDay ? formatINR(insights.cheapestDay.amount) : '—'}
              </div>
              <div className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {insights.cheapestDay
                  ? `${getDayName(insights.cheapestDay.date)}, ${formatDateKey(insights.cheapestDay.date, settings.dateFormat)}`
                  : 'No data'}
              </div>
            </div>
          </section>

          {/* Category Averages & Variance Strip */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="fl-card p-4">
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Most Expensive Category
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-base font-bold">
                  {insights.mostExpensiveCategory?.label ?? '—'}
                </span>
                {insights.mostExpensiveCategory && (
                  <Badge tone="warning">
                    {formatINR(insights.mostExpensiveCategory.total)} ({insights.mostExpensiveCategory.percentage}%)
                  </Badge>
                )}
              </div>
            </div>

            <div className="fl-card p-4">
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Average Breakfast Cost
              </div>
              <div className="mt-1 text-lg font-bold tabular-nums">
                {formatINR(insights.averageBreakfastCost)}
              </div>
            </div>

            <div className="fl-card p-4">
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Average Lunch Cost
              </div>
              <div className="mt-1 text-lg font-bold tabular-nums">
                {formatINR(insights.averageLunchCost)}
              </div>
            </div>

            <div className="fl-card p-4">
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Average Dinner Cost
              </div>
              <div className="mt-1 text-lg font-bold tabular-nums">
                {formatINR(insights.averageDinnerCost)}
              </div>
            </div>
          </section>

          {/* Planned vs Actual Summary Banner */}
          <div className="fl-card flex flex-wrap items-center justify-between gap-4 p-4 text-sm">
            <div className="flex items-center gap-2.5">
              <Calendar className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              <span>
                Planned vs Actual ({rangeLabel}): Planned{' '}
                <strong className="tabular-nums">
                  {formatEstimateRange(insights.totalEstimatedMin, insights.totalEstimatedMax)}
                </strong>{' '}
                vs Actual{' '}
                <strong className="tabular-nums" style={{ color: 'var(--accent-primary)' }}>
                  {formatINR(insights.totalActualSpending)}
                </strong>
              </span>
            </div>
            <Badge
              tone={
                insights.estimatedVsActual.status === 'over'
                  ? 'danger'
                  : insights.estimatedVsActual.status === 'under'
                    ? 'success'
                    : 'neutral'
              }
            >
              {insights.estimatedVsActual.label}
            </Badge>
          </div>

          {/* 6 Charts Grid */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="fl-card min-w-0 p-5">
              <h2 className="mb-1 text-base font-semibold">1. Weekly Spending Bar Chart</h2>
              <p className="mb-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                Planned maximum vs actual spending across the week
              </p>
              <WeeklySpendingChart daySummaries={weeklySummaries} />
            </div>

            <div className="fl-card min-w-0 p-5">
              <h2 className="mb-1 text-base font-semibold">2. Monthly Spending Line Chart</h2>
              <p className="mb-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                Daily trajectory of actual expenses vs planned estimates
              </p>
              <MonthlyLineChart data={monthlySeries} />
            </div>

            <div className="fl-card min-w-0 p-5">
              <h2 className="mb-1 text-base font-semibold">3. Meal Category Breakdown</h2>
              <p className="mb-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                Share of actual spending across Breakfast, Lunch, and Dinner
              </p>
              <CategoryPieChart breakdown={categoryBreakdown} />
            </div>

            <div className="fl-card min-w-0 p-5">
              <h2 className="mb-1 text-base font-semibold">4. Estimated vs Actual Comparison</h2>
              <p className="mb-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                Min estimate, max estimate, and actual spend by category
              </p>
              <EstimateVsActualChart data={estimateVsActualByCategory} />
            </div>

            <div className="fl-card min-w-0 p-5">
              <h2 className="mb-1 text-base font-semibold">5. Day-Wise Spending Comparison</h2>
              <p className="mb-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                Spending by weekday compared to your daily average
              </p>
              <DayWiseBarChart data={dayWiseComparison} />
            </div>

            <div className="fl-card min-w-0 p-5">
              <h2 className="mb-1 text-base font-semibold">6. Daily Average Spending Trend</h2>
              <p className="mb-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                Running daily average across active spending days
              </p>
              <DailyAverageTrendChart data={dailyAverageTrend} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}
