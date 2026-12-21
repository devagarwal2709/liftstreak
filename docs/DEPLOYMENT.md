# Deploy LiftStreak

## Production on Vercel

[Live app](https://liftstreak.vercel.app/) · [Health check](https://liftstreak.vercel.app/api/v1/health) · [Launch checks](LAUNCH.md)

1. Use the existing Vercel project **liftstreak** linked to the GitHub repository **devagarwal2709/liftstreak**. For a new installation, import the repository root using the Vite preset and Node 22.12 or newer on the 22.x line. Avoid creating a second project for the same production URL.
2. Configure the Production environment using [the template](../.env.example). Set DATABASE_URL to the Neon runtime connection, JWT_SECRET to an independent random value, and BREVO_API_KEY and BREVO_SENDER_EMAIL for password recovery. Set APP_URL to the exact HTTPS origin or let Vercel provide the stable production domain. Use a separate database for previews. Never expose server keys through VITE variables.
3. For a fresh database or a pending migration only, run `npm run db:production` from Windows on a trusted machine with the direct Neon migration URL. The helper stores a Windows-encrypted copy under the current user. Use `npm run db:production -- -Refresh` after rotating the credential. On other platforms set DATABASE_URL in a secure migration environment and run `npm run db:deploy`. Back up an existing database first.
4. In a dedicated process configured for the intended database run `npm run db:bootstrap` for initial exercise data. Use `node server/seed.js` to update an existing catalogue after reviewing obsolete slugs. For the food import see below. These are separate from the Vercel build.
5. Review the release checks in [README](../README.md). After approval, push the intended commit to main. Vercel generates Prisma Client, builds dist, and serves the API through api/index.js. Verify that the Production deployment commit matches the intended Git commit. Redeploy after changing environment variables.
6. Confirm health returns status ok and db up. Refresh /plan and /muscles?muscle=biceps directly. Use a test account to check login, saved records and a reset email on the intended domain. Check the scheduled request as described below. If rollback is needed, verify database compatibility before promoting a previous deployment.

## Optional services

Coach works locally by default. Set either COACH_GROQ_API_KEY or COACH_OPENAI_API_KEY and an explicit positive COACH_MONTHLY_BUDGET_CENTS to enable external responses. Groq takes precedence. Reservations count attempted requests in the UTC month, including failures. Provider charges and limits are separate. Use 0 to keep Coach local. SENTRY_DSN is optional.

## Catalogue and historical migration notes

The following checkpoint notes document individual releases. A current database needs only pending migrations. For a new installation apply the entire migration history once. The former Render configuration is historical.

## Checkpoint 12 food catalogue

The isolated PostgreSQL database used about 82 MB after import. Check available storage in Neon before importing. Run this once from the project folder in VS Code PowerShell. It uses your installed Python 3 and PostgreSQL command-line tools, downloads two public USDA archives, applies the Prisma migration and imports the catalogue. The script asks for the **direct Neon production URL** with pooling off. After the prompt appears, copy the connection string in Neon, return to the terminal and press Enter. It does not write the connection string to a file.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\deploy-foods.ps1
```

Wait for **Imported 8353 foods** before running:

```powershell
git push origin main
```

When Vercel shows Ready, open `/api/v1/foods?q=rajma` and `/api/v1/foods?q=apple` on the production domain. Both return JSON with nutrient amounts per 100 g and available portions. Meal logging and the search screen belong to checkpoint 13.

**Optional extended search.** The imported catalogue works without a USDA account. To search additional branded and survey foods, create a free FoodData Central developer key, save it as `FDC_API_KEY` in Vercel's Production environment and redeploy. Try `/api/v1/foods?q=yogurt&online=1`. The response field `live` reports availability. Newly retrieved foods stay in the database. Temporary upstream failures preserve local results. [USDA API guide](https://fdc.nal.usda.gov/api-guide/)

**Data sources and reuse.** U.S. Department of Agriculture, Agricultural Research Service, FoodData Central. SR Legacy (April 2018) and Foundation (April 2025) are CC0. The importer verifies each archive's SHA-256 before use. Short Indian names refer to specific USDA records. The prepared dishes use original GymForge ingredient weights with USDA nutrient values. They are estimates for the listed recipe including only its specified ingredients. Recipe source v1 is recorded per value, and the ingredient IDs and gram weights are in `server/foods/indian-recipes.txt`. No IFCT or Indian Nutrient Databank material is distributed. [USDA releases](https://fdc.nal.usda.gov/download-datasets/) · [USDA licensing](https://fdc.nal.usda.gov/api-guide/#bkmk-6)

Each USDA nutrient keeps its reported unit. Unknown and invalid negative values are omitted. Recipe values require a measurement for every ingredient. The importer flags macro-energy differences over both 20 kcal and 20% per 100 g and retains the reported energy because fibre, alcohol and specific Atwater factors can affect it. Each import runs in one transaction and preserves existing food IDs.

## Checkpoint 13 meal diary

From the project folder run the migration-only option. When the prompt appears, copy the direct Neon connection string with pooling off, return to the terminal and press Enter.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\deploy-foods.ps1 -MigrationOnly
```

After Prisma reports success, deploy the code with:

```powershell
git push origin main
```

Open Nutrition on Vercel. Search for rajma, choose grams or a listed household portion and log it to lunch. Refresh to verify persistence. Save lunch under a name and add it to dinner. For an account, sign in from a second browser and check the same date. Packet lookup uses public Open Food Facts product data. Importing and searching the checkpoint 12 catalogue requires no changes for this release.

## Checkpoint 15 weekly meal plans

In the project folder run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\deploy-foods.ps1 -MigrationOnly
```

At the prompt copy the direct Neon URL with pooling off and press Enter. After Prisma reports success, run:

```powershell
git push origin main
```

Once Vercel is ready, open Nutrition with a complete eligible profile, choose **Build my meal plan**, select a day and expand a meal to see ingredient weights. Reload to check persistence. This checkpoint uses the existing nutrition targets and has no external service or seed step.

## Checkpoint 17 body progress

From the project folder run the migration-only command below. When prompted, copy the direct Neon connection string with pooling off and press Enter.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\deploy-foods.ps1 -MigrationOnly
```

After Prisma reports success, run `git push origin main`. Once Vercel shows Ready, open Nutrition → Body progress. Save a measurement, select another date, then return to check the saved value and chart. The review uses completed days, with complete food diaries confirmed on the Body progress form. A new diary will show how much history it needs. Applying a suggestion updates Nutrition and the targets for meal planning.

## Checkpoint 18 training check-ins

1. Run `powershell -ExecutionPolicy Bypass -File .\scripts\deploy-foods.ps1 -MigrationOnly` in the project terminal. At the prompt, copy the direct Neon URL with pooling off and press Enter.
2. Generate a scheduler secret into the Windows clipboard with `node -p "require('crypto').randomBytes(32).toString('hex')" | Set-Clipboard`. In Vercel → liftstreak → Settings → Environment Variables add `CRON_SECRET` for Production and paste the clipboard value. Save it before the next deploy.
3. Run `git push origin main`. When Vercel shows Ready, open Plan → Training check-in. Enable reminders and check the displayed local time. Check the daily invocation in the Vercel cron logs. Plan also checks for a due reminder when opened.
4. To verify recovery on an eligible account, open Plan on a scheduled training day after two missed sessions. Choose Start easy return, finish the shortened workout and revisit Plan to check adherence.

The daily cron calls GET `/api/v1/behaviour/schedule` at 00:00 UTC. Check the Production deployment logs for a scheduled 200 response after setup or secret rotation. A manual visit without authorization should return 401, which alone cannot prove the secret is configured. Never paste the secret in a URL, chat or screenshot. Concurrent runs keep one notification per account and local date. The daily cron prepares in-app notifications. Reminders are visible on Plan at or after the user's training time. [Vercel cron authentication](https://vercel.com/docs/cron-jobs/manage-cron-jobs)

### Checkpoint 19

From the project folder, run the migration helper below. At its prompt, copy the direct Neon connection string with pooling off, return to PowerShell and press Enter. After Prisma reports success, push main for Vercel to deploy.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\deploy-foods.ps1 -MigrationOnly
git push origin main
```

The migration includes the guidance notes. On PostgreSQL installations offering pgvector it enables the extension. Stock PostgreSQL uses SQL cosine similarity. No food import is needed. The built-in Coach works without a model key. Optionally set COACH_GROQ_API_KEY in the Vercel production environment for conversational replies and redeploy. Groq takes priority over an existing OpenAI key. COACH_MONTHLY_BUDGET_CENTS caps model reservations across accounts. Groq defaults to 100 cents of reservation capacity (50 calls), and each user can submit 12 questions per rolling 24 hours. The application cap does not change your provider billing plan.

### Checkpoint 20

Follow [the launch guide](LAUNCH.md) for the migration, Vercel runtime role, encrypted daily backups, monitoring and offline smoke test.

### Checkpoint 21

From GymForge-Codex, run the migration helper. At its prompt copy the direct Neon URL with pooling off, then press Enter in PowerShell. After the migration succeeds, push the commit.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\deploy-foods.ps1 -MigrationOnly
git push origin main
```

On the deployed site open Workout → Custom workout. Search for forearm plank and shoulder taps, save a named routine, log one timed hold and one rep set, then open History.

## Coach and reminder integration checks

Run `node scripts/check-coach-reminders.mjs` with PostgreSQL client and server tools on PATH. On Windows you can first set `$env:PG_BIN = "C:\Program Files\PostgreSQL\18\bin"` to your installed version. The script creates a temporary loopback database, applies the project migrations there, runs the Express routes with simulated AI responses and removes the temporary cluster. It does not require production credentials.
