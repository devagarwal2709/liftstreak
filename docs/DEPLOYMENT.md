# Deploy GymForge

## Trial deployment on Vercel

1. Push the Vercel configuration and API entry point to GitHub. Keep Render live while testing.
2. In Vercel, select **Add New → Project** and import `devagarwal2709/liftstreak`. Use the repository root and the **Vite** preset. The included configuration builds assets into `dist` and packages the API as a Node function. Use Node.js 22.x or a supported newer LTS. [Import repository](https://vercel.com/docs/git) · [Vite hosting](https://vercel.com/docs/frameworks/frontend/vite)
3. Add `DATABASE_URL` from the same Neon project, `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` from the existing Brevo setup, and a fresh randomly generated `JWT_SECRET`. Add these for the **Production** environment. Keep Vercel's system variables exposed and leave `APP_URL` unset to use the stable Vercel project domain. [Vercel environment variables](https://vercel.com/docs/environment-variables)
4. Deploy. On the stable `.vercel.app` URL, check `/api/v1/health`, log in to an existing account, and verify saved workouts and Exercises. Request a reset and check that the link opens the Vercel URL.
5. After verification, disable the GymForge Blueprint's Auto Sync on Render and suspend the GymForge web service for a reversible cutover. Once the Vercel URL is in use and the rollback is no longer needed, disconnect the GymForge Blueprint and delete only the old GymForge web service. Neon and Brevo still support the Vercel deployment. [Render Blueprints](https://render.com/docs/infrastructure-as-code) · [Suspend a service](https://render.com/changelog/suspend-and-resume-services-in-bulk-from-the-render-dashboard)

The trial uses the already migrated Neon database. After retiring Render, apply future migrations to Neon before deploying code that needs them. A custom domain can be attached to the Vercel project. Use the chosen public domain consistently for login and reset links. [Vercel domains](https://vercel.com/docs/domains/working-with-domains/add-a-domain)

## Deploy checkpoint 8 on Vercel

1. From the GymForge project in VS Code, apply the Coach migration to the same Neon database Vercel uses before pushing the checkpoint to the production branch. In PowerShell, use Neon's direct connection URL. The prompt hides the value and the command removes it from the terminal environment afterwards.

   ```powershell
   $neon = Read-Host 'Paste the direct Neon connection URL' -AsSecureString
   $env:DATABASE_URL = [System.Net.NetworkCredential]::new('', $neon).Password
   try { npm.cmd run db:deploy } finally { Remove-Item Env:DATABASE_URL }
   ```

2. Push the checkpoint and wait for the Vercel deployment. Log in, open **Coach**, send a suggested question and reopen the saved chat after refreshing. Try signing up or resetting a test password with a value such as `TrainingDay8`.
3. For AI-generated answers, open **Vercel → GymForge → Settings → Environment Variables** and add `COACH_OPENAI_API_KEY` and `COACH_MONTHLY_BUDGET_CENTS` for Production. Use a dedicated OpenAI API key and a positive budget in USD cents, such as `100` for a $1 monthly app budget. Redeploy after saving. The budget counts reservations for attempted requests. It applies to requests sent through GymForge.
4. Open **Coach** on the production URL. Look for **AI coach enabled** and send a new training question. Confirm the request appears in the OpenAI project usage dashboard.

## Deploy checkpoint 9 on Vercel

1. Apply `20261129120000_smart_workout_plans` to the production Neon database with `npm.cmd run db:deploy`, using the direct Neon URL as in checkpoint 8. The migration adds the plan tables and populates alternatives for the existing exercise library.
2. Push the checkpoint commit to `main` and wait for Vercel's Production deployment to show Ready. Checkpoint 9 uses the existing Vercel settings and does not call a paid provider.
3. Log in, open **Plan → Edit answers**, choose **Bodyweight** and **20 minutes**, then save. Open **Plan → Workout**. You should see a short equipment-free routine on training days, or a preview link on rest days. Open a lift's explanation, log a set on a training day, and reload to check the saved set.

## Deploy checkpoint 10 on Vercel

1. Apply `20261129160000_workout_progression` to production Neon with `npm.cmd run db:deploy` and the same direct Neon connection URL. The PowerShell `Deploy-CoachDb` helper, if still open from the previous checkpoint, applies every pending migration.
2. Push the checkpoint commit to `main`. In Vercel's **Deployments** page, wait for the new Production deployment to show **Ready**.
3. On a training day, open **Workout** and swap a lift before logging its first set. Log a set, add optional effort, edit it, and reload. Try shortening, then skipping and resuming an unfinished workout. The suggestions and PR badges use earlier logs of the same exercise.

## Render deployment

Render runs the Vite build and Express API on one HTTPS origin. Neon hosts PostgreSQL, and Brevo delivers password-reset email. App links use direct paths such as /plan. Serve index.html for client routes after resolving API and static files. Old hash bookmarks and reset links are converted on first load.

## First deployment

1. In Neon, create a PostgreSQL project near the Render region you plan to use. Copy the direct connection string with TLS enabled into Render as the service's DATABASE_URL.
2. In Brevo, verify an email address you already control and create an API key. In Render, set BREVO_API_KEY to that key and BREVO_SENDER_EMAIL to the verified email address.
3. Commit and push the deployment changes. In Render, create a Blueprint from the GitHub repository and select the branch containing render.yaml. Enter the database and email settings when prompted. The Blueprint generates JWT_SECRET.
4. Use the Render HTTPS address shown on the service page. If you add a custom domain, set APP_URL to that domain's HTTPS origin with no path. Render supplies its own URL automatically when APP_URL is absent.
5. Open /api/v1/health on the deployed address and confirm the database reports up. Register with an address you control, log out and back in, open Exercises, and request a password reset. Open the delivered link and confirm the new password works.

Render Free sleeps after 15 minutes of inactivity. Neon and Brevo have separate free allowances. Brevo can temporarily use its own sending address when your verified email is on a free provider. [Render Free](https://render.com/docs/free) · [Neon plans](https://neon.com/pricing) · [Brevo free plan](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan) · [Brevo sender rules](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders)

## Switch an existing deployment to Brevo

1. In Brevo, open **Settings → Senders, Domains, IPs → Senders → Add a sender**. Use GymForge as the name and enter an email address you can check. Enter the verification code Brevo sends. [Brevo sender setup](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email)
2. In Brevo, open **Settings → SMTP & API → API Keys & MCP → Generate API key**. Give the key access to send transactional email. Copy it to the Render service's **Environment** page as BREVO_API_KEY. Under BREVO_SENDER_EMAIL, enter the verified address alone, for example you@gmail.com. Add both settings before pushing the provider switch. [Brevo API keys](https://help.brevo.com/hc/en-us/articles/209467485-Create-and-manage-your-API-keys)
3. Push the updated code and wait for Render to deploy it. Register with an inbox different from the sender address, request a reset, and sign in with the new password.
4. After the test succeeds, remove RESEND_API_KEY and RESET_EMAIL_FROM from the Render service's Environment page. The Blueprint leaves old environment variables in place until you remove them. [Render environment variable reference](https://render.com/docs/blueprint-spec)

## Deploys and database updates

GitHub Actions checks JavaScript syntax, runs Vitest, builds the frontend, applies migrations to a temporary PostgreSQL database, and checks the production app and API. Render deploys after the linked branch's checks pass. At startup the app applies pending Prisma migrations and seeds an empty exercise library. To update an already seeded library, run node server/seed.js in a process configured with the intended database connection.

Exercise instructions remain available in production. Exercise photos are omitted because the upstream repository's software license does not establish provenance for each individual photo. [Upstream license](https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE.md)

## Checkpoint 7 verification

The production build, migrations, 876-exercise bootstrap, login, and secure cookie settings passed against disposable PostgreSQL. The password-reset flow passed with a simulated Brevo response, including the cooldown, a concurrent token reuse attempt, and login with the new password. Real delivery needs a test from the deployed app after Brevo sender setup.

The dependency audit prompted updates to Zod, React Router, Vite, and Vitest. Four reported entries remain in the Prisma 6 CLI dependency chain, stemming from advisories for DeepmergeTS and Effect. Keep the migration toolchain on trusted project input. [DeepmergeTS advisory](https://github.com/advisories/GHSA-ggr8-5vv4-36mx) · [Effect advisory](https://github.com/advisories/GHSA-7589-6fvf-x4pw)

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
