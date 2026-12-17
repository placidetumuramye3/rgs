# Project Overview

**Ruhuha Green Star** — a school website + admin dashboard, built as a Lovable-connected project.

Two apps live in this repo:

1. **Frontend** (repo root) — TanStack Start (React 19, file-based routing, SSR via Nitro/Vite), styled with Tailwind CSS v4 + shadcn/ui components (`src/components/ui/`), forms via react-hook-form + zod, data fetching via TanStack Query. Auth uses `@lovable.dev/cloud-auth-js` with Supabase (`src/integrations/supabase/`). Deployed to Cloudflare (see `.wrangler/`, `.output/` build artifacts).
2. **Backend** (`backend/`) — an independent Node.js + Express + MySQL API (JWT auth, role lookup, rate limiting, admin bootstrap script). Schema lives in `database/` and Drizzle migrations in `drizzle/`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the frontend dev server (Vite) |
| `npm run build` | Production build |
| `npm run test` | Run Vitest tests |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |

Backend: `cd backend && npm install`, configure `.env` (copy `.env.example`), `npm start`. Import `database/` schema into MySQL first.

## Conventions

- **Routing is file-based** under `src/routes/`. Root layout is `src/routes/__root.tsx`. `src/routeTree.gen.ts` is auto-generated — never edit by hand. Dynamic params use bare `$` (`users/$id.tsx`), splat routes use `$.tsx`.
- **shadcn/ui**: all UI primitives live in `src/components/ui/`; use `cn()` from `src/lib/utils.ts` for class merging.
- **Supabase**: clients and auth middleware in `src/integrations/supabase/`; keep `LOVABLE_API_KEY` and secrets out of browser code.
- **Lovable-managed**: don't hand-edit `supabase/migrations/` or `drizzle/` — those are schema-managed (Lovable MCP / editor).
- Tests live in `src/test/` with jsdom + Testing Library setup in `src/test/setup.ts`.
- Config is provided by `@lovable.dev/vite-tanstack-config` — there is no hand-rolled `vite.config` to maintain.

## Verification

After changes run: `npm run test` and `npm run lint`.
