import type { Budget, MealCategory, MealStatus, ValidationResult } from '../types/models';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CATEGORIES: MealCategory[] = ['breakfast', 'lunch', 'dinner'];
const STATUSES: MealStatus[] = ['planned', 'completed', 'skipped'];

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Email address is required.';
  if (!EMAIL_REGEX.test(trimmed)) return 'Enter a valid email address.';
  return null;
}

export function validatePasswordPolicy(password: string): string | null {
  if (!password) return 'Password is required.';
  if (password.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Z]/.test(password)) return 'Password must include at least one uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must include at least one lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must include at least one number.';
  return null;
}

export function validateSignupInput(input: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.fullName.trim()) {
    errors.fullName = 'Full name is required.';
  } else if (input.fullName.trim().length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  } else if (input.fullName.trim().length > 80) {
    errors.fullName = 'Full name must be 80 characters or fewer.';
  }

  const emailErr = validateEmail(input.email);
  if (emailErr) errors.email = emailErr;

  const pwdErr = validatePasswordPolicy(input.password);
  if (pwdErr) errors.password = pwdErr;

  if (!input.confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (input.password !== input.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateLoginInput(input: { email: string; password: string }): ValidationResult {
  const errors: Record<string, string> = {};

  const emailErr = validateEmail(input.email);
  if (emailErr) errors.email = emailErr;

  if (!input.password) {
    errors.password = 'Password is required.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validatePasswordResetInput(input: {
  password: string;
  confirmPassword: string;
}): ValidationResult {
  const errors: Record<string, string> = {};

  const pwdErr = validatePasswordPolicy(input.password);
  if (pwdErr) errors.password = pwdErr;

  if (!input.confirmPassword) {
    errors.confirmPassword = 'Please confirm your new password.';
  } else if (input.password !== input.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateMealInput(input: {
  name: string;
  date: string;
  category: string;
  estimatedMin: number;
  estimatedMax: number;
  status: string;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.name.trim()) {
    errors.name = 'Meal name is required.';
  } else if (input.name.trim().length > 100) {
    errors.name = 'Meal name must be 100 characters or fewer.';
  }

  if (!DATE_REGEX.test(input.date)) {
    errors.date = 'Valid date (YYYY-MM-DD) is required.';
  }

  if (!CATEGORIES.includes(input.category as MealCategory)) {
    errors.category = 'Select breakfast, lunch, or dinner.';
  }

  if (!STATUSES.includes(input.status as MealStatus)) {
    errors.status = 'Invalid meal status.';
  }

  if (!Number.isFinite(input.estimatedMin) || input.estimatedMin < 0) {
    errors.estimatedMin = 'Minimum estimate must be 0 or greater.';
  }

  if (!Number.isFinite(input.estimatedMax) || input.estimatedMax < 0) {
    errors.estimatedMax = 'Maximum estimate must be 0 or greater.';
  } else if (Number.isFinite(input.estimatedMin) && input.estimatedMax < input.estimatedMin) {
    errors.estimatedMax = 'Maximum estimate cannot be less than minimum estimate.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateExpenseInput(input: {
  date: string;
  category: string;
  mealName: string;
  amount: number;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!DATE_REGEX.test(input.date)) {
    errors.date = 'Valid date (YYYY-MM-DD) is required.';
  }

  if (!CATEGORIES.includes(input.category as MealCategory)) {
    errors.category = 'Select breakfast, lunch, or dinner.';
  }

  if (!input.mealName.trim()) {
    errors.mealName = 'Meal or item name is required.';
  } else if (input.mealName.trim().length > 120) {
    errors.mealName = 'Meal name must be 120 characters or fewer.';
  }

  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    errors.amount = 'Expense amount must be a positive number greater than ₹0.';
  } else if (input.amount > 1000000) {
    errors.amount = 'Amount seems unusually high. Please verify.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateBudgetInput(input: Partial<Budget>): ValidationResult {
  const errors: Record<string, string> = {};

  if (input.weeklyLimit === undefined || !Number.isFinite(input.weeklyLimit) || input.weeklyLimit <= 0) {
    errors.weeklyLimit = 'Weekly budget must be greater than ₹0.';
  }

  if (input.dailyLimit !== undefined && (!Number.isFinite(input.dailyLimit) || input.dailyLimit <= 0)) {
    errors.dailyLimit = 'Daily budget must be greater than ₹0 when set.';
  }

  if (input.monthlyLimit !== undefined && (!Number.isFinite(input.monthlyLimit) || input.monthlyLimit <= 0)) {
    errors.monthlyLimit = 'Monthly budget must be greater than ₹0 when set.';
  }

  if (
    input.warningThreshold === undefined ||
    !Number.isFinite(input.warningThreshold) ||
    input.warningThreshold < 1 ||
    input.warningThreshold > 100
  ) {
    errors.warningThreshold = 'Warning threshold must be between 1% and 100%.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateJournalInput(input: {
  date: string;
  category: string;
  foodName: string;
  rating?: number;
  actualCost?: number;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!DATE_REGEX.test(input.date)) {
    errors.date = 'Valid date is required.';
  }
  if (!CATEGORIES.includes(input.category as MealCategory)) {
    errors.category = 'Select breakfast, lunch, or dinner.';
  }
  if (!input.foodName.trim()) {
    errors.foodName = 'Food name is required.';
  }
  if (input.rating !== undefined && (input.rating < 1 || input.rating > 5 || !Number.isInteger(input.rating))) {
    errors.rating = 'Rating must be between 1 and 5.';
  }
  if (input.actualCost !== undefined && (!Number.isFinite(input.actualCost) || input.actualCost < 0)) {
    errors.actualCost = 'Cost cannot be negative.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
