import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Save, ShieldAlert, Wallet } from 'lucide-react';
import { useFoodLedger } from '../../app/providers';
import { Badge } from '../../components/ui/Badge';
import { DashboardSkeleton } from '../../components/ui/Skeleton';
import { budgetRepository } from '../../db/repositories/budgetRepository';
import { useToast } from '../../hooks/useToast';
import {
  buildWeekDaySummaries,
  getBudgetStatus,
  getDailyActualExpenses,
  getMonthlyActualExpenses,
  getWeeklyActualExpenses,
} from '../../utils/calculations';
import { formatINR } from '../../utils/currency';
import { formatShortDate, getDayName, getYearMonth } from '../../utils/dates';
import { validateBudgetInput } from '../../utils/validation';

export function BudgetPage() {
  const { isReady, budget, expenses, meals, todayKey, selectedWeekStart } = useFoodLedger();
  const { showToast } = useToast();

  const [weeklyLimit, setWeeklyLimit] = useState(String(budget.weeklyLimit));
  const [dailyLimit, setDailyLimit] = useState(
    budget.dailyLimit !== undefined ? String(budget.dailyLimit) : ''
  );
  const [monthlyLimit, setMonthlyLimit] = useState(
    budget.monthlyLimit !== undefined ? String(budget.monthlyLimit) : ''
  );
  const [warningThreshold, setWarningThreshold] = useState(String(budget.warningThreshold));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setWeeklyLimit(String(budget.weeklyLimit));
    setDailyLimit(budget.dailyLimit !== undefined ? String(budget.dailyLimit) : '');
    setMonthlyLimit(budget.monthlyLimit !== undefined ? String(budget.monthlyLimit) : '');
    setWarningThreshold(String(budget.warningThreshold));
  }, [budget]);

  const weeklyActual = useMemo(
    () => getWeeklyActualExpenses(expenses, selectedWeekStart),
    [expenses, selectedWeekStart]
  );
  const dailyActual = useMemo(
    () => getDailyActualExpenses(expenses, todayKey),
    [expenses, todayKey]
  );
  const currentYearMonth = useMemo(() => getYearMonth(todayKey), [todayKey]);
  const monthlyActual = useMemo(
    () => getMonthlyActualExpenses(expenses, currentYearMonth),
    [expenses, currentYearMonth]
  );

  const weeklyStatus = useMemo(
    () => getBudgetStatus(budget.weeklyLimit, weeklyActual, budget.warningThreshold),
    [budget.weeklyLimit, budget.warningThreshold, weeklyActual]
  );

  const effectiveDailyLimit = budget.dailyLimit ?? Math.round((budget.weeklyLimit / 7) * 100) / 100;
  const dailyStatus = useMemo(
    () => getBudgetStatus(effectiveDailyLimit, dailyActual, budget.warningThreshold),
    [effectiveDailyLimit, dailyActual, budget.warningThreshold]
  );

  const effectiveMonthlyLimit = budget.monthlyLimit ?? budget.weeklyLimit * 4;
  const monthlyStatus = useMemo(
    () => getBudgetStatus(effectiveMonthlyLimit, monthlyActual, budget.warningThreshold),
    [effectiveMonthlyLimit, monthlyActual, budget.warningThreshold]
  );

  const weekBreakdown = useMemo(
    () => buildWeekDaySummaries(meals, expenses, selectedWeekStart),
    [meals, expenses, selectedWeekStart]
  );

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const parsedWeekly = Number(weeklyLimit);
    const parsedDaily = dailyLimit.trim() ? Number(dailyLimit) : undefined;
    const parsedMonthly = monthlyLimit.trim() ? Number(monthlyLimit) : undefined;
    const parsedThreshold = Number(warningThreshold);

    const validation = validateBudgetInput({
      weeklyLimit: parsedWeekly,
      dailyLimit: parsedDaily,
      monthlyLimit: parsedMonthly,
      warningThreshold: parsedThreshold,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      await budgetRepository.save({
        weeklyLimit: parsedWeekly,
        dailyLimit: parsedDaily,
        monthlyLimit: parsedMonthly,
        warningThreshold: parsedThreshold,
        currency: 'INR',
      });
      showToast('Budget settings saved. Historical transactions remain unchanged.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save budget.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!isReady) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Budget Management</h1>
        <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
          Configure daily, weekly, and monthly INR limits. Alerts trigger strictly from actual spending.
        </p>
      </div>

      {/* Alert Banner */}
      {weeklyStatus.state === 'exceeded' && (
        <div
          role="alert"
          className="fl-card flex items-start gap-3 p-4"
          style={{
            backgroundColor: 'var(--danger-muted)',
            borderColor: 'var(--danger)',
            color: 'var(--danger)',
          }}
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h2 className="text-sm font-bold">Weekly Budget Exceeded</h2>
            <p className="mt-0.5 text-xs">
              Actual spending ({formatINR(weeklyStatus.spent)}) exceeded your weekly limit of{' '}
              {formatINR(weeklyStatus.limit)} by {formatINR(weeklyStatus.overspent)}.
            </p>
          </div>
        </div>
      )}

      {weeklyStatus.state === 'at_limit' && (
        <div
          role="alert"
          className="fl-card flex items-start gap-3 p-4"
          style={{
            backgroundColor: 'var(--danger-muted)',
            borderColor: 'var(--danger)',
            color: 'var(--danger)',
          }}
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h2 className="text-sm font-bold">Weekly Budget Limit Reached (100%)</h2>
            <p className="mt-0.5 text-xs">
              You have spent exactly {formatINR(weeklyStatus.spent)} of your{' '}
              {formatINR(weeklyStatus.limit)} weekly budget.
            </p>
          </div>
        </div>
      )}

      {weeklyStatus.state === 'warning' && (
        <div
          role="alert"
          className="fl-card flex items-start gap-3 p-4"
          style={{
            backgroundColor: 'var(--warning-muted)',
            borderColor: 'var(--warning)',
            color: 'var(--warning)',
          }}
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h2 className="text-sm font-bold">Approaching Weekly Budget Limit</h2>
            <p className="mt-0.5 text-xs">
              You have consumed {weeklyStatus.utilizationPct}% (threshold: {budget.warningThreshold}%).
              Remaining balance: {formatINR(weeklyStatus.remaining)}.
            </p>
          </div>
        </div>
      )}

      {/* Breakdown Cards: Daily, Weekly, Monthly */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {[
          {
            title: "Today's Spending",
            subtitle: budget.dailyLimit ? 'Custom daily limit' : 'Proportional (Weekly ÷ 7)',
            status: dailyStatus,
          },
          {
            title: 'Weekly Spending',
            subtitle: 'Selected week ledger',
            status: weeklyStatus,
          },
          {
            title: 'Monthly Spending',
            subtitle: budget.monthlyLimit ? 'Custom monthly limit' : 'Projected (Weekly × 4)',
            status: monthlyStatus,
          },
        ].map((block) => {
          const barColor =
            block.status.state === 'exceeded' || block.status.state === 'at_limit'
              ? 'var(--danger)'
              : block.status.state === 'warning'
                ? 'var(--warning)'
                : 'var(--accent-primary)';

          return (
            <div key={block.title} className="fl-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold">{block.title}</h2>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {block.subtitle}
                  </p>
                </div>
                <Badge
                  tone={
                    block.status.state === 'exceeded' || block.status.state === 'at_limit'
                      ? 'danger'
                      : block.status.state === 'warning'
                        ? 'warning'
                        : 'success'
                  }
                >
                  {block.status.utilizationPct}%
                </Badge>
              </div>

              <div
                className="h-2.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: 'var(--bg-secondary)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(block.status.utilizationPct, 100)}%`,
                    backgroundColor: barColor,
                  }}
                />
              </div>

              <dl className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div>
                  <dt style={{ color: 'var(--text-secondary)' }}>Budget</dt>
                  <dd className="mt-0.5 font-semibold">{formatINR(block.status.limit)}</dd>
                </div>
                <div>
                  <dt style={{ color: 'var(--text-secondary)' }}>Actual</dt>
                  <dd className="mt-0.5 font-semibold">{formatINR(block.status.spent)}</dd>
                </div>
                <div>
                  <dt style={{ color: 'var(--text-secondary)' }}>Remaining</dt>
                  <dd
                    className="mt-0.5 font-semibold"
                    style={{
                      color:
                        block.status.remaining < 0 ? 'var(--danger)' : 'var(--accent-primary)',
                    }}
                  >
                    {formatINR(block.status.remaining)}
                  </dd>
                </div>
              </dl>
            </div>
          );
        })}
      </section>

      {/* Configuration Form & Day-by-Day Weekly Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form onSubmit={(e) => void handleSave(e)} noValidate className="fl-card p-5 space-y-4">
          <div className="flex items-center gap-2 border-b pb-3" style={{ borderColor: 'var(--border-color)' }}>
            <Wallet className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
            <h2 className="text-base font-semibold">Budget Configuration (INR)</h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="budget-weekly" className="mb-1.5 block text-sm font-medium">
                Weekly Budget (₹) <span aria-hidden="true">*</span>
              </label>
              <input
                id="budget-weekly"
                type="number"
                min="1"
                step="1"
                required
                value={weeklyLimit}
                onChange={(e) => setWeeklyLimit(e.target.value)}
                className="fl-input tabular-nums"
              />
              {errors.weeklyLimit && (
                <p role="alert" className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                  {errors.weeklyLimit}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="budget-threshold" className="mb-1.5 block text-sm font-medium">
                Warning Threshold (%) <span aria-hidden="true">*</span>
              </label>
              <input
                id="budget-threshold"
                type="number"
                min="1"
                max="100"
                step="1"
                required
                value={warningThreshold}
                onChange={(e) => setWarningThreshold(e.target.value)}
                className="fl-input tabular-nums"
              />
              {errors.warningThreshold && (
                <p role="alert" className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                  {errors.warningThreshold}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="budget-daily" className="mb-1.5 block text-sm font-medium">
                Daily Budget (₹, optional)
              </label>
              <input
                id="budget-daily"
                type="number"
                min="1"
                step="1"
                placeholder={`Auto (${formatINR(effectiveDailyLimit)})`}
                value={dailyLimit}
                onChange={(e) => setDailyLimit(e.target.value)}
                className="fl-input tabular-nums"
              />
              {errors.dailyLimit && (
                <p role="alert" className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                  {errors.dailyLimit}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="budget-monthly" className="mb-1.5 block text-sm font-medium">
                Monthly Budget (₹, optional)
              </label>
              <input
                id="budget-monthly"
                type="number"
                min="1"
                step="1"
                placeholder={`Auto (${formatINR(effectiveMonthlyLimit)})`}
                value={monthlyLimit}
                onChange={(e) => setMonthlyLimit(e.target.value)}
                className="fl-input tabular-nums"
              />
              {errors.monthlyLimit && (
                <p role="alert" className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                  {errors.monthlyLimit}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="inline-flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              <CheckCircle2 className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
              Currency: INR (₹)
            </span>
            <button type="submit" disabled={saving} className="fl-btn fl-btn-primary">
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Budget'}
            </button>
          </div>
        </form>

        <div className="fl-card p-5 space-y-3">
          <div className="border-b pb-3" style={{ borderColor: 'var(--border-color)' }}>
            <h2 className="text-base font-semibold">Daily Spending Breakdown (Selected Week)</h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Actual daily spending compared to daily target ({formatINR(effectiveDailyLimit)})
            </p>
          </div>

          <div className="space-y-3">
            {weekBreakdown.map((day) => {
              const pct =
                effectiveDailyLimit > 0
                  ? Math.min(Math.round((day.actualSpent / effectiveDailyLimit) * 100), 100)
                  : 0;
              const over = day.actualSpent > effectiveDailyLimit;

              return (
                <div key={day.date} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">
                      {getDayName(day.date, true)} · {formatShortDate(day.date)}
                    </span>
                    <span
                      className="font-semibold tabular-nums"
                      style={{ color: over ? 'var(--danger)' : 'var(--text-primary)' }}
                    >
                      {formatINR(day.actualSpent)}
                    </span>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--bg-secondary)' }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: over ? 'var(--danger)' : 'var(--accent-primary)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
