# Sheetify — Visual Study Sheets SaaS

Production Next.js 16 (App Router) + Supabase Auth & Postgres SaaS that turns any PDF, lecture slide deck, or photo of handwritten notes into an interactive visual study sheet with sanitized inline SVG diagrams, read-aloud audio, mastery tracking, and active-recall quizzes — keeping `GEMINI_API_KEY` strictly on the server.

## Security & Safeguards

- **Server-only Gemini API (`POST /api/generate`)**: `process.env.GEMINI_API_KEY` is read exclusively in server code (`lib/gemini.ts`) and passed via `x-goog-api-key`. Zero Gemini keys or calls appear in client bundles.
- **In-memory IP rate limit**: Maximum **5 generations per IP per hour** (`lib/rate-limit.ts`), returning HTTP `429` with `Retry-After` and a friendly message when exceeded, layered alongside per-user Postgres monthly quotas (`10` Free / `200` Pro).
- **10 MB upload & file-signature check**: Rejects empty files or files over **10 MB** (`10 * 1024 * 1024` bytes) with HTTP `413` on the server (and validates before upload in the browser), plus verifies MIME type and file magic bytes (`%PDF`, PNG, JPEG, WebP, HEIC/HEIF).
- **Allowlist SVG sanitization (`lib/sanitize-svg.ts`)**: Strips `<script>`, `<style>`, `<foreignObject>`, `<iframe>`, `<animate>`, `<set>`, `on*` event handlers, and non-fragment URLs on both the server before storing in Postgres and the client before rendering.

## Local Setup

1. Copy `.env.local.example` to `.env.local` and fill in your credentials:

   ```bash
   cp .env.local.example .env.local
   ```

2. Install dependencies, run tests, and build:

   ```bash
   npm install
   npm test
   npm run build
   ```

3. Start the app:

   ```bash
   npm run dev
   ```

## Supabase Auth Setup

- **Redirect URLs**: Add `http://localhost:3000/**` and `https://your-app.vercel.app/**` under **Authentication → URL Configuration** in the Supabase Dashboard, and set **Site URL** to `https://your-app.vercel.app` for production.
- **Email Confirmations**: For instant sign-up without confirmation emails in testing, you can temporarily disable **Confirm email** under **Authentication → Sign In / Providers → Email**, or update the **Confirm signup** email template to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` for cross-browser PKCE confirmations.
- **Google OAuth**: Enable **Google** under **Authentication → Sign In / Providers** and add your Google OAuth Client ID and Secret.

## Deploying to Vercel

1. Push the repository to GitHub (`.env.local` is ignored by `.gitignore`; `.env.local.example` is safe to commit).
2. Import the GitHub repository in [Vercel](https://vercel.com/new).
3. Add the environment variables from `.env.local.example` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `NEXT_PUBLIC_SITE_URL`) in **Project Settings → Environment Variables**.
4. Deploy and add your `https://*.vercel.app/**` and production domain URLs to Supabase **Redirect URLs**.

> **Note on Vercel Hobby Payload Limit:** Vercel Functions cap incoming HTTP request bodies at **4.5 MB** by default. Our app enforces a **10 MB** limit in code, so self-hosted Node deployments support up to 10 MB directly, while users on Vercel Hobby should keep uploads under ~4 MB unless using direct-to-Supabase-Storage signed uploads.
