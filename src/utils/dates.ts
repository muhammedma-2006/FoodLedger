import type { DateFormatOption, WeekStartDay } from '../types/models';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(dateKey: string, days: number): string {
  const date = parseLocalDateKey(dateKey);
  date.setDate(date.getDate() + days);
  return toLocalDateKey(date);
}

export function getDayOfWeekIndex(dateKey: string): number {
  return parseLocalDateKey(dateKey).getDay(); // 0=Sun..6=Sat
}

export function getDayName(dateKey: string, short = false): string {
  const idx = getDayOfWeekIndex(dateKey);
  return short ? DAY_SHORT[idx] : DAY_FULL[idx];
}

export function getWeekStart(dateKey: string, weekStartDay: WeekStartDay = 'monday'): string {
  const dayIdx = getDayOfWeekIndex(dateKey);
  const startIdx = weekStartDay === 'monday' ? 1 : 0;
  const diff = (dayIdx - startIdx + 7) % 7;
  return addDays(dateKey, -diff);
}

export function getWeekEnd(weekStartKey: string): string {
  return addDays(weekStartKey, 6);
}

export function getWeekDays(weekStartKey: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStartKey, i));
}

export function getYearMonth(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function getMonthStart(dateKey: string): string {
  const [y, m] = dateKey.split('-');
  return `${y}-${m}-01`;
}

export function getMonthEnd(dateKey: string): string {
  const [y, m] = dateKey.split('-').map(Number);
  const lastDay = new Date(y, m, 0);
  return toLocalDateKey(lastDay);
}

export function getMonthDays(yearMonth: string): string[] {
  const [y, m] = yearMonth.split('-').map(Number);
  const count = new Date(y, m, 0).getDate();
  return Array.from({ length: count }, (_, i) => `${yearMonth}-${String(i + 1).padStart(2, '0')}`);
}

export function getPreviousMonthYearMonth(dateKey: string): string {
  const [y, m] = dateKey.split('-').map(Number);
  const prev = new Date(y, m - 2, 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
}

export function formatDateKey(dateKey: string, format: DateFormatOption = 'DD MMM YYYY'): string {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-');
  const monthIdx = Number(m) - 1;
  if (format === 'YYYY-MM-DD') return dateKey;
  if (format === 'DD/MM/YYYY') return `${d}/${m}/${y}`;
  return `${Number(d)} ${MONTH_SHORT[monthIdx] ?? m} ${y}`;
}

export function formatShortDate(dateKey: string): string {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const [, m, d] = dateKey.split('-');
  return `${Number(d)} ${MONTH_SHORT[Number(m) - 1] ?? m}`;
}

export function formatWeekRangeLabel(weekStartKey: string): string {
  const endKey = getWeekEnd(weekStartKey);
  const [sy, sm, sd] = weekStartKey.split('-');
  const [ey, em, ed] = endKey.split('-');
  const sMonth = MONTH_SHORT[Number(sm) - 1];
  const eMonth = MONTH_SHORT[Number(em) - 1];
  if (sy === ey && sm === em) {
    return `${Number(sd)}–${Number(ed)} ${eMonth} ${ey}`;
  }
  if (sy === ey) {
    return `${Number(sd)} ${sMonth} – ${Number(ed)} ${eMonth} ${ey}`;
  }
  return `${Number(sd)} ${sMonth} ${sy} – ${Number(ed)} ${eMonth} ${ey}`;
}

export function isDateInRange(dateKey: string, startKey: string, endKey: string): boolean {
  return dateKey >= startKey && dateKey <= endKey;
}
