# FoodLedger — Supabase, Google OAuth & Vercel Setup Guide

## 1. Create a Supabase Project
1. Sign in to [Supabase](https://supabase.com/dashboard) and click **New Project**.
2. Choose an organization, set a project name (e.g., `foodledger`), generate a strong database password, and select your closest region.
3. Wait for the PostgreSQL database and Auth service to finish provisioning.

## 2. Find the Project URL
1. In your Supabase project dashboard, open **Project Settings** → **Data API** (or **API**).
2. Copy the **Project URL** (looks like `https://<project-ref>.supabase.co`).

## 3. Configure the Publishable / Anon Key
1. In **Project Settings** → **API Keys** (or **API**), copy your **anon / public** key or newer **Publishable** key (`sb_publishable_...`).
2. Never place the `service_role` or `secret` key in frontend code or `.env`.
3. Create `.env` in the project root (based on `.env.example`):
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
   ```

## 4. Execute Database Migrations
Run the SQL migration files in `supabase/migrations/` in exact order using the Supabase **SQL Editor** (or `supabase db push` via Supabase CLI):
1. Execute `supabase/migrations/001_initial_schema.sql` — creates `profiles`, `meals`, `expenses`, `budgets`, `journal_entries`, `user_settings`, constraints, indexes, `updated_at` triggers, and cross-user ownership triggers.
2. Execute `supabase/migrations/002_rls_and_onboarding.sql` — enables Row Level Security (RLS) on all 6 tables, enforces `auth.uid()` ownership policies for `SELECT`/`INSERT`/`UPDATE`/`DELETE`, and installs `handle_new_user()` and `handle_auth_user_email_updated()` triggers.

## 5. Configure Email Verification
1. Go to **Authentication** → **Providers** → **Email**.
2. Enable **Confirm email** so new signups receive an email verification link before establishing an active session.
3. Under **Authentication** → **Email Templates**, verify the **Confirm signup** and **Change Email Address** templates use `{{ .ConfirmationURL }}` (or PKCE token hash).

## 6. Configure Password Recovery
1. Under **Authentication** → **Email Templates** → **Reset Password**, confirm the template points to `{{ .ConfirmationURL }}`.
2. FoodLedger sends `redirectTo: "${origin}/reset-password"`, which establishes the recovery session and validates password complexity before updating the password via `supabase.auth.updateUser({ password })`.

## 7. Configure Google OAuth (Google Cloud Console + Supabase)
### Google Cloud Console
1. Open [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services** → **Credentials**.
2. Configure the **OAuth consent screen** (External, app name `FoodLedger`, scopes `email`, `profile`, `openid`).
3. Create an **OAuth client ID** of type **Web application**.
4. Under **Authorized JavaScript origins**, add:
   - `http://localhost:5173`
   - `https://your-production-domain.vercel.app`
5. Under **Authorized redirect URIs**, add your Supabase Auth callback URL:
   - `https://<project-ref>.supabase.co/auth/v1/callback`
6. Copy the **Client ID** and **Client Secret**.

### Supabase Dashboard
1. Go to **Authentication** → **Providers** → **Google**.
2. Toggle **Enable Sign in with Google** ON.
3. Paste your Google **Client ID** and **Client Secret** and save.

## 8. Set Local Development Redirect URLs
In **Authentication** → **URL Configuration**:
- **Site URL**: `http://localhost:5173` (during local dev, or your production URL once deployed)
- **Additional Redirect URLs**:
  - `http://localhost:5173/**`
  - `http://localhost:5173/auth/callback`
  - `http://localhost:5173/verify-email`
  - `http://localhost:5173/reset-password`

## 9. Configure Vercel Production Environment Variables
1. Push your repository to GitHub/GitLab/Bitbucket and import it into [Vercel](https://vercel.com/).
2. Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`.
3. In Vercel **Project Settings** → **Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Deploy (or redeploy after adding environment variables). `vercel.json` is already configured to rewrite SPA routes cleanly to `/index.html`.

## 10. Set Production Redirect URLs
In Supabase **Authentication** → **URL Configuration**:
- Set **Site URL** to `https://your-production-domain.vercel.app`
- Add to **Redirect URLs**:
  - `https://your-production-domain.vercel.app/**`
  - `https://your-production-domain.vercel.app/auth/callback`
  - `https://your-production-domain.vercel.app/verify-email`
  - `https://your-production-domain.vercel.app/reset-password`
