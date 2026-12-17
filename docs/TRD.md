# GymForge — Technical Requirements Document and Delivery Plan

Part A is the product/technical spec (condensed from the original TRD v1.0). Part B is the spec for each of the 20 build checkpoints,
in build order. Status lives in `PROGRESS.md`. Conventions and rules live in `AGENTS.md`.

---
# PART A — Requirements

## A1. Summary
GymForge goes from a static six-page prototype to a production-grade full-stack product: accounts, server-side data, a full exercise
library, a nutrient database, personalised workout and diet plans with trackers, a behavioural coaching layer, and an AI coach.
Estimates assume a learner building with AI assistance (±40%), roughly 515 hours for the full vision. Build in gated phases and
ship a resume-ready slice early (through checkpoint 8).

## A2. Goals
1. Accounts and server-side persistence; data follows the user across devices.
2. Complete exercise library (hundreds of movements): filters, detail pages, safe substitutions.
3. Workout engine respecting equipment, experience, schedule and injuries; progresses load over time.
4. Nutrient database (general + Indian foods), food logging, daily nutrient view.
5. Accurate BMR, TDEE and macro targets from real inputs (age, sex, height, weight, activity, goal).
6. Customised diet plans (veg, eggetarian, non-veg, vegan) with swaps, plus a meal tracker.
7. Behavioural layer: adherence tracking, nudges, missed-session recovery, weekly reviews.
8. AI coach grounded in the user's own data, with hard safety limits.
9. Production practice: CI/CD, tests, monitoring, security, privacy, documentation.

Non-goals for v1: payments/subscriptions, social feed, native apps, wearables, clinical or medical diets, moderated user-generated food database.

## A3. Scope reality checks (decisions that follow from the data)
- **Exercises:** import the free-exercise-db dataset (873+ exercises, Unlicense; we have 876 rows). It supplies muscles, equipment, level, force,
  mechanic, instructions, images. It does NOT supply coaching cues, common mistakes, injury contraindications or beginner alternatives:
  curate fully for ~60 core beginner movements, tag the rest by rules. Verify image rights separately before commercial use.
- **Foods:** USDA FoodData Central (CC0, free API key, 600,000+ foods; ~1,000 requests/hour/IP on a standard key). Do NOT copy all rows. Import
  Foundation + SR Legacy (~7,800 SR Legacy foods) as the core set, search the live API for the long tail, cache every food a user logs.
- **Indian foods:** IFCT 2017 (NIN Hyderabad) has 528 key foods / 151 components, mostly raw, no cooked dishes; Indian Nutrient Databank adds
  recipes. Redistribution terms unclear → confirm with publishers before bundling. Fallback: use them as reference to hand-build ~150 common
  Indian foods/dishes and mark each value's source.
- **Nutrients:** store as rows (food, nutrient, amount per 100 g), not columns. Coverage varies: missing = unknown, never zero.
- **Health safety:** enforce in code (see AGENTS.md §12): calorie floor, no deficit plans for under-18s or pregnancy, red-flag referral, not-medical-advice notice.

## A4. Functional requirements (P0 = needed for a credible v1, P1 = important, P2 = later) → checkpoint
| ID | Requirement | Pri | CP |
|---|---|---|---|
| A1 | Register, login, logout with email + password | P0 | 4 (done) |
| A2 | Session refresh, password reset by email, account deletion and data export | P0 | 4 (refresh, reset done), email 7, deletion/export 20 |
| A3 | Offer a one-time browser data import for any signed-in account with no server data | P1 | 5 |
| O1 | Onboarding v2: age, sex, height, weight, optional body fat, goal, experience, days, session length, equipment, injuries, diet type, allergies, cuisine, meals per day | P0 | 6 |
| E1 | Exercise library: search, filters (muscle, equipment, level, movement pattern), detail page `/exercises/:slug` | P0 | 2/3 done (movement pattern filter later) |
| E2 | Favourites; substitution suggestions by muscle, pattern, equipment | P1 | 5 (favourites), 9 (substitutions) |
| W1 | Rules-based workout generator using equipment, experience, schedule, injury tags | P0 | 9 |
| W2 | Progression: double progression, suggested next weights, deload on stall or every 4-6 weeks | P1 | 10 |
| W3 | Swap an exercise mid-session; skip or shorten a session | P1 | 10 |
| L1 | Log sets (reps, weight, optional RPE), edit/delete, and detect PRs | P0 | 5 (reps, weight, undo), 10 (RPE, edit/delete, PRs) |
| L2 | History, per-exercise charts, weekly volume per muscle | P1 | 11 |
| N1 | Food search (general + Indian), portions in grams and household units | P0 | 12-13 |
| N2 | Meal logging with calories, macros, micronutrient view for the day | P0 | 13-14 |
| N3 | Custom foods and saved meals (P1); barcode scan (P2, Open Food Facts, ODbL) | P1/P2 | 13 |
| D1 | Diet plan generator hitting calorie and protein targets within diet constraints | P1 | 15 |
| D2 | Meal swaps keeping macros in tolerance; weekly shopping list | P2 | 16 |
| T1 | BMR/TDEE/macro engine (Mifflin-St Jeor, Katch-McArdle); adaptive targets from weight trend | P0 | 6 (engine), 17 (adaptive) |
| T2 | Weight, measurement and photo tracking with trend charts | P1 | 17 |
| B1 | Adherence score, streaks with a freeze option, reminders | P1 | 18 |
| B2 | Missed-session recovery, plateau detection, weekly review summary | P1 | 18 |
| C1 | AI coach chat grounded in plan and logs, with tools and safety limits | P1 | 8 (lite), 19 (full) |
| C2 | AI-proposed plan changes the user must approve | P2 | 19 |
| X1 | Admin tools to review/correct exercise and food data | P2 | after 20 |

## A5. Architecture and technology
Browser (React SPA, installable as PWA later) → HTTPS → Express API → PostgreSQL; API also calls USDA FoodData Central and an LLM provider.
Background jobs (reminders, weekly reviews) via `node-cron` first, a queue (BullMQ + Redis) later.

| Layer | TRD choice | Actual / note |
|---|---|---|
| Frontend | React, TypeScript, Vite, React Router, TanStack Query | React 18, **JavaScript**, Vite 7, React Router 7 (BrowserRouter); TanStack Query optional |
| Styling | Keep the CSS-variable design system | done, `src/styles.css` |
| Backend | Node, Express, TypeScript, Zod | Node ESM, **Express 4**, Zod 4, JavaScript |
| Database | PostgreSQL + Prisma | Prisma **6** |
| Search | Postgres `pg_trgm` + full text | `contains` for now; trigram when needed |
| AI storage | `pgvector` | at checkpoint 19 |
| Auth | Own email+password (argon2id), short-lived access + rotating refresh in httpOnly cookies | built |
| Jobs | node-cron first | checkpoint 18 |
| CI/CD | GitHub Actions: lint, typecheck, test, build, deploy | checkpoint 7 |
| Observability | Sentry, pino logs, health checks | health exists; rest at 20 |

Hosting path: deploy first (checkpoint 7) on a low-friction platform (managed Postgres + Node host + static hosting). Later optionally migrate to AWS with infrastructure as code
(S3 + CloudFront, container service, RDS PostgreSQL, Secrets Manager, CloudWatch). Check current free-tier/credit terms before committing.

AI integration rules: the browser never talks to the LLM or holds keys. The server assembles context, calls the provider through a thin wrapper (swappable), and enforces rate limits, token caps and logging.

## A6. Data model (indicative; all tables have id, created_at, updated_at; ★ = exists today)
```
★ users(email, password_hash, ...)          — later add: role, deleted_at
★ refresh_tokens, ★ password_resets
profiles(user_id, sex, birth_date, height_cm, activity_level, goal, experience, days_per_week, session_minutes,
         diet_type, allergies[], injuries[], unit_pref)
body_metrics(user_id, date, weight_kg, body_fat_pct, waist_cm, ...)
★ exercises(slug, name, level, force, mechanic, category, equipment, primaryMuscles[], secondaryMuscles[], instructions[], images[])
   — to add: cues[], mistakes[], contraindication_tags[], movement_pattern, video_url
exercise_alternatives(exercise_id, alternative_id, reason)
workout_plans(user_id, split, start_date, weeks, status, generated_by)
plan_days(plan_id, day_index, label)
plan_day_exercises(plan_day_id, exercise_id, order, sets, rep_min, rep_max, rest_s)
workout_sessions(user_id, plan_day_id, date, started_at, finished_at, notes)
session_sets(session_id, exercise_id, set_no, reps, weight_kg, rpe, done)
user_favourites(user_id, exercise_id)
foods(source, source_id, name, brand, category, is_custom, owner_id)           — unique (source, source_id)
nutrients(code, name, unit, group)
food_nutrients(food_id, nutrient_id, amount_per_100g)                           — missing row = unknown
food_portions(food_id, label, grams)
meal_logs(user_id, date, meal_type) / meal_log_items(meal_log_id, food_id, grams)
nutrition_targets(user_id, from_date, kcal, protein_g, carbs_g, fat_g, fibre_g)
meal_plans(user_id, week_start, status) / meal_plan_items(meal_plan_id, day_index, meal_type, food_or_recipe_id, grams)
events(user_id, type, payload_json, occurred_at)                                — behavioural event log
notifications(user_id, kind, scheduled_for, sent_at)
ai_conversations(user_id) / ai_messages(conversation_id, role, content, tool_calls)
kb_chunks(source, text, embedding)                                              — coach knowledge base (pgvector)
```
Key indexes: trigram on `foods.name` and `exercises.name`; `(user_id, date)` on logs and metrics; unique `(source, source_id)` on foods. Weights in kg.

## A7. Core engines
**Energy and macros (checkpoint 6, adaptive at 17)**
- BMR Mifflin-St Jeor: `10*kg + 6.25*cm - 5*age + 5` (men) or `- 161` (women). With body fat known: Katch-McArdle `370 + 21.6 * leanMass(kg)`.
- TDEE = BMR × activity factor (1.2, 1.375, 1.55, 1.725, 1.9).
- Goal adjustment: about -10 to -20% fat loss, +5 to +10% muscle gain, 0 maintenance. Apply the calorie floor.
- Protein 1.6-2.2 g/kg; fat at least ~20-25% of calories; carbs fill the rest.
- Adaptive: compare a 7-day moving average of weight with logged intake over 2-3 weeks (~7,700 kcal per kg of body-mass change) to estimate real expenditure,
  then adjust. Require enough logged days before adapting.

**Workout generator (rules first, explainable; checkpoint 9)**
1. Choose split from days/week and session length. 2. Day templates have slots by movement pattern: squat, hinge, horizontal push, horizontal pull,
vertical push, vertical pull, then accessories. 3. Per slot filter exercises by equipment, level, injury tags; score by muscle coverage, favourites, variety.
4. Set/rep scheme by goal and experience; rest by exercise type. 5. Progression: double progression (reps up to top of range, then add weight);
deload when two consecutive sessions miss targets or on schedule. 6. Every choice returns a **reason string** so the UI can explain the plan.
Learning-based ranking only after real usage data exists.

**Diet plan generator (checkpoint 15)**: input kcal + protein targets, diet type, allergies, cuisine, meals/day. Select from a curated meal/recipe pool using greedy selection +
local search to land within tolerance (5% calories, 10% protein). Upgrade to integer linear programming if greedy is poor. Allergies and diet type are HARD constraints applied before scoring.

**Behavioural engine (checkpoint 18)**: record every meaningful action in `events`; derive adherence score (completed ÷ planned sessions over rolling 14 days); two missed sessions in a row →
offer a short easy re-entry session (no guilt messaging); streaks with one freeze per week; reminder timing learned from usual training time; plateau detection from stalled weights;
weekly review (wins, misses, one suggested change). Rule-based so every nudge is explainable and testable.

**AI coach (checkpoints 8 and 19)**: context builder (profile, current plan, last 14 days of logs, adherence, targets). Tools: `get_plan`, `get_recent_logs`, `search_exercises`, `search_foods`,
`propose_plan_change`. Retrieval over a curated knowledge base (`kb_chunks`). Guardrails in code: scope limited to fitness and nutrition, calorie floor enforced outside the model, red-flag
topics → referral message, plan changes are proposals the user must approve. Quality: fixed evaluation set of ~50 prompts re-run on every prompt/model change; log conversations; per-user rate limits and token caps.

## A8. API outline (REST, JSON, `/api/v1`, Zod-validated, one error format; ★ = exists)
- Auth: ★`POST /auth/register|login|refresh|logout|forgot|reset`
- Profile: ★`GET /me`; `PATCH /me`, `DELETE /me`, `GET /me/export`
- Exercises: ★`GET /exercises`, ★`GET /exercises/:slug` (+similar), ★`GET /exercises/meta`; `GET /exercises/:slug/alternatives`; `POST|DELETE /exercises/:slug/favourite`
- Plans: `POST /plans/generate`, `GET /plans/current`, `POST /plans/:id/swap`
- Sessions: `POST /sessions`, `PATCH /sessions/:id`, `POST /sessions/:id/sets`, `GET /sessions?from&to`
- Foods: `GET /foods?q=`, `GET /foods/:id`, `POST /foods` (custom)
- Meals: `GET|POST /meals?date=`, `PATCH|DELETE /meals/:id`, `GET /nutrition/summary?date=`
- Diet plans: `POST /diet-plans/generate`, `GET /diet-plans/current`
- Progress: `GET|POST /metrics`, `GET /progress/summary`
- Coach: `POST /coach/messages` (streamed), `GET /coach/conversations`
Logging endpoints are idempotent (client-generated ids) so offline writes can be retried.

## A9. Frontend plan
Target routes: `/`, `/onboarding`, `/plan`, `/workout`, `/exercises`, `/exercises/:slug`, `/nutrition`, `/log`, `/progress`, `/coach`, `/settings` (+ auth routes).
Small global state only for auth and the active workout. Offline-first workout logging (service worker + IndexedDB queue) is a standout feature for gym dead zones.
Reusable components to extract as pages grow: Nav, Card, Tag, SetBox, RestTimer, ProgressLine, MacroCell. Accessibility to WCAG 2.1 AA, Lighthouse ≥ 90 on key pages, bundle budget with route-level code splitting.

## A10. Non-functional, security, privacy
- Performance: API reads p95 < 300 ms; food/exercise search < 200 ms; first load < 3 s on a mid-range phone over 4G.
- Reliability: automated daily DB backups with a tested restore; health-check endpoint; zero-downtime deploys.
- Security (OWASP Top 10): argon2id; httpOnly secure cookies + CSRF protection; strict input validation; rate limiting on auth and AI routes; helmet; secrets only in env or a secrets manager;
  dependency scanning (Dependabot); least-privilege DB roles.
- Privacy: weight, diet, injury data is sensitive health information. Collect only what's needed, explicit consent, deletion and export, plain-language privacy policy, review India's DPDP Act 2023 and current rules before public launch.
- Compatibility: current Chrome, Safari, Firefox, Edge; mobile first.

## A11. Testing strategy
Unit tests for all engines (BMR, TDEE, macros, generator, progression, adherence) with known-answer cases, ≥ 80% coverage there. Integration tests for API routes against a real test DB.
Playwright e2e for: sign up → onboard → get a plan → log a workout → log a meal. Data-quality checks on imports (units sane, calories ≈ 4P + 4C + 9F within tolerance, no negatives, duplicate detection).
AI evaluation set (~50 prompts) and safety tests: red-flag prompts must refer; the calorie floor must hold.

## A12. Risks
Scope creep (tiered imports, curate depth only for core movements/foods) · dataset licence/image rights (record source + licence per dataset) · unsafe advice (server-side guardrails, human-reviewed templates) ·
incorrect nutrition data (import validators, unknown ≠ zero) · AI hallucination/cost (tool-grounded answers, eval set, per-user caps) · over-reliance on AI-written code (the learning gate) ·
DSA prep competing for hours (ship the resume slice first) · free-tier/API rate limits (cache FDC responses, budget alerts).

## A13. Data sources (re-verify licences before ingesting)
| Source | Content | Licence / access | Notes |
|---|---|---|---|
| USDA FoodData Central | 600k+ foods (Foundation, SR Legacy, Branded) | CC0; free API key; ~1,000 req/hr/IP; citation requested | Foundation updated twice a year, Branded monthly; cache |
| free-exercise-db | 873+ exercises with muscles, equipment, level, instructions, images | Unlicense | dataset, not API; verify image rights |
| IFCT 2017 (ICMR-NIN) | 528 key Indian foods, 151 components | published tables; confirm redistribution | mostly raw, no cooked dishes |
| Indian Nutrient Databank | ~1,100 raw foods, ~1,000 recipes | open-access paper; confirm dataset licence | fills the cooked-dish gap |
| Open Food Facts | packaged foods, barcodes | ODbL (attribution + share-alike) | optional, barcode scanning |

## A14. Learning gate
Before starting the next checkpoint the owner should be able to explain every file written in the previous one and change one behaviour themselves. Therefore: explain files in plain language, keep code simple and commented where non-obvious.

---
# PART B — The 20 checkpoints (build order)

Each lists scope → exit criteria → notes. "TRD hrs" are the original phase estimates. After #8 the project is a resume-ready full-stack, AI-integrated project; everything after makes it a fuller product.

## 1. React conversion — DONE
Six pages as React components with routing, one shared stylesheet, localStorage behaviour preserved. Exit: all pages navigable, workout/streak/onboarding work as in the static version.

## 2. Full exercise library — DONE
Import dataset (`scripts/fetch-exercises.mjs` → `src/data/exercises.json`), `/exercises` with search + filters + favourites filter, `/exercises/:slug` for every exercise, video slot (`src/data/videos.js`), curated squat guide.
Exit: every exercise opens its own page; filters work.

## 3. Backend and database — DONE
Express + PostgreSQL + Prisma, `exercises` table seeded (876), API for list/meta/detail, health endpoint, Vite proxy; the library now reads from the API.
Exit: `/api/v1/health` ok; library works from the DB.

## 4. Login and accounts — DONE
Register, login, logout, refresh rotation, forgot/reset (link printed to console), `/me`, `AuthProvider`, nav login/logout, strong-password rules + live checklist, logout confirmation.
Exit: create an account, log out, log back in, reset a password.

## 5. Server-side data — IMPLEMENTED, LIVE VERIFICATION PENDING
Save profiles, workout sessions, actual reps and weight, and favourites to the account. Guests keep their browser data.
An empty account can import existing browser data or skip once, from either signup or login. The browser copy stays in place.
Tables are `profiles`, `workout_sessions`, `session_sets`, and `user_favourites`. Endpoints are `GET|PATCH /me`,
`POST /me/local-import`, `POST /sessions`, `PATCH /sessions/:id`, `POST /sessions/:id/sets`, `GET /sessions?from&to`,
`GET /exercises/favourites`, and `POST|DELETE /exercises/:slug/favourite`. Client-generated IDs prevent duplicate logs on retry.
The data layer supplies the profile to Onboarding, Plan, and Nutrition, the daily session to Workout, the streak history to Plan,
and the favourites to the exercise pages. Exit when account data survives clearing browser storage and is visible after login
on a second device.

## 6. Better onboarding + accurate BMR (TRD phase 3, tests)
Scope: onboarding v2 (O1): age/birth date, sex, height, weight, optional body fat, goal, experience, days/week, session length, equipment, injuries, activity level, **diet type (veg/eggetarian/non-veg/vegan), allergies,
cuisine, meals per day**. Build the energy/macro engine as pure functions (Mifflin-St Jeor, Katch-McArdle, TDEE factors, goal adjustments, protein/fat rules, calorie floor, under-18/pregnancy no-deficit rule),
replace `calcNutrition` in `storage.js`, persist `nutrition_targets`. Compute week number from the plan start date. Introduce **Vitest** with known-answer tests for the engine.
Exit: BMR matches known worked examples; floor and under-18 rules proven by tests; nutrition + plan pages show real targets.

## 7. Go live (TRD phase 2 hosting, CI)
Scope: deploy static frontend + API + managed Postgres on a low-friction platform (choose with the owner; check current free-tier terms). Env/secrets, CORS/cookie strategy (same-site or reverse proxy; `secure` cookies),
clean URLs with SPA fallback, production build config, Prisma `migrate deploy` + seed, GitHub Actions (lint/build/test), real password-reset emails via an email service (verified sender), `npm audit` review,
exercise image rights check or self-hosting, health checks. Exit: a public URL where a stranger can register, log in, and use the library; reset emails arrive.

## 8. AI coach (lite) (TRD phase 8 lite, ~45h full)
Scope: server-only LLM wrapper (provider-agnostic), context builder (profile, plan, last 14 days of logs, targets), tools `get_plan`, `get_recent_logs`, `search_exercises`, streamed `POST /coach/messages`,
`ai_conversations`/`ai_messages` tables, guardrails in code (scope, red flags → referral, calorie floor outside the model), per-user rate limits and token caps, conversation logging, a first small eval set.
Needs decisions: LLM provider and monthly cost cap. Exit: answers use the user's own data; red-flag prompts refer; costs capped. **After this the project is resume-ready.**

## 9. Smart workout generator (TRD phase 4, ~50h)
Scope: rules-based generator per A7 (movement-pattern slots; filters by equipment, level, injury tags; scoring; set/rep by goal and experience; **reason strings**). Curate cues, mistakes, contraindication tags, movement pattern and beginner alternatives for ~60 core exercises, rule-tag the rest.
Tables: `workout_plans`, `plan_days`, `plan_day_exercises`, `exercise_alternatives`. Replace hard-coded `SPLITS`/`WORKOUT` in `src/data.js`; Workout page renders today's planned day; substitution suggestions (E2).
Exit: a bodyweight-only user never sees a barbell; the plan explains itself.

## 10. Progression and swaps
Double progression, suggested next weights, deload on two consecutive misses or every 4-6 weeks, PR detection (L1), optional RPE, swap an exercise mid-session, skip/shorten a session (W2, W3).
Exit: next-session weights suggested from logged history; PRs flagged; swaps persist.

## 11. Workout history and charts (L2)
`GET /sessions` range, history list, per-exercise charts, weekly volume per muscle. Keep the bundle small (lightweight chart approach, route-level code splitting). Exit: charts reflect logged data.

## 12. Food database (TRD phase 5, ~80h shared with 13-14)
Import USDA SR Legacy + Foundation as the core set; curated ~150 Indian foods/dishes with a `source` per value (unless licences are confirmed for IFCT/INDB); live FDC search with caching for the long tail.
Tables `foods`, `nutrients`, `food_nutrients`, `food_portions`; unique `(source, source_id)`; `pg_trgm` index; import validators (4P+4C+9F ≈ kcal tolerance, no negatives, duplicates, unit sanity). Missing = unknown. Record licence per dataset.
Exit: search returns general and Indian foods with full nutrient data.

## 13. Food search and meal logging
`GET /foods?q=`, portions in grams and household units, meal logging (`meal_logs`, `meal_log_items`), daily totals, custom foods and saved meals (N3). Exit: log a full day and see calories and macros.

## 14. Daily nutrient breakdown
Micronutrient view for the day vs targets/reference intakes, correct handling of unknown vs zero. Exit: key micronutrients displayed for a logged day.

## 15. Custom diet plans (TRD phase 6, ~50h)
Curated meal/recipe pool (including Indian veg/non-veg), generator per A7 with diet type and allergies as hard constraints, tolerance 5% kcal / 10% protein, `meal_plans`/`meal_plan_items`. Uses the diet type + allergies collected at #6.
Exit: veg and non-veg users get valid plans within tolerance.

## 16. Meal swaps and shopping list (D2)
Swap a meal keeping macros within tolerance; weekly shopping list aggregated from the plan. Exit: swaps never break the targets.

## 17. Body progress tracking + adaptive targets (T2, T1)
`body_metrics`; weight, measurements (photos optional later) with trend charts; adaptive calorie targets from a 7-day moving average vs logged intake over 2-3 weeks; require enough logged days.
Exit: targets adjust from real data and explain why.

## 18. Behavioural coaching (TRD phase 7, ~40h)
`events` log; adherence score (rolling 14 days); two-missed-sessions re-entry flow; streaks with one freeze/week; reminders (`node-cron`, `notifications`); plateau detection; weekly review.
Rule-based and explainable. Exit: missed-session flow works end to end.

## 19. AI coach (full)
Add nutrition + diet data to the context; tools `search_foods`, `propose_plan_change` (user must approve, C2); retrieval over `kb_chunks` with pgvector; full ~50-prompt evaluation set re-run on prompt/model changes; safety tests.
Exit: eval set passes; red-flag prompts refer; the calorie floor holds; costs capped.

## 20. Security, monitoring, backups, offline logging (TRD phase 9, ~50h)
Sentry + structured logs (pino), rate limits on auth and AI routes, helmet, CSRF hardening, Dependabot, least-privilege DB roles, daily backups with a **tested restore**, account deletion and data export (A2),
privacy policy + consent flow (DPDP review), offline-first workout logging (service worker + IndexedDB queue with idempotent client ids), WCAG 2.1 AA, Lighthouse ≥ 90, bundle budget, optional AWS migration with IaC.
Exit: clean security checklist; restore drill done; workout logging works with no signal.

## After 20 (TRD phase 10, ~20h)
README with architecture diagram, demo video, case study, interview notes, public repo and a live link a recruiter can use in 5 minutes.
