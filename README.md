# Adeel Mobile Management 2027

Mobile-first management workspace for three independent departments:

- Sale
- POS
- Settings

The only shared Sale/POS workflow is the approved-verification selector during invoice creation.

## Stack

- React + TypeScript + Vite
- Supabase Auth and PostgreSQL
- PWA / Add to Home Screen support

## Local setup

1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Add the Supabase publishable/anon key to `VITE_SUPABASE_ANON_KEY`.
5. Run `npm run dev`.

Never place a Supabase service-role key in frontend environment variables.

## Database safety

This application reuses the existing Adeel Mobile Database project. It does not create a new Supabase project. Existing RLS policies remain enabled; restricted data is not exposed by bypassing RLS.

## Deployment

Deployment is intentionally not configured or performed until explicitly authorized.
