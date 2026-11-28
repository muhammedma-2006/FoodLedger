import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { expenseRepository } from '../../db/repositories/expenseRepository';
import { mealRepository } from '../../db/repositories/mealRepository';
import { useToast } from '../../hooks/useToast';
import type { Expense, Meal, MealCategory } from '../../types/models';
import { getEstimatedVsActualDifference } from '../../utils/calculations';
import { formatEstimateRange } from '../../utils/currency';
import { toLocalDateKey } from '../../utils/dates';
import { validateExpenseInput } from '../../utils/validation';
import { Dialog } from '../ui/Dialog';

interface ExpenseFormModalProps {
  open: boolean;
  onClose: () => void;
  meals: Meal[];
  editingExpense?: Expense | null;
  defaultMeal?: Meal | null;
  defaultDate?: string;
}

const PAYMENT_METHODS = ['', 'UPI', 'Cash', 'Card', 'NetBanking', 'Other'];

export function ExpenseFormModal({
  open,
  onClose,
  meals,
  editingExpense,
  defaultMeal,
  defaultDate,
}: ExpenseFormModalProps) {
  const { showToast } = useToast();
  const amountRef = useRef<HTMLInputElement>(null);
  const mealNameRef = useRef<HTMLInputElement>(null);

  const [date, setDate] = useState(defaultDate ?? toLocalDateKey());
  const [category, setCategory] = useState<MealCategory>('breakfast');
  const [mealId, setMealId] = useState<string>('');
  const [mealName, setMealName] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [notes, setNotes] = useState('');
  const [markMealCompleted, setMarkMealCompleted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setSubmitting(false);
    setMarkMealCompleted(false);

    if (editingExpense) {
      setDate(editingExpense.date);
      setCategory(editingExpense.category);
      setMealId(editingExpense.mealId ?? '');
      setMealName(editingExpense.mealName);
      setAmount(String(editingExpense.amount));
      setPaymentMethod(editingExpense.paymentMethod ?? '');
      setNotes(editingExpense.notes ?? '');
    } else if (defaultMeal) {
      setDate(defaultMeal.date);
      setCategory(defaultMeal.category);
      setMealId(defaultMeal.id);
      setMealName(defaultMeal.name);
      setAmount('');
      setPaymentMethod('UPI');
      setNotes('');
    } else {
      setDate(defaultDate ?? toLocalDateKey());
      setCategory('breakfast');
      setMealId('');
      setMealName('');
      setAmount('');
      setPaymentMethod('UPI');
      setNotes('');
    }
  }, [open, editingExpense, defaultMeal, defaultDate]);

  const matchingMeals = useMemo(() => {
    return meals.filter((m) => m.date === date);
  }, [meals, date]);

  const linkedMeal = useMemo(() => {
    if (!mealId) return undefined;
    return meals.find((m) => m.id === mealId);
  }, [meals, mealId]);

  const parsedAmount = Number(amount);
  const diffPreview = useMemo(() => {
    if (!linkedMeal || !Number.isFinite(parsedAmount) || parsedAmount <= 0) return null;
    return getEstimatedVsActualDifference(
      linkedMeal.estimatedMin,
      linkedMeal.estimatedMax,
      parsedAmount
    );
  }, [linkedMeal, parsedAmount]);

  const handleMealSelectChange = (selectedId: string) => {
    setMealId(selectedId);
    const chosen = meals.find((m) => m.id === selectedId);
    if (chosen) {
      setCategory(chosen.category);
      setMealName(chosen.name);
      setErrors((prev) => ({ ...prev, mealName: '' }));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const amountNum = Number(amount);
    const validation = validateExpenseInput({
      date,
      category,
      mealName,
      amount: amountNum,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      if (validation.errors.mealName) mealNameRef.current?.focus();
      else if (validation.errors.amount) amountRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      if (editingExpense) {
        await expenseRepository.update(editingExpense.id, {
          mealId: mealId || undefined,
          date,
          category,
          mealName,
          amount: amountNum,
          paymentMethod: paymentMethod || undefined,
          notes: notes || undefined,
        });
        showToast('Expense updated.');
      } else {
        await expenseRepository.create({
          mealId: mealId || undefined,
          date,
          category,
          mealName,
          amount: amountNum,
          paymentMethod: paymentMethod || undefined,
          notes: notes || undefined,
        });
        if (linkedMeal && markMealCompleted && linkedMeal.status !== 'completed') {
          await mealRepository.setStatus(linkedMeal.id, 'completed');
          showToast('Expense recorded and meal marked completed.');
        } else {
          showToast('Actual expense recorded.');
        }
      }
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save expense.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editingExpense ? 'Edit Expense' : 'Record Actual Expense'}
      subtitle="Records a real financial transaction without modifying planned estimates."
    >
      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="exp-date" className="mb-1.5 block text-sm font-medium">
              Date <span aria-hidden="true">*</span>
            </label>
            <input
              id="exp-date"
              name="date"
              type="date"
              required
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setMealId('');
                if (errors.date) setErrors((prev) => ({ ...prev, date: '' }));
              }}
              className="fl-input"
            />
            {errors.date && (
              <p role="alert" className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                {errors.date}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="exp-category" className="mb-1.5 block text-sm font-medium">
              Meal Category <span aria-hidden="true">*</span>
            </label>
            <select
              id="exp-category"
              name="category"
              value={category}
              onChange={(e) => setCategory(e.target.value as MealCategory)}
              className="fl-input"
            >
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="dinner">Dinner</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="exp-linked-meal" className="mb-1.5 block text-sm font-medium">
            Link to Planned Meal (optional)
          </label>
          <select
            id="exp-linked-meal"
            name="mealId"
            value={mealId}
            onChange={(e) => handleMealSelectChange(e.target.value)}
            className="fl-input"
          >
            <option value="">Unlinked / Extra Food Expense</option>
            {matchingMeals.map((m) => (
              <option key={m.id} value={m.id}>
                {m.category.toUpperCase()} — {m.name} ({formatEstimateRange(m.estimatedMin, m.estimatedMax)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="exp-meal-name" className="mb-1.5 block text-sm font-medium">
            Meal / Item Name <span aria-hidden="true">*</span>
          </label>
          <input
            ref={mealNameRef}
            id="exp-meal-name"
            name="mealName"
            type="text"
            required
            placeholder="e.g., Noodles, Biscuit & Tea"
            value={mealName}
            onChange={(e) => {
              setMealName(e.target.value);
              if (errors.mealName) setErrors((prev) => ({ ...prev, mealName: '' }));
            }}
            aria-invalid={Boolean(errors.mealName)}
            className="fl-input"
          />
          {errors.mealName && (
            <p role="alert" className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
              {errors.mealName}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="exp-amount" className="mb-1.5 block text-sm font-medium">
              Amount Spent (₹) <span aria-hidden="true">*</span>
            </label>
            <input
              ref={amountRef}
              id="exp-amount"
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              required
              autoFocus={!editingExpense}
              placeholder="e.g., 35"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                if (errors.amount) setErrors((prev) => ({ ...prev, amount: '' }));
              }}
              aria-invalid={Boolean(errors.amount)}
              className="fl-input tabular-nums"
            />
            {errors.amount && (
              <p role="alert" className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                {errors.amount}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="exp-payment" className="mb-1.5 block text-sm font-medium">
              Payment Method (optional)
            </label>
            <select
              id="exp-payment"
              name="paymentMethod"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="fl-input"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm || 'none'} value={pm}>
                  {pm || 'Not specified'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {linkedMeal && (
          <div
            className="rounded-xl border p-3 text-xs space-y-1"
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderColor: 'var(--border-color)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: 'var(--text-secondary)' }}>Planned Estimate:</span>
              <span className="font-semibold tabular-nums">
                {formatEstimateRange(linkedMeal.estimatedMin, linkedMeal.estimatedMax)}
              </span>
            </div>
            {diffPreview && (
              <div className="flex items-center justify-between gap-2">
                <span style={{ color: 'var(--text-secondary)' }}>Difference:</span>
                <span
                  className="font-semibold tabular-nums"
                  style={{
                    color:
                      diffPreview.status === 'over'
                        ? 'var(--danger)'
                        : diffPreview.status === 'under'
                          ? 'var(--accent-primary)'
                          : 'var(--text-primary)',
                  }}
                >
                  {diffPreview.label}
                </span>
              </div>
            )}
          </div>
        )}

        {!editingExpense && linkedMeal && linkedMeal.status !== 'completed' && (
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-sm" style={{ borderColor: 'var(--border-color)' }}>
            <input
              type="checkbox"
              checked={markMealCompleted}
              onChange={(e) => setMarkMealCompleted(e.target.checked)}
              className="h-4 w-4 accent-[#4ADE80]"
            />
            <span>Also mark &ldquo;{linkedMeal.name}&rdquo; as Completed</span>
          </label>
        )}

        <div>
          <label htmlFor="exp-notes" className="mb-1.5 block text-sm font-medium">
            Notes (optional)
          </label>
          <textarea
            id="exp-notes"
            name="notes"
            rows={2}
            placeholder="Restaurant, split info, extra items..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="fl-input min-h-[68px] resize-y"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="fl-btn fl-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="fl-btn fl-btn-primary">
            {submitting ? 'Saving...' : editingExpense ? 'Update Expense' : 'Record Expense'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
