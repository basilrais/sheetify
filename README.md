# Sheetify — Visual Study Sheets

Turn any photo of notes or PDF into a visual study sheet with clean diagrams, a quick quiz, and read-aloud audio.

## Features

- **Instant Email-Gated Generation (`POST /api/generate`)**: Visitors upload a photo or PDF (up to 10 MB) and enter their email to generate 1 free visual study sheet.
- **Server-Only Secrets**: Gemini (`process.env.GEMINI_API_KEY`) and the `waitlist` table (`process.env.SUPABASE_SERVICE_ROLE_KEY`) run exclusively on the server.
- **SVG Sanitization & Rate Limiting**: All AI-generated SVG diagrams pass an allowlist sanitizer before rendering, and `/api/generate` enforces a 10 MB file check, magic-byte verification, email deduplication (`waitlist`), and a 5/hour per-IP rate limit.
- **Interactive Sample Card**: Tappable concentric-ring diagram with ring explanations, read-aloud audio, and a 1-question Quick Quiz.

## Setup

1. Copy `.env.local.example` to `.env.local` and fill in your values:

   ```bash
   cp .env.local.example .env.local
   ```

2. Apply the SQL migrations in `supabase/migrations/` in your Supabase SQL Editor (including `20261229012110_create_waitlist.sql`).
3. Install dependencies, test, and build:

   ```bash
   npm install
   npm test
   npm run build
   ```

4. On Vercel, add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, and `NEXT_PUBLIC_SITE_URL` in **Project Settings → Environment Variables**.
