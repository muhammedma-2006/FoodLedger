import type {
  AppSettings,
  Budget,
  Expense,
  FoodLedgerExportData,
  JournalEntry,
  Meal,
} from '../types/models';

const CSV_ESCAPE = (value: string | number | undefined): string => {
  const str = value === undefined || value === null ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export function generateExpensesCsv(expenses: Expense[]): string {
  const headers = [
    'ID',
    'Date',
    'Category',
    'Meal Name',
    'Amount (INR)',
    'Payment Method',
    'Linked Meal ID',
    'Notes',
    'Created At',
  ];

  const sorted = [...expenses].sort((a, b) => b.date.localeCompare(a.date));
  const rows = sorted.map((e) =>
    [
      CSV_ESCAPE(e.id),
      CSV_ESCAPE(e.date),
      CSV_ESCAPE(e.category),
      CSV_ESCAPE(e.mealName),
      CSV_ESCAPE(e.amount.toFixed(2)),
      CSV_ESCAPE(e.paymentMethod ?? ''),
      CSV_ESCAPE(e.mealId ?? ''),
      CSV_ESCAPE(e.notes ?? ''),
      CSV_ESCAPE(e.createdAt),
    ].join(',')
  );

  return [headers.join(','), ...rows].join('\r\n');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function buildExportPayload(data: {
  meals: Meal[];
  expenses: Expense[];
  budgets: Budget[];
  journalEntries: JournalEntry[];
  settings: AppSettings[];
}): FoodLedgerExportData {
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    appName: data.settings[0]?.appName ?? 'FoodLedger',
    meals: data.meals,
    expenses: data.expenses,
    budgets: data.budgets,
    journalEntries: data.journalEntries,
    settings: data.settings,
  };
}

export function parseAndValidateImportPayload(raw: string): FoodLedgerExportData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Invalid JSON file. Please select a valid FoodLedger backup file.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup payload must be a JSON object.');
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.meals) || !Array.isArray(obj.expenses)) {
    throw new Error('Backup file is missing required meals or expenses arrays.');
  }

  const meals = deduplicateById(obj.meals as Meal[]);
  const expenses = deduplicateById(obj.expenses as Expense[]);
  const budgets = Array.isArray(obj.budgets) ? deduplicateById(obj.budgets as Budget[]) : [];
  const journalEntries = Array.isArray(obj.journalEntries)
    ? deduplicateById(obj.journalEntries as JournalEntry[])
    : [];
  const settings = Array.isArray(obj.settings) ? deduplicateById(obj.settings as AppSettings[]) : [];

  for (const meal of meals) {
    if (!meal.id || !meal.date || !meal.name || !meal.category) {
      throw new Error('Backup contains an invalid meal record.');
    }
  }

  for (const exp of expenses) {
    if (!exp.id || !exp.date || !exp.mealName || typeof exp.amount !== 'number' || exp.amount <= 0) {
      throw new Error('Backup contains an invalid expense record.');
    }
  }

  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    appName: typeof obj.appName === 'string' ? obj.appName : 'FoodLedger',
    meals,
    expenses,
    budgets,
    journalEntries,
    settings,
  };
}

function deduplicateById<T extends { id: string }>(items: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of items) {
    if (item && typeof item.id === 'string' && item.id.trim()) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}
