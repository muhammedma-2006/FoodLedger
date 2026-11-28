import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Star, Trash2, Upload } from 'lucide-react';
import { journalRepository } from '../../db/repositories/journalRepository';
import { useToast } from '../../hooks/useToast';
import type { JournalEntry, MealCategory } from '../../types/models';
import { toLocalDateKey } from '../../utils/dates';
import { validateJournalInput } from '../../utils/validation';
import { Dialog } from '../ui/Dialog';

interface JournalEntryModalProps {
  open: boolean;
  onClose: () => void;
  editingEntry?: JournalEntry | null;
  prefill?: {
    mealId?: string;
    expenseId?: string;
    date?: string;
    category?: MealCategory;
    foodName?: string;
    actualCost?: number;
  } | null;
}

export function JournalEntryModal({
  open,
  onClose,
  editingEntry,
  prefill,
}: JournalEntryModalProps) {
  const { showToast } = useToast();

  const [date, setDate] = useState(toLocalDateKey());
  const [category, setCategory] = useState<MealCategory>('lunch');
  const [foodName, setFoodName] = useState('');
  const [actualCost, setActualCost] = useState('');
  const [rating, setRating] = useState<number>(0);
  const [description, setDescription] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setSubmitting(false);

    if (editingEntry) {
      setDate(editingEntry.date);
      setCategory(editingEntry.category);
      setFoodName(editingEntry.foodName);
      setActualCost(editingEntry.actualCost !== undefined ? String(editingEntry.actualCost) : '');
      setRating(editingEntry.rating ?? 0);
      setDescription(editingEntry.description ?? '');
      setPhotoDataUrl(editingEntry.photoDataUrl);
    } else if (prefill) {
      setDate(prefill.date ?? toLocalDateKey());
      setCategory(prefill.category ?? 'lunch');
      setFoodName(prefill.foodName ?? '');
      setActualCost(prefill.actualCost !== undefined ? String(prefill.actualCost) : '');
      setRating(0);
      setDescription('');
      setPhotoDataUrl(undefined);
    } else {
      setDate(toLocalDateKey());
      setCategory('lunch');
      setFoodName('');
      setActualCost('');
      setRating(0);
      setDescription('');
      setPhotoDataUrl(undefined);
    }
  }, [open, editingEntry, prefill]);

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('Please select an image smaller than 2 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const costNum = actualCost.trim() === '' ? undefined : Number(actualCost);
    const validation = validateJournalInput({
      date,
      category,
      foodName,
      rating: rating > 0 ? rating : undefined,
      actualCost: costNum,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setSubmitting(true);
    try {
      if (editingEntry) {
        await journalRepository.update(editingEntry.id, {
          date,
          category,
          foodName,
          actualCost: costNum,
          rating: rating > 0 ? rating : undefined,
          description,
          photoDataUrl,
        });
        showToast('Journal entry updated.');
      } else {
        await journalRepository.create({
          mealId: prefill?.mealId,
          expenseId: prefill?.expenseId,
          date,
          category,
          foodName,
          actualCost: costNum,
          rating: rating > 0 ? rating : undefined,
          description,
          photoDataUrl,
        });
        showToast('Added to Food Journal (no duplicate expense created).');
      }
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save journal entry.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editingEntry ? 'Edit Journal Entry' : 'Add Food Journal Entry'}
      subtitle="Document taste notes, ratings, and photos without duplicating financial transactions."
    >
      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="journal-date" className="mb-1.5 block text-sm font-medium">
              Date <span aria-hidden="true">*</span>
            </label>
            <input
              id="journal-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="fl-input"
            />
          </div>
          <div>
            <label htmlFor="journal-category" className="mb-1.5 block text-sm font-medium">
              Meal Category <span aria-hidden="true">*</span>
            </label>
            <select
              id="journal-category"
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
            <label htmlFor="journal-food" className="mb-1.5 block text-sm font-medium">
              Food Name <span aria-hidden="true">*</span>
            </label>
            <input
              id="journal-food"
              type="text"
              required
              autoFocus
              placeholder="e.g., Biriyani"
              value={foodName}
              onChange={(e) => {
                setFoodName(e.target.value);
                if (errors.foodName) setErrors((prev) => ({ ...prev, foodName: '' }));
              }}
              className="fl-input"
            />
            {errors.foodName && (
              <p role="alert" className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                {errors.foodName}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="journal-cost" className="mb-1.5 block text-sm font-medium">
              Cost Snapshot (₹, optional)
            </label>
            <input
              id="journal-cost"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="e.g., 100"
              value={actualCost}
              onChange={(e) => setActualCost(e.target.value)}
              className="fl-input tabular-nums"
            />
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-sm font-medium">Rating (optional)</span>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= rating;
              return (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(rating === star ? 0 : star)}
                  aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                  aria-pressed={active}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border transition-colors"
                  style={{
                    borderColor: active ? 'var(--warning)' : 'var(--border-color)',
                    backgroundColor: active ? 'var(--warning-muted)' : 'var(--bg-secondary)',
                    color: active ? 'var(--warning)' : 'var(--text-secondary)',
                  }}
                >
                  <Star className="h-4 w-4" fill={active ? 'currentColor' : 'none'} />
                </button>
              );
            })}
            {rating > 0 && (
              <span className="ml-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {rating} / 5
              </span>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="journal-desc" className="mb-1.5 block text-sm font-medium">
            Description / Notes (optional)
          </label>
          <textarea
            id="journal-desc"
            rows={2}
            placeholder="How was the meal? Portion size, taste, place..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="fl-input min-h-[72px] resize-y"
          />
        </div>

        <div>
          <label htmlFor="journal-photo" className="mb-1.5 block text-sm font-medium">
            Photo (optional)
          </label>
          {photoDataUrl ? (
            <div className="relative overflow-hidden rounded-xl border" style={{ borderColor: 'var(--border-color)' }}>
              <img
                src={photoDataUrl}
                alt={foodName || 'Meal photo'}
                className="block max-h-48 w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setPhotoDataUrl(undefined)}
                className="fl-btn fl-btn-danger absolute right-2 top-2 !min-h-[34px] !px-2.5 text-xs"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          ) : (
            <label
              htmlFor="journal-photo"
              className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-4 text-sm transition-colors hover:opacity-90"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-secondary)',
              }}
            >
              <Upload className="h-4 w-4" />
              <span>Upload meal photo (max 2 MB)</span>
              <input
                id="journal-photo"
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="sr-only"
              />
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="fl-btn fl-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="fl-btn fl-btn-primary">
            {submitting ? 'Saving...' : editingEntry ? 'Save Entry' : 'Add Entry'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
