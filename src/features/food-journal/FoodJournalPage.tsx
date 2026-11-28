import { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { useFoodLedger } from '../../app/providers';
import { JournalEntryModal } from '../../components/forms/JournalEntryModal';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { DashboardSkeleton } from '../../components/ui/Skeleton';
import { journalRepository } from '../../db/repositories/journalRepository';
import { useToast } from '../../hooks/useToast';
import type { JournalEntry, MealCategory } from '../../types/models';
import { getMealExpensesTotal } from '../../utils/calculations';
import { formatINR } from '../../utils/currency';
import {
  formatDateKey,
  getDayOfWeekIndex,
  getMonthDays,
  getPreviousMonthYearMonth,
  getYearMonth,
} from '../../utils/dates';

export function FoodJournalPage() {
  const { isReady, journalEntries, meals, expenses, settings, todayKey } = useFoodLedger();
  const { showToast } = useToast();

  const [calendarMonth, setCalendarMonth] = useState(() => getYearMonth(todayKey));
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MealCategory>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [prefillData, setPrefillData] = useState<{
    mealId?: string;
    expenseId?: string;
    date?: string;
    category?: MealCategory;
    foodName?: string;
    actualCost?: number;
  } | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<JournalEntry | null>(null);

  const expenseById = useMemo(() => new Map(expenses.map((e) => [e.id, e])), [expenses]);

  // Dates with activity (either a journal entry, completed meal, or expense)
  const activeDatesSet = useMemo(() => {
    const set = new Set<string>();
    for (const j of journalEntries) set.add(j.date);
    for (const e of expenses) set.add(e.date);
    for (const m of meals) {
      if (m.status === 'completed') set.add(m.date);
    }
    return set;
  }, [journalEntries, expenses, meals]);

  const monthDays = useMemo(() => getMonthDays(calendarMonth), [calendarMonth]);
  const leadingEmptySlots = useMemo(() => {
    if (monthDays.length === 0) return 0;
    const dow = getDayOfWeekIndex(monthDays[0]); // 0=Sun..6=Sat
    return (dow + 6) % 7; // Monday-first calendar grid
  }, [monthDays]);

  const monthTitle = useMemo(() => {
    const [y, m] = calendarMonth.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
    });
  }, [calendarMonth]);

  const filteredJournalEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return journalEntries
      .filter((entry) => {
        if (selectedDate && entry.date !== selectedDate) return false;
        if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
        if (q) {
          const hay = `${entry.foodName} ${entry.description ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [journalEntries, selectedDate, categoryFilter, searchQuery]);

  // Completed meals or actual expenses not yet logged in journalEntries (so user can 1-click log them)
  const unloggedEatenItems = useMemo(() => {
    const loggedMealIds = new Set(journalEntries.map((j) => j.mealId).filter(Boolean));
    const loggedExpenseIds = new Set(journalEntries.map((j) => j.expenseId).filter(Boolean));
    const q = searchQuery.trim().toLowerCase();

    const items: Array<{
      key: string;
      mealId?: string;
      expenseId?: string;
      date: string;
      category: MealCategory;
      foodName: string;
      actualCost?: number;
      sourceLabel: string;
    }> = [];

    for (const meal of meals) {
      if (meal.status !== 'completed' || loggedMealIds.has(meal.id)) continue;
      if (selectedDate && meal.date !== selectedDate) continue;
      if (categoryFilter !== 'all' && meal.category !== categoryFilter) continue;
      if (q && !meal.name.toLowerCase().includes(q)) continue;
      const cost = getMealExpensesTotal(expenses, meal.id);
      items.push({
        key: `meal-${meal.id}`,
        mealId: meal.id,
        date: meal.date,
        category: meal.category,
        foodName: meal.name,
        actualCost: cost > 0 ? cost : undefined,
        sourceLabel: 'Completed Meal',
      });
    }

    for (const exp of expenses) {
      if (loggedExpenseIds.has(exp.id)) continue;
      if (exp.mealId && loggedMealIds.has(exp.mealId)) continue;
      if (exp.mealId && meals.some((m) => m.id === exp.mealId && m.status === 'completed')) continue;
      if (selectedDate && exp.date !== selectedDate) continue;
      if (categoryFilter !== 'all' && exp.category !== categoryFilter) continue;
      if (q && !exp.mealName.toLowerCase().includes(q)) continue;
      items.push({
        key: `exp-${exp.id}`,
        expenseId: exp.id,
        mealId: exp.mealId,
        date: exp.date,
        category: exp.category,
        foodName: exp.mealName,
        actualCost: exp.amount,
        sourceLabel: 'Recorded Expense',
      });
    }

    return items.sort((a, b) => b.date.localeCompare(a.date));
  }, [journalEntries, meals, expenses, selectedDate, categoryFilter, searchQuery]);

  const shiftMonth = (delta: number) => {
    if (delta < 0) {
      setCalendarMonth((prev) => getPreviousMonthYearMonth(`${prev}-01`));
    } else {
      const [y, m] = calendarMonth.split('-').map(Number);
      const next = new Date(y, m, 1);
      setCalendarMonth(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`);
    }
  };

  const handleConfirmDelete = async () => {
    if (!entryToDelete) return;
    await journalRepository.remove(entryToDelete.id);
    showToast(`Deleted journal entry "${entryToDelete.foodName}".`);
    setEntryToDelete(null);
  };

  if (!isReady) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Food Journal</h1>
          <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Track what you actually ate with ratings, descriptions, and photos linked to your history.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingEntry(null);
            setPrefillData({ date: selectedDate || todayKey });
            setModalOpen(true);
          }}
          className="fl-btn fl-btn-primary"
        >
          <Plus className="h-4 w-4" />
          New Journal Entry
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Calendar Browser */}
        <section className="fl-card p-5 space-y-4 lg:self-start">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              <h2 className="text-sm font-semibold">{monthTitle}</h2>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="flex h-8 w-8 items-center justify-center rounded-lg border"
                style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-secondary)' }}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="flex h-8 w-8 items-center justify-center rounded-lg border"
                style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-secondary)' }}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, idx) => (
              <div key={idx} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: leadingEmptySlots }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}
            {monthDays.map((dateKey) => {
              const dayNum = Number(dateKey.slice(8));
              const isSelected = selectedDate === dateKey;
              const isToday = dateKey === todayKey;
              const hasActivity = activeDatesSet.has(dateKey);

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => setSelectedDate((prev) => (prev === dateKey ? '' : dateKey))}
                  aria-pressed={isSelected}
                  className="relative flex h-9 flex-col items-center justify-center rounded-lg border text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--accent-muted)'
                      : isToday
                        ? 'var(--bg-secondary)'
                        : 'transparent',
                    borderColor: isSelected
                      ? 'var(--accent-primary)'
                      : isToday
                        ? 'var(--border-color)'
                        : 'transparent',
                    color: isSelected ? 'var(--accent-primary)' : 'var(--text-primary)',
                  }}
                >
                  <span>{dayNum}</span>
                  {hasActivity && (
                    <span
                      className="mt-0.5 h-1 w-1 rounded-full"
                      style={{ backgroundColor: 'var(--accent-primary)' }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {selectedDate && (
            <button
              type="button"
              onClick={() => setSelectedDate('')}
              className="fl-btn fl-btn-secondary w-full !min-h-[36px] text-xs"
            >
              Show All Dates ({formatDateKey(selectedDate, settings.dateFormat)} selected)
            </button>
          )}
        </section>

        {/* Entries & Connected Meal History */}
        <div className="space-y-4 lg:col-span-2">
          <div role="search" className="fl-card p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="journal-search" className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Search Food Name
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: 'var(--text-secondary)' }}
                  />
                  <input
                    id="journal-search"
                    type="search"
                    placeholder="Search Dosa, Biriyani, notes..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="fl-input !pl-9"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="journal-cat-filter" className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Meal Type
                </label>
                <select
                  id="journal-cat-filter"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as 'all' | MealCategory)}
                  className="fl-input"
                >
                  <option value="all">All Meals</option>
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                </select>
              </div>
            </div>
          </div>

          {filteredJournalEntries.length === 0 && unloggedEatenItems.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No food journal entries yet"
              description="Complete a meal, record an expense, or create a journal entry to build your personal food history."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setEditingEntry(null);
                    setPrefillData({ date: selectedDate || todayKey });
                    setModalOpen(true);
                  }}
                  className="fl-btn fl-btn-primary"
                >
                  <Plus className="h-4 w-4" />
                  Add Journal Entry
                </button>
              }
            />
          ) : (
            <div className="space-y-4">
              {filteredJournalEntries.map((entry) => {
                const linkedExpense = entry.expenseId ? expenseById.get(entry.expenseId) : undefined;
                const linkedMealCost = entry.mealId
                  ? getMealExpensesTotal(expenses, entry.mealId)
                  : 0;
                const displayCost =
                  linkedExpense?.amount ??
                  (linkedMealCost > 0 ? linkedMealCost : entry.actualCost);

                return (
                  <article key={entry.id} className="fl-card overflow-hidden p-4 sm:p-5">
                    <div className="flex flex-col gap-4 sm:flex-row">
                      {entry.photoDataUrl && (
                        <img
                          src={entry.photoDataUrl}
                          alt={entry.foodName}
                          className="h-32 w-full shrink-0 rounded-xl object-cover sm:w-36"
                        />
                      )}

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-bold">{entry.foodName}</h3>
                            <p className="text-xs capitalize" style={{ color: 'var(--text-secondary)' }}>
                              {formatDateKey(entry.date, settings.dateFormat)} · {entry.category}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            {displayCost !== undefined && (
                              <Badge tone="success">{formatINR(displayCost)}</Badge>
                            )}
                            {entry.rating && (
                              <Badge tone="warning">
                                <Star className="h-3 w-3" fill="currentColor" />
                                {entry.rating}/5
                              </Badge>
                            )}
                          </div>
                        </div>

                        {entry.description && (
                          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                            {entry.description}
                          </p>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEntry(entry);
                              setPrefillData(null);
                              setModalOpen(true);
                            }}
                            className="fl-btn fl-btn-secondary !min-h-[34px] !px-2.5 text-xs"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setEntryToDelete(entry)}
                            className="fl-btn fl-btn-danger !min-h-[34px] !px-2.5 text-xs"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}

              {unloggedEatenItems.length > 0 && (
                <section className="space-y-3 pt-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                    Connected Meal & Expense History (Ready to Journal)
                  </h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {unloggedEatenItems.map((item) => (
                      <div
                        key={item.key}
                        className="fl-card flex items-center justify-between gap-3 p-3.5"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">{item.foodName}</div>
                          <div className="mt-0.5 text-xs capitalize" style={{ color: 'var(--text-secondary)' }}>
                            {formatDateKey(item.date, settings.dateFormat)} · {item.category} ·{' '}
                            {item.sourceLabel}
                            {item.actualCost !== undefined ? ` · ${formatINR(item.actualCost)}` : ''}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingEntry(null);
                            setPrefillData({
                              mealId: item.mealId,
                              expenseId: item.expenseId,
                              date: item.date,
                              category: item.category,
                              foodName: item.foodName,
                              actualCost: item.actualCost,
                            });
                            setModalOpen(true);
                          }}
                          className="fl-btn fl-btn-secondary shrink-0 !min-h-[34px] !px-2.5 text-xs"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Rate / Note
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>

      <JournalEntryModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editingEntry={editingEntry}
        prefill={prefillData}
      />

      <ConfirmDialog
        open={Boolean(entryToDelete)}
        onClose={() => setEntryToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Journal Entry"
        description={`Remove "${entryToDelete?.foodName}" from your food journal? Linked expenses in your financial ledger will not be deleted.`}
        confirmLabel="Delete Entry"
      />
    </div>
  );
}
