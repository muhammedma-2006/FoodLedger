-- FoodLedger Initial PostgreSQL Schema
-- Migration: 001_initial_schema.sql

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Meals
CREATE TABLE IF NOT EXISTS public.meals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('breakfast', 'lunch', 'dinner')),
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0 AND char_length(name) <= 100),
  estimated_min NUMERIC(12, 2) NOT NULL CHECK (estimated_min >= 0),
  estimated_max NUMERIC(12, 2) NOT NULL CHECK (estimated_max >= estimated_min),
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'completed', 'skipped')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_meals_user_date ON public.meals(user_id, date);
CREATE INDEX IF NOT EXISTS idx_meals_user_status ON public.meals(user_id, status);
CREATE INDEX IF NOT EXISTS idx_meals_user_updated ON public.meals(user_id, updated_at);

CREATE TRIGGER trg_meals_updated_at
  BEFORE UPDATE ON public.meals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Expenses
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  meal_id UUID REFERENCES public.meals(id) ON DELETE SET NULL,
  date DATE NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('breakfast', 'lunch', 'dinner')),
  meal_name TEXT NOT NULL CHECK (char_length(trim(meal_name)) > 0 AND char_length(meal_name) <= 120),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  payment_method TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expenses_user_date ON public.expenses(user_id, date);
CREATE INDEX IF NOT EXISTS idx_expenses_user_category ON public.expenses(user_id, category);
CREATE INDEX IF NOT EXISTS idx_expenses_meal_id ON public.expenses(meal_id);
CREATE INDEX IF NOT EXISTS idx_expenses_user_updated ON public.expenses(user_id, updated_at);

CREATE TRIGGER trg_expenses_updated_at
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Budgets
CREATE TABLE IF NOT EXISTS public.budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  daily_limit NUMERIC(12, 2) CHECK (daily_limit IS NULL OR daily_limit > 0),
  weekly_limit NUMERIC(12, 2) NOT NULL DEFAULT 7850 CHECK (weekly_limit > 0),
  monthly_limit NUMERIC(12, 2) CHECK (monthly_limit IS NULL OR monthly_limit > 0),
  warning_threshold INTEGER NOT NULL DEFAULT 80 CHECK (warning_threshold BETWEEN 1 AND 100),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_budgets_updated_at
  BEFORE UPDATE ON public.budgets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Journal Entries
CREATE TABLE IF NOT EXISTS public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  meal_id UUID REFERENCES public.meals(id) ON DELETE SET NULL,
  expense_id UUID REFERENCES public.expenses(id) ON DELETE SET NULL,
  date DATE NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('breakfast', 'lunch', 'dinner')),
  food_name TEXT NOT NULL CHECK (char_length(trim(food_name)) > 0 AND char_length(food_name) <= 120),
  actual_cost NUMERIC(12, 2) CHECK (actual_cost IS NULL OR actual_cost >= 0),
  description TEXT,
  rating INTEGER CHECK (rating IS NULL OR rating BETWEEN 1 AND 5),
  photo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_journal_user_date ON public.journal_entries(user_id, date);
CREATE INDEX IF NOT EXISTS idx_journal_user_category ON public.journal_entries(user_id, category);
CREATE INDEX IF NOT EXISTS idx_journal_meal_id ON public.journal_entries(meal_id);
CREATE INDEX IF NOT EXISTS idx_journal_expense_id ON public.journal_entries(expense_id);

CREATE TRIGGER trg_journal_entries_updated_at
  BEFORE UPDATE ON public.journal_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. User Settings
CREATE TABLE IF NOT EXISTS public.user_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  app_name TEXT NOT NULL DEFAULT 'FoodLedger',
  profile_label TEXT NOT NULL DEFAULT 'My Food Account',
  theme TEXT NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark', 'light')),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  week_start_day TEXT NOT NULL DEFAULT 'monday' CHECK (week_start_day IN ('monday', 'sunday')),
  date_format TEXT NOT NULL DEFAULT 'DD MMM YYYY' CHECK (date_format IN ('DD MMM YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD')),
  browser_notifications BOOLEAN NOT NULL DEFAULT FALSE,
  seeded_initial_plan BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_user_settings_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Ownership integrity trigger for linked meals/expenses
CREATE OR REPLACE FUNCTION public.enforce_linked_record_ownership()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  linked_owner UUID;
BEGIN
  IF NEW.meal_id IS NOT NULL THEN
    SELECT user_id INTO linked_owner FROM public.meals WHERE id = NEW.meal_id;
    IF linked_owner IS NULL OR linked_owner <> NEW.user_id THEN
      RAISE EXCEPTION 'Cross-user or nonexistent meal_id link is not permitted';
    END IF;
  END IF;

  IF TG_TABLE_NAME = 'journal_entries' AND NEW.expense_id IS NOT NULL THEN
    SELECT user_id INTO linked_owner FROM public.expenses WHERE id = NEW.expense_id;
    IF linked_owner IS NULL OR linked_owner <> NEW.user_id THEN
      RAISE EXCEPTION 'Cross-user or nonexistent expense_id link is not permitted';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_expenses_ownership
  BEFORE INSERT OR UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.enforce_linked_record_ownership();

CREATE TRIGGER trg_journal_ownership
  BEFORE INSERT OR UPDATE ON public.journal_entries
  FOR EACH ROW EXECUTE FUNCTION public.enforce_linked_record_ownership();
