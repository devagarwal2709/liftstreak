# LiftStreak contributor guide

## Start here

Work in the active LiftStreak checkout. Check the branch, status and local edits before writing. Follow the requested batch only. Preserve unrelated changes and never read, print or commit private environment files. The owner uses Windows, VS Code and PowerShell and prefers short explanations and literal commands.

Read the latest [progress notes](docs/PROGRESS.md) and the relevant [requirements](docs/TRD.md). Older checkpoint descriptions and GymForge branding are historical. Check current routes in [the navigation map](docs/NAVIGATION-MAP.md) and implementation before changing behaviour.

## Architecture

- React 18, Vite, React Router with BrowserRouter and plain JavaScript/JSX. Keep shared UI contracts in JSDoc. Avoid framework upgrades or new dependencies without a concrete reason.
- `src/main.jsx` upgrades legacy hash links and mounts auth and account providers. `src/App.jsx` owns routes, titles, fallbacks and lazy boundaries. The root selects the appropriate Today experience. Keep `/home` available to returning users.
- Reuse `src/ui/`, `src/components/` and `src/pages/`. Keep business rules in `src/lib/` so the API and browser can share pure functions. The nutrition bundle is prefetched for the public offline shell. Update bundle checks and verify offline loading if changing lazy boundaries.
- `server/app.js` configures Express 4. `server/index.js` starts the local server. `api/index.js` is the Vercel entry point. Keep routes in `server/routes/`, auth in `server/auth/` and provider adapters and safety rules in `server/coach/`.
- PostgreSQL and Prisma 6 live in `prisma/`. Follow existing field names and table mappings. Commit versioned migrations for schema changes. Never edit released migrations or reset a shared database.
- Public assets and the service worker live in `public/`. Maintain asset rights and credits. Review data and media licences before distributing new content.

## Data boundaries

- Use `useAuth()` for identity and `useAccountData()` for saved records. Keep guest browser storage and server-backed accounts separate. Use the one-time import decision only for eligible accounts, preserving guest copies and existing account data.
- Use local calendar keys on load and save. Handle midnight, daylight changes and user time zones. Keep weight in kilograms internally. An unknown nutrient is different from zero.
- Preserve old storage keys, slug aliases, stored prescriptions and clean URLs. Read saved records independently. Use client-generated IDs and server uniqueness for retryable writes. Scope IndexedDB, drafts, offline profiles and queue replay to the owner. Never cache private API responses in the service worker.
- REST endpoints use `/api/v1`, Zod validation and the existing async wrapper. Return `{ error: { code, message, details? } }` with suitable HTTP status. Coach streams newline-delimited JSON after acceptance. Protect private routes with `requireAuth`, derive the user from the session and check ownership in queries. Preserve consent checks and the owner header on queued work.
- Keep Argon2id, HTTP-only cookies, hashed rotating refresh tokens, atomic rotation, origin checks, throttles and generic reset responses. Do not expose secrets, private records or reset URLs in logs or client errors. Development reset links are private. Protect deletion, export and cross-account isolation. Keep the scheduled endpoint authenticated with CRON_SECRET and deduplicate by user and date.

## Training, nutrition and Coach

- Plan eligibility requires a matching library slug, guide and anatomy mapping. Update [coverage](docs/PLAN-COVERAGE.md) and tests together. Keep suggestions deterministic and compatible with equipment, experience, restrictions, schedule and session uniqueness. Warn when coverage is limited. Never invent movement variants or images.
- Keep catalogue IDs stable by seeding via slug upserts. Remove only obsolete entries. Save favourites by library slug. Verify plan version and guest cache invalidation before changing generation.
- Preserve separate weight and rep guidance. Avoid false progress from skipped, shortened, timed or custom sessions. Respect effort, injury limits, recovery and existing safety exclusions.
- Retain nutrition safety checks, allergy filters, conservative targets, restricted states and referral language. No clinical diets or deficit planning for minors or pregnancy. Verify any health-related rule against reliable sources before changing it.
- Keep Coach keys, budget reservations and provider calls on the server. Local replies must work without external services. Never apply plan proposals without authenticated approval. Test failure, concurrency and fallback paths after Coach changes.

## Interaction and accessibility

Use the charcoal and lime tokens in `src/styles/tokens.css`, existing styles, touch rules and motion preferences. Keep coral for anatomy. Prefer one clear primary action, readable labels, visible keyboard focus, native semantics, named controls and 44px targets. Preserve muscle-map button alternatives, dialog focus return and non-disruptive timer announcements. Respect both app and system reduced motion. Never delay saving for animation. Review 320, 375, 768 and 1440px widths.

## Work and release

1. Follow [README](README.md) for fresh setup. Use a dedicated local database. Run `npm run dev` for the frontend and API. Use `npm run db:migrate -- --name meaningful_name` only for new development schema changes. Use `npm run db:deploy` for existing migrations on a confirmed target.
2. Run `npm run lint`, `npm test`, `npm run typecheck:ui`, `npm run build`, `node scripts/check-bundle.js` and `node scripts/check-contrast.mjs`. Keep the main bundle within budget and account for on-demand chunks separately.
3. Run `npm run check:routes`, `npm run check:motion` and `npm run audit` on the current build. For releases run `npm run audit:full` and `npm run audit:stress`. Inspect failures and report remaining warnings. See [audit notes](e2e/audit/README.md). Use disposable PostgreSQL for integration tests. Never target Neon for tests.
4. Update progress, setup, routing and configuration docs when affected. Keep generated reports, credentials, dependencies, local tools and build output out of commits. Review the diff and commit only requested files. Push only when requested.
5. Vercel builds from Git and serves the SPA and API. Neon schema changes and catalogue imports are separate operations. Follow [deployment](docs/DEPLOYMENT.md) and [launch](docs/LAUNCH.md) guidance. Keep runtime, migration and backup credentials separate.
6. Report changed files, important decisions, test outcomes and unverified steps. Give exact commands for deployment and a short click-through check. Distinguish local fixtures from production evidence.
