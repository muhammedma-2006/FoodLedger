import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Edit3,
  Eye,
  Plus,
  ReceiptIndianRupee,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useFoodLedger } from '../../app/providers';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Dialog } from '../../components/ui/Dialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { DashboardSkeleton } from '../../components/ui/Skeleton';
import { expenseRepository } from '../../db/repositories/expenseRepository';
import { useToast } from '../../hooks/useToast';
import type { Expense, MealCategory } from '../../types/models';
import { addInr, formatEstimateRange, formatINR } from '../../utils/currency';
import { getEstimatedVsActualDifference } from '../../utils/calculations';
import { formatDateKey } from '../../utils/dates';

type SortOrder = 'newest' | 'oldest' | 'highest' | 'lowest';

export function ExpensesPage() {
  const { isReady, expenses, meals, settings, todayKey, openExpenseModal } = useFoodLedger();
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MealCategory>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [sortBy, setSortBy] = useState<SortOrder>('newest');

  const [inspectingExpense, setInspectingExpense] = useState<Expense | null>(null);
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);

  const mealById = useMemo(() => {
    const map = new Map(meals.map((m) => [m.id, m]));
    return map;
  }, [meals]);

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const minNum = minAmount !== '' ? Number(minAmount) : null;
    const maxNum = maxAmount !== '' ? Number(maxAmount) : null;

    const list = expenses.filter((exp) => {
      if (categoryFilter !== 'all' && exp.category !== categoryFilter) return false;
      if (dateFrom && exp.date < dateFrom) return false;
      if (dateTo && exp.date > dateTo) return false;
      if (minNum !== null && Number.isFinite(minNum) && exp.amount < minNum) return false;
      if (maxNum !== null && Number.isFinite(maxNum) && exp.amount > maxNum) return false;

      if (q) {
        const hay = `${exp.mealName} ${exp.notes ?? ''} ${exp.paymentMethod ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'newest') {
        return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
      }
      if (sortBy === 'oldest') {
        return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
      }
      if (sortBy === 'highest') return b.amount - a.amount;
      return a.amount - b.amount;
    });
  }, [expenses, searchQuery, categoryFilter, dateFrom, dateTo, minAmount, maxAmount, sortBy]);

  const filteredTotal = useMemo(
    () => addInr(...filteredExpenses.map((e) => e.amount)),
    [filteredExpenses]
  );

  const hasActiveFilters = Boolean(
    searchQuery || categoryFilter !== 'all' || dateFrom || dateTo || minAmount || maxAmount
  );

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setDateFrom('');
    setDateTo('');
    setMinAmount('');
    setMaxAmount('');
    setSortBy('newest');
  };

  const handleConfirmDelete = async () => {
    if (!expenseToDelete) return;
    setDeleting(true);
    try {
      await expenseRepository.remove(expenseToDelete.id);
      showToast(`Deleted expense "${expenseToDelete.mealName}" (${formatINR(expenseToDelete.amount)}).`);
      setExpenseToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  if (!isReady) return <DashboardSkeleton />;

  const inspectedLinkedMeal = inspectingExpense?.mealId
    ? mealById.get(inspectingExpense.mealId)
    : undefined;
  const inspectedDiff =
    inspectingExpense && inspectedLinkedMeal
      ? getEstimatedVsActualDifference(
          inspectedLinkedMeal.estimatedMin,
          inspectedLinkedMeal.estimatedMax,
          inspectingExpense.amount
        )
      : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Actual Expenses</h1>
          <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Log what you actually paid after eating. Multiple transactions can link to one planned meal.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openExpenseModal({ defaultDate: todayKey })}
          className="fl-btn fl-btn-primary"
        >
          <Plus className="h-4 w-4" />
          Record Expense
        </button>
      </div>

      {/* Summary Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="fl-card p-4">
          <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            {hasActiveFilters ? 'Filtered Total' : 'Total Recorded Spending'}
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums" style={{ color: 'var(--accent-primary)' }}>
            {formatINR(filteredTotal)}
          </div>
        </div>
        <div className="fl-card p-4">
          <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Transactions
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums">{filteredExpenses.length}</div>
        </div>
        <div className="fl-card p-4">
          <div className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Average per Transaction
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums">
            {filteredExpenses.length > 0
              ? formatINR(filteredTotal / filteredExpenses.length)
              : formatINR(0)}
          </div>
        </div>
      </section>

      {/* Search and Filters */}
      <div role="search" className="fl-card p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label htmlFor="exp-search" className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Search
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--text-secondary)' }}
              />
              <input
                id="exp-search"
                type="search"
                placeholder="Search meal, notes, UPI..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="fl-input !pl-9"
              />
            </div>
          </div>

          <div>
            <label htmlFor="exp-filter-cat" className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Category
            </label>
            <select
              id="exp-filter-cat"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | MealCategory)}
              className="fl-input"
            >
              <option value="all">All Categories</option>
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="dinner">Dinner</option>
            </select>
          </div>

          <div>
            <label htmlFor="exp-filter-from" className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              From Date
            </label>
            <input
              id="exp-filter-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="fl-input"
            />
          </div>

          <div>
            <label htmlFor="exp-filter-to" className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              To Date
            </label>
            <input
              id="exp-filter-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="fl-input"
            />
          </div>

          <div>
            <label htmlFor="exp-sort" className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Sort By
            </label>
            <div className="relative">
              <select
                id="exp-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOrder)}
                className="fl-input"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="highest">Highest Amount</option>
                <option value="lowest">Lowest Amount</option>
              </select>
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-end justify-between gap-3 border-t pt-3" style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-32">
              <label htmlFor="exp-min-amt" className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
                Min Amount (₹)
              </label>
              <input
                id="exp-min-amt"
                type="number"
                min="0"
                placeholder="0"
                value={minAmount}
                onChange={(e) => setMinAmount(e.target.value)}
                className="fl-input !min-h-[38px] tabular-nums"
              />
            </div>
            <div className="w-32">
              <label htmlFor="exp-max-amt" className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
                Max Amount (₹)
              </label>
              <input
                id="exp-max-amt"
                type="number"
                min="0"
                placeholder="Any"
                value={maxAmount}
                onChange={(e) => setMaxAmount(e.target.value)}
                className="fl-input !min-h-[38px] tabular-nums"
              />
            </div>
          </div>

          {hasActiveFilters && (
            <button type="button" onClick={resetFilters} className="fl-btn fl-btn-secondary !min-h-[38px] text-xs">
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Transactions List */}
      {expenses.length === 0 ? (
        <EmptyState
          icon={ReceiptIndianRupee}
          title="No expenses recorded yet"
          description="Your actual spending starts at ₹0. Record an expense after you eat to track real costs and compare them against your planned estimates."
          action={
            <button
              type="button"
              onClick={() => openExpenseModal({ defaultDate: todayKey })}
              className="fl-btn fl-btn-primary"
            >
              <Plus className="h-4 w-4" />
              Record First Expense
            </button>
          }
        />
      ) : filteredExpenses.length === 0 ? (
        <EmptyState
          icon={ArrowUpDown}
          title="No matching transactions"
          description="Try broadening your search text, date range, category, or amount filter."
          action={
            <button type="button" onClick={resetFilters} className="fl-btn fl-btn-secondary">
              Clear Filters
            </button>
          }
        />
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filteredExpenses.map((exp) => {
              const linked = exp.mealId ? mealById.get(exp.mealId) : undefined;
              const diff = linked
                ? getEstimatedVsActualDifference(linked.estimatedMin, linked.estimatedMax, exp.amount)
                : null;
              return (
                <article key={exp.id} className="fl-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm">{exp.mealName}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        <span>{formatDateKey(exp.date, settings.dateFormat)}</span>
                        <span>·</span>
                        <span className="capitalize">{exp.category}</span>
                        {exp.paymentMethod && (
                          <>
                            <span>·</span>
                            <span>{exp.paymentMethod}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-base font-bold tabular-nums" style={{ color: 'var(--accent-primary)' }}>
                        {formatINR(exp.amount)}
                      </div>
                    </div>
                  </div>

                  {diff && (
                    <div className="flex items-center justify-between text-xs">
                      <span style={{ color: 'var(--text-secondary)' }}>
                        Est: {formatEstimateRange(linked!.estimatedMin, linked!.estimatedMax)}
                      </span>
                      <Badge
                        tone={
                          diff.status === 'over'
                            ? 'danger'
                            : diff.status === 'under'
                              ? 'success'
                              : 'neutral'
                        }
                      >
                        {diff.label}
                      </Badge>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 border-t pt-2.5" style={{ borderColor: 'var(--border-color)' }}>
                    <button
                      type="button"
                      onClick={() => setInspectingExpense(exp)}
                      className="fl-btn fl-btn-secondary !min-h-[36px] !px-2.5 text-xs"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => openExpenseModal({ editingExpense: exp })}
                      className="fl-btn fl-btn-secondary !min-h-[36px] !px-2.5 text-xs"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpenseToDelete(exp)}
                      className="fl-btn fl-btn-danger !min-h-[36px] !px-2.5 text-xs"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="fl-card hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr
                    className="border-b text-xs uppercase tracking-wider"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-color)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Meal / Item</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Payment</th>
                    <th className="px-4 py-3 font-semibold">Estimate Variance</th>
                    <th className="px-4 py-3 text-right font-semibold">Amount</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
                  {filteredExpenses.map((exp) => {
                    const linked = exp.mealId ? mealById.get(exp.mealId) : undefined;
                    const diff = linked
                      ? getEstimatedVsActualDifference(
                          linked.estimatedMin,
                          linked.estimatedMax,
                          exp.amount
                        )
                      : null;

                    return (
                      <tr key={exp.id} className="hover:bg-[var(--bg-secondary)]/50 transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {formatDateKey(exp.date, settings.dateFormat)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium">{exp.mealName}</div>
                          {exp.notes && (
                            <div className="text-xs truncate max-w-xs" style={{ color: 'var(--text-secondary)' }}>
                              {exp.notes}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 capitalize">{exp.category}</td>
                        <td className="px-4 py-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {exp.paymentMethod ?? '—'}
                        </td>
                        <td className="px-4 py-3">
                          {diff ? (
                            <Badge
                              tone={
                                diff.status === 'over'
                                  ? 'danger'
                                  : diff.status === 'under'
                                    ? 'success'
                                    : 'neutral'
                              }
                            >
                              {diff.label}
                            </Badge>
                          ) : (
                            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                              Unlinked
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums">
                          {formatINR(exp.amount)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInspectingExpense(exp)}
                              aria-label={`View details for ${exp.mealName}`}
                              className="rounded-lg border p-1.5"
                              style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openExpenseModal({ editingExpense: exp })}
                              aria-label={`Edit ${exp.mealName}`}
                              className="rounded-lg border p-1.5"
                              style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpenseToDelete(exp)}
                              aria-label={`Delete ${exp.mealName}`}
                              className="rounded-lg border p-1.5"
                              style={{ borderColor: 'var(--border-color)', color: 'var(--danger)' }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Transaction Details Modal */}
      <Dialog
        open={Boolean(inspectingExpense)}
        onClose={() => setInspectingExpense(null)}
        title="Transaction Details"
      >
        {inspectingExpense && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between rounded-xl border p-4" style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}>
              <div>
                <div className="font-semibold text-base">{inspectingExpense.mealName}</div>
                <div className="text-xs capitalize" style={{ color: 'var(--text-secondary)' }}>
                  {formatDateKey(inspectingExpense.date, settings.dateFormat)} · {inspectingExpense.category}
                </div>
              </div>
              <div className="text-xl font-bold tabular-nums" style={{ color: 'var(--accent-primary)' }}>
                {formatINR(inspectingExpense.amount)}
              </div>
            </div>

            {inspectedLinkedMeal && inspectedDiff && (
              <div className="rounded-xl border p-3.5 space-y-2 text-xs" style={{ borderColor: 'var(--border-color)' }}>
                <div className="flex justify-between">
                  <span style={{ color: 'var(--text-secondary)' }}>Linked Planned Meal:</span>
                  <span className="font-medium">{inspectedLinkedMeal.name}</span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: 'var(--text-secondary)' }}>Estimated Cost:</span>
                  <span className="font-medium tabular-nums">
                    {formatEstimateRange(inspectedLinkedMeal.estimatedMin, inspectedLinkedMeal.estimatedMax)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: 'var(--text-secondary)' }}>Difference:</span>
                  <span className="font-semibold tabular-nums">{inspectedDiff.label}</span>
                </div>
              </div>
            )}

            <dl className="space-y-2 text-xs">
              <div className="flex justify-between">
                <dt style={{ color: 'var(--text-secondary)' }}>Payment Method</dt>
                <dd>{inspectingExpense.paymentMethod ?? 'Not specified'}</dd>
              </div>
              {inspectingExpense.notes && (
                <div className="flex justify-between gap-4">
                  <dt style={{ color: 'var(--text-secondary)' }}>Notes</dt>
                  <dd className="text-right">{inspectingExpense.notes}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt style={{ color: 'var(--text-secondary)' }}>Recorded On</dt>
                <dd>{new Date(inspectingExpense.createdAt).toLocaleString()}</dd>
              </div>
            </dl>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const e = inspectingExpense;
                  setInspectingExpense(null);
                  openExpenseModal({ editingExpense: e });
                }}
                className="fl-btn fl-btn-secondary"
              >
                Edit Transaction
              </button>
            </div>
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(expenseToDelete)}
        onClose={() => setExpenseToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Expense Transaction"
        description={`Delete "${expenseToDelete?.mealName}" (${
          expenseToDelete ? formatINR(expenseToDelete.amount) : ''
        })? Dashboard totals and remaining budget will recalculate immediately.`}
        confirmLabel="Delete Expense"
        loading={deleting}
      />
    </div>
  );
}
