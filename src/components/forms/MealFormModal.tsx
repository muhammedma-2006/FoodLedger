import { useEffect, useRef, useState, type FormEvent } from 'react';
import { mealRepository } from '../../db/repositories/mealRepository';
import { useToast } from '../../hooks/useToast';
import type { Meal, MealCategory, MealStatus } from '../../types/models';
import { toLocalDateKey } from '../../utils/dates';
import { validateMealInput } from '../../utils/validation';
import { Dialog } from '../ui/Dialog';

interface MealFormModalProps {
  open: boolean;
  onClose: () => void;
  editingMeal?: Meal | null;
  defaultDate?: string;
  defaultCategory?: MealCategory;
}

export function MealFormModal({
  open,
  onClose,
  editingMeal,
  defaultDate,
  defaultCategory = 'breakfast',
}: MealFormModalProps) {
  const { showToast } = useToast();
  const nameRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [date, setDate] = useState(defaultDate ?? toLocalDateKey());
  const [category, setCategory] = useState<MealCategory>(defaultCategory);
  const [estimatedMin, setEstimatedMin] = useState('10');
  const [estimatedMax, setEstimatedMax] = useState('10');
  const [status, setStatus] = useState<MealStatus>('planned');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setSubmitting(false);
    if (editingMeal) {
      setName(editingMeal.name);
      setDate(editingMeal.date);
      setCategory(editingMeal.category);
      setEstimatedMin(String(editingMeal.estimatedMin));
      setEstimatedMax(String(editingMeal.estimatedMax));
      setStatus(editingMeal.status);
      setNotes(editingMeal.notes ?? '');
    } else {
      setName('');
      setDate(defaultDate ?? toLocalDateKey());
      setCategory(defaultCategory);
      setEstimatedMin('');
      setEstimatedMax('');
      setStatus('planned');
      setNotes('');
    }
  }, [open, editingMeal, defaultDate, defaultCategory]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const minNum = Number(estimatedMin || 0);
    const maxNum = estimatedMax === '' ? minNum : Number(estimatedMax);

    const validation = validateMealInput({
      name,
      date,
      category,
      estimatedMin: minNum,
      estimatedMax: maxNum,
      status,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      if (validation.errors.name) nameRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      if (editingMeal) {
        await mealRepository.update(editingMeal.id, {
          name,
          date,
          category,
          estimatedMin: minNum,
          estimatedMax: maxNum,
          status,
          notes,
        });
        showToast('Planned meal updated. Historical expenses were preserved.');
      } else {
        await mealRepository.create({
          name,
          date,
          category,
          estimatedMin: minNum,
          estimatedMax: maxNum,
          status,
          notes,
        });
        showToast('Meal added to your plan.');
      }
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save meal.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editingMeal ? 'Edit Planned Meal' : 'Add Planned Meal'}
      subtitle="Estimates stay separate from actual transactions."
    >
      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
        <div>
          <label htmlFor="meal-name" className="mb-1.5 block text-sm font-medium">
            Meal Name <span aria-hidden="true">*</span>
          </label>
          <input
            ref={nameRef}
            id="meal-name"
            name="name"
            type="text"
            required
            autoFocus
            placeholder="e.g., Biscuit & Tea, Mandhi, Dosa"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
            }}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'meal-name-err' : undefined}
            className="fl-input"
          />
          {errors.name && (
            <p id="meal-name-err" role="alert" className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
              {errors.name}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="meal-date" className="mb-1.5 block text-sm font-medium">
              Date <span aria-hidden="true">*</span>
            </label>
            <input
              id="meal-date"
              name="date"
              type="date"
              required
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (errors.date) setErrors((prev) => ({ ...prev, date: '' }));
              }}
              aria-invalid={Boolean(errors.date)}
              className="fl-input"
            />
            {errors.date && (
              <p role="alert" className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                {errors.date}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="meal-category" className="mb-1.5 block text-sm font-medium">
              Category <span aria-hidden="true">*</span>
            </label>
            <select
              id="meal-category"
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="meal-min" className="mb-1.5 block text-sm font-medium">
              Estimated Min (₹) <span aria-hidden="true">*</span>
            </label>
            <input
              id="meal-min"
              name="estimatedMin"
              type="number"
              min="0"
              step="1"
              inputMode="decimal"
              required
              placeholder="e.g., 25"
              value={estimatedMin}
              onChange={(e) => {
                setEstimatedMin(e.target.value);
                if (errors.estimatedMin) setErrors((prev) => ({ ...prev, estimatedMin: '' }));
              }}
              aria-invalid={Boolean(errors.estimatedMin)}
              className="fl-input tabular-nums"
            />
            {errors.estimatedMin && (
              <p role="alert" className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                {errors.estimatedMin}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="meal-max" className="mb-1.5 block text-sm font-medium">
              Estimated Max (₹)
            </label>
            <input
              id="meal-max"
              name="estimatedMax"
              type="number"
              min="0"
              step="1"
              inputMode="decimal"
              placeholder="Same as min if fixed"
              value={estimatedMax}
              onChange={(e) => {
                setEstimatedMax(e.target.value);
                if (errors.estimatedMax) setErrors((prev) => ({ ...prev, estimatedMax: '' }));
              }}
              aria-invalid={Boolean(errors.estimatedMax)}
              className="fl-input tabular-nums"
            />
            {errors.estimatedMax && (
              <p role="alert" className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                {errors.estimatedMax}
              </p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="meal-status" className="mb-1.5 block text-sm font-medium">
            Meal Status
          </label>
          <select
            id="meal-status"
            name="status"
            value={status}
            onChange={(e) => setStatus(e.target.value as MealStatus)}
            className="fl-input"
          >
            <option value="planned">Planned (Pending)</option>
            <option value="completed">Completed</option>
            <option value="skipped">Skipped</option>
          </select>
        </div>

        <div>
          <label htmlFor="meal-notes" className="mb-1.5 block text-sm font-medium">
            Notes (optional)
          </label>
          <textarea
            id="meal-notes"
            name="notes"
            rows={2}
            placeholder="Any prep notes or preferred restaurant..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="fl-input min-h-[72px] resize-y"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="fl-btn fl-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="fl-btn fl-btn-primary">
            {submitting ? 'Saving...' : editingMeal ? 'Save Changes' : 'Add Meal'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
