<h1 align="center">LiftStreak</h1>

<p align="center">
  Plan your training week, log each set and see what to try next.
</p>

<p align="center">
  <a href="https://liftstreak.vercel.app/home"><strong>Open LiftStreak</strong></a> &nbsp;·&nbsp;
  <a href="https://liftstreak.vercel.app/workout?mode=custom">Log a workout</a> &nbsp;·&nbsp;
  <a href="https://liftstreak.vercel.app/muscles">Explore muscles</a> &nbsp;·&nbsp;
  <a href="#local-setup">Run locally</a>
</p>

[![LiftStreak homepage with a choice between building a plan and logging a workout](docs/images/home.jpg)](https://liftstreak.vercel.app/home)

LiftStreak is a full-stack training and nutrition app. Start with a guided plan for your first 90 days, or bring a routine you already use. Both paths feed the same training history.

**Try it without an account.** [Build a plan](https://liftstreak.vercel.app/onboarding) for the equipment you have, or [open the exercise library](https://liftstreak.vercel.app/exercises) and search for a movement. Guest activity stays in that browser.

## A week in LiftStreak

### 01 &nbsp; Plan the week

Choose three to six training days, your experience level and the equipment available. **Today** puts the next workout beside the weekly schedule. If you miss a session, review the available options before moving it.

[![Today shows a four-exercise Legs A session, a six-day schedule and a missed workout review](docs/images/today.jpg)](https://liftstreak.vercel.app/)

### 02 &nbsp; Find the right movement

Search 889 exercises by name or shorthand such as `OHP`, filter by muscle or equipment, and save favourites. On the muscle map, select a region to see what it does and which exercises target it.

[![Exercise library with muscle filters and movement cards](docs/images/library.jpg)](https://liftstreak.vercel.app/exercises)

### 03 &nbsp; Choose a movement and log a set

Record reps, weight or timed work. If equipment is busy, review a substitute and choose whether the swap applies today or to future sessions.

<table>
  <tr>
    <td width="45%" valign="top">
      <a href="https://liftstreak.vercel.app/workout"><img width="100%" src="docs/images/training.jpg" alt="Barbell squat logger with eight reps at 40 kg saved and the rest timer running"></a>
      <br><strong>Workout logger</strong><br>Repeat a set, adjust the load or extend the rest timer.
    </td>
    <td width="55%" valign="top">
      <a href="https://liftstreak.vercel.app/muscles?muscle=biceps"><img width="100%" src="docs/images/map.jpg" alt="Front and back muscle map showing the biceps and matching exercises"></a>
      <br><strong>Muscle explorer</strong><br>Compare primary and supporting muscles before choosing a movement.
    </td>
  </tr>
</table>

### 04 &nbsp; Review and adjust

| Area | What you can do |
| --- | --- |
| [Training history](https://liftstreak.vercel.app/history) | Compare sessions and personal records. Scheduled workouts use previous sets to suggest a weight or rep target. |
| [Body progress](https://liftstreak.vercel.app/body-progress) | Track weight and measurements over time. |
| [Nutrition](https://liftstreak.vercel.app/nutrition) | Log portions, review daily intake and generate meals around dietary preferences and exclusions. |
| [Coach](https://liftstreak.vercel.app/coach) | Sign in for training guidance. Built-in responses work without an external AI key. Review [data sharing](https://liftstreak.vercel.app/privacy) before opting into external AI. |

*Screenshots show the live app with sample guest data.*

## Engineering

The same interface supports two storage paths. [The data layer](src/lib/accountData.jsx) selects browser storage for guests and the authenticated API for accounts. An eligible empty account can import guest activity once. Account holders can sync between devices, export their records and delete their account.

```mermaid
flowchart LR
    UI[React interface] --> Data[Data layer]
    Data -->|Guest| Local[Browser storage]
    Data -->|Signed in| API[Express API]
    Data -->|Offline sets| Queue[IndexedDB]
    Queue -->|Reconnect with same account| API
    API -->|Prisma| DB[(PostgreSQL)]
```

**Offline workouts.** Open the workout online first in a browser with IndexedDB and Web Locks. After reconnecting, check the sync indicator before clearing browser data. The service worker caches public app files. Private API responses stay outside that cache.

| Layer | Implementation |
|---|---|
| Interface | React 18, Vite, React Router, CSS and Lucide icons in `src/` |
| API | Node.js and Express 4 in `server/`, Zod validation, REST under `/api/v1`, streamed Coach replies |
| Accounts | Argon2id password hashes, JWT access cookies, rotating refresh tokens and Brevo reset emails |
| Database | PostgreSQL through Prisma 6, schema and migration history in `prisma/` |
| Hosting | Vercel serves the frontend and routes API requests through `api/index.js`. Neon hosts production PostgreSQL. |
| Quality | Vitest, Playwright, Axe, TypeScript checks for shared UI and GitHub Actions |

## Local setup

These commands use PowerShell.

Use Node.js 22.12+ on the 22.x line, npm, Git and PostgreSQL 16 or newer. Put PostgreSQL command-line tools on PATH. If you already extracted the source ZIP, start in its root and skip the first two lines.

```powershell
git clone https://github.com/devagarwal2709/liftstreak.git
Set-Location liftstreak
npm ci
createdb -U postgres liftstreak
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Only copy the example for a fresh setup. Open `.env` in VS Code. Set `DATABASE_URL` to your local PostgreSQL connection string with a URL-encoded password. Set `JWT_SECRET` to a fresh random value. This command copies one to the Windows clipboard.

```powershell
node -p "require('node:crypto').randomBytes(32).toString('hex')" | Set-Clipboard
```

Paste it after `JWT_SECRET=`, save the file and clear the clipboard. Check that a shell-level `DATABASE_URL` is not overriding the local file. Use a dedicated local database. The exercise seed removes rows absent from the source catalogue.

```powershell
npx prisma generate
npm run db:deploy
npm run db:seed
npm run dev
```

Visit [localhost:5173](http://localhost:5173/home) and [API health](http://localhost:4000/api/v1/health). Vite proxies API calls to port 4000. In development without Brevo the API terminal prints a private password reset link. Keep it private.

<details>
<summary><strong>Optional setup · Food catalogue</strong></summary>


The exercise seed and food import are separate. For full food search, use Python 3.11+, psql and an internet connection. From the project root, run this in a second terminal with the same local database. It passes the local configuration to the importer, which checks two USDA downloads and combines them with Indian food records.

```powershell
node --env-file=.env -e "require('node:child_process').execFileSync('python',['scripts/import-foods.py'],{stdio:'inherit'})"
```

See [.env.example](.env.example) for optional AI, USDA lookup, email, monitoring and scheduler settings. Basic training needs no provider keys.

</details>

## Verification

[![Continuous integration](https://github.com/devagarwal2709/liftstreak/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/devagarwal2709/liftstreak/actions/workflows/ci.yml)

<details>
<summary><strong>Run the local checks</strong></summary>


For the browser checks, use installed Chrome on Windows or run `npx playwright install chromium`. Build before testing routes. Use a fresh build after source changes.

```powershell
npm run lint
npm test
npm run typecheck:ui
npm run build
node scripts/check-bundle.js
node scripts/check-contrast.mjs
npm run check:routes
npm run check:motion
npm run audit
npm run audit:full
npm run audit:stress
```

The [browser audit](e2e/audit/README.md) uses fixtures. Its generated reports stay local. For real database tests use the isolated [Coach and reminder check](docs/DEPLOYMENT.md#coach-and-reminder-integration-checks). CI also runs account checks on a disposable PostgreSQL instance.

</details>

<details>
<summary><strong>Package a clean source archive</strong></summary>


From a reviewed commit, run the following in the repository root. Git includes tracked files from that commit only. Verify the archive contents before sharing. Keep generated reports, local settings and credentials outside Git.

```powershell
git archive --format=zip --prefix=liftstreak/ --output=../LiftStreak-source.zip HEAD
```

</details>

## Deployment and documentation

Read [deployment instructions](docs/DEPLOYMENT.md). Vercel builds the application from Git. Apply pending production migrations separately before deploying dependent code. Never use production credentials for testing.

[Route map](docs/NAVIGATION-MAP.md) · [Exercise coverage](docs/PLAN-COVERAGE.md) · [Engineering notes](docs/PROGRESS.md) · [Anatomy attribution](public/anatomy-LICENSE.txt)
