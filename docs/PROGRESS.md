## Implementation roadmap G — Release handoff

Updated README, environment examples, developer instructions and Vercel setup. Split Nutrition into a separately budgeted module cached by the service worker. Fixed small privacy and food links, search button overlap and pinned meal controls covering long forms. The audit server now serves the shell to service-worker requests. Layout checks account for sticky offsets and text clipped by scroll containers.

Clean source install, Prisma generation, build, bundle limits, lint, 215 tests, UI types, contrast, routes and motion passed. Browser audits had zero errors. Smoke recorded 13 warnings in 69 measurements, full 195 in 575 (17 distinct findings), stress 16 in 92. Review remaining touch target and spacing warnings. Checked guest workout edit, skip, resume and reload, keyboard food logging and editing, simulated touch map switching and offline sync. Disposable PostgreSQL checks included expired resets and one-time import. No schema change.

Production served an earlier build with a healthy database and 889 exercises. Verify the new commit after deployment, real email delivery and authorized scheduler logs. Physical-device and exhaustive keyboard testing remain open.

## Implementation roadmap F — Coach, privacy and scheduled reminders

Clarified optional external AI data sharing and rejected malformed provider text. The isolated PostgreSQL API checks cover AI success and fallback, timeout, chat ownership, disconnect cleanup, limits, concurrent reservations, UTC month rollover, reminder authorization, local dates, duplicate calls and Plan recovery. All passed alongside 215 unit tests, build and lint. The live scheduler returned 401 without credentials. Vercel Production secret presence and scheduled 200 logs still need verification. No schema change.

## Implementation roadmap E - Responsive UI and accessibility

Front and back figures retain direct selection and offer keyboard and touch buttons under each figure. These cover chest, front and rear shoulders, biceps and abdominals, plus the other mapped regions. Selecting a rear shoulder keeps the back view. Updated the static 404, recap wrapping and exercise guide links.

Checked local fixtures at 320, 375, 768 and 1440px, both reduced-motion settings and modal focus return. Added map size and keyboard checks to the walkthrough. Build, lint and 215 tests passed. Smoke audit recorded 69 measurements, zero errors and zero Axe violations. 13 warnings included simulated service failures and spacing flags on the Today notice. Retested the map and guide after the final link layout adjustment.

## Implementation roadmap D — Browser and offline reliability

Guest history validates each custom record independently and leaves unreadable records untouched. Offline profile recovery checks the training fields and owner. Cached workout requests carry the account ID for server verification.

215 unit tests, production build, syntax check and offline Chromium audit passed. The audit uses real IndexedDB with a simulated server for offline refresh, reconnect, lost responses, repeated sync, owner isolation and account cleanup. Reviewed the server upsert by session, exercise and set number. No live database writes or migration.

## Implementation roadmap C — Workout progression

Scheduled sessions now support rep guidance for null loads and load guidance for weighted sets. Two comparable upper-target sessions at manageable effort prompt a voluntary variation review. Coach and workout cards distinguish the modes. Custom logs contribute records only.

211 tests passed. Production build and syntax checks passed. Local browser fixtures verified rep guidance at 375px and weighted guidance at 1440px. No migration.

## Implementation roadmap B — Workout plan coverage

Expanded eligible movements from 12 to 37 of 67. Version 4 balances patterns and weekly variety, checks swaps before saving future preferences and flags limited coverage. See PLAN-COVERAGE.md for sources. Independent instructor review remains pending.

Verified 432 profile combinations and six-day guest plan layouts at 375 and 1440 pixels for all three equipment choices. No database migration.

## Implementation roadmap A — Authentication and security

Refresh claims and replacement inserts share a transaction and account lock. Only the winner sets cookies. Recent conflicts check the shared browser session before retrying. Late 401s reuse a completed refresh. A rejected refresh clears account state while network failures preserve offline access.

Local verification passed with 202 tests, lint, build and disposable PostgreSQL 18 route tests for concurrency, rollback, expiry, replay, logout and reset. Account checks passed and the new database test is wired into CI. Guest login, registration and forgot-password forms rendered at 375 and 1440px with simulated signed-out API responses. Local Git history had no tracked .env. Use .env.example only for placeholders.

## Walkthrough review F — Shared UI and accessibility

Training edits and restart are together. Nutrition resets explain retained records. Account export and permanent deletion have separate sections. In-app reminders explain browser alerts. Shared controls, confirmation layouts, focus spacing and feedback motion respect narrow screens and reduced motion.

Local checks passed with 199 tests, build, syntax, UI types and motion. Chromium checked dialog focus and Escape return, 200% text, reminder status and simulated keyboard height. Smoke audit covered 69 viewport measurements with zero errors, no axe findings and 18 warnings. Small anatomical regions have alternative controls verified at 320, 375, 768 and 1440px. The spacing check also flags side-by-side missed-workout actions. Physical phones and screen readers still need manual verification.

## Walkthrough review E — Plan changes, progress and Coach

This week and schedule changes precede the plan overview. Missed workouts show move dates, sets and recovery constraints. History puts workouts before goals and export. Charts mark gaps and show dated values. Coach distinguishes sparse logs and previews usual weekly set changes before duration approval.

Build and 199 tests passed. Local Chromium checked plan, history, exercise and body charts and Coach at 375 and 1440 pixels with fixture data.

## Walkthrough review D — Nutrition and meal planning

The food diary shows sources, missing nutrients and partial totals. Users can edit grams and undo removals while viewing that day. Saved meals sit beside recent foods. Planned meals open a one-serving review before logging individual ingredients. Meal swaps, day preferences and shopping quantities explain their scope.

## Walkthrough review C — Exercise discovery

Wide screens use four exercise columns. On phones the filter dialog includes muscle selection and preserves the search when clearing filters. Cards distinguish local stages, videos, publisher links, mapped groups and written instructions. The 2D explorer includes a mobile shortcut to matching exercises and wider recommendation rows.

## Walkthrough review B — Workout logging

Dated scheduled workouts open on their saved results before editing. Log same set saves immediately. Local pending changes share one retry banner with an account-wide count. Training days and explicit schedule credit are explained separately. On mobile the set table comes before the anatomy preview.

## Walkthrough review A — First use

Today keeps its navigation state during loading. Guest storage and import are explained before signup. Quick actions reflect plan and nutrition setup. Completed training steps reopen for edits. The current tab keeps draft answers when revisiting the same sample week.

# LiftStreak — progress, decisions, backlog

Update this file at the end of every checkpoint. Last updated December 19, 2026.

## Batch I — motion performance and walkthrough

- Removed the nested nutrition heading fade, limited skeleton sweeps to four items, skipped scene tracking on devices without hover and kept narrow panel movement vertical. Repaired an 84px transient header overflow during desktop-to-phone resizing.
- New route checks cover 13 widths from 320 to 1920 on guest Home and simulated signed-in muscle explorer. The motion test checks pausing when hidden. After the header fix both suites passed. A 320px Chromium run with 4x CPU throttling recorded no initial Home layout shift and retained the final selection after six rapid changes.
- Build and budgets passed (183854/184320 main compressed bytes). Unit tests (196), lint, UI types, contrast and offline replay passed. Smoke 68DKcz before the final breakpoint fix had 69 measurements, 0 errors, 0 axe findings and 14 baseline warnings. Vite still flags the main chunk size.
- Local e2e/audit/report/LiftStreak-Batch-I.pdf contains 114 labelled screens and a linked index. I-compare.jpg compares Home and library with Batch A. The optional guide mode in walkthrough and offline scripts captures demo data locally. No generated files committed.
- Physical phone and matching Vercel preview verification remain pending. Remote main was 429fd5c during this review.

## Motion release verification — Batch H

- Verified local candidate a9ed03b. Production build, 196 tests, lint, UI types, contrast, routes and motion passed. Motion checks include keyboard, touch emulation, interruptions, reduced motion, timers and guest workout completion. Offline replay verified exactly one queued set synced after reconnect.
- Smoke smoke-sY3hiG covered 23 scenarios at 375, 768 and 1440 px. All 69 measurements passed with zero errors, zero axe findings and 14 warnings matching baseline. Five small SVG targets and nine HTTP warnings remain. Stress stress-xOLmQO covered 92 increased-spacing and long-text measurements with zero errors and 16 warnings matching baseline. Stress does not run axe.
- Compressed bytes were 183803/184320 main, 3270/6144 muscle explorer, 12586/13312 progress and 3909/5120 Coach. Vite still flags the 510.38 kB minified JS chunk.
- Compared selected desktop and mobile screenshots with smoke-AukEGM. Local ignored e2e/audit/report/Batch-H-comparison.html links 69 screenshot pairs. Keep both report folders beside the viewer.
- Physical phone scrolling and deployed preview checks remain unverified. No deployment, dependency, database or app changes.

## Progress and Coach motion — Batch G

- History and measurement charts select the nearest date across the plot, show a vertical guide and retain keyboard access. Added subtle history bar and Coach prompt transitions.
- Shared the route loading fallback and moved trend styles to the on-demand progress bundle. Existing limits unchanged. Main compressed bytes 183,803 and progress 12,586 including CSS.
- Build, size checks, 196 tests, syntax, UI types and routes passed. Motion timed out on homepage hover during parallel checks and passed in isolation. Tested chart selection with simulated touch at 320, 390 and 1440 px. Physical device and deployment checks pending.

## Nutrition, setup and settings motion — Batch F

- Weekly shopping progress uses the current ingredient and serving keys. Added transitions for meal days, portions, edited quantities, updated totals and save notices. Setup shows a spinner while saving. No changes to storage or nutrient calculations.
- Verified checking, refreshing, switching serving sizes and unchecking in a guest browser. Checked widths of 320, 390 and 1440 px. Build, bundle limits, syntax, UI types, 196 tests, routes and motion passed locally. Main compressed bundle 183,957 of 184,320 bytes.

## Workout and exercise motion — Batch E

- Shared exercise jump and position labels for scheduled and custom workouts. Added brief feedback on exercise focus, active sets, logged checks, favourites and completion metrics. Motion preferences remain in effect.
- Tested guest navigation both ways, logging and recap with fixture data. Checked custom controls at 320, 390 and 1440 px. Build, size budgets, syntax, UI types, 196 tests, routes and motion checks passed. Main compressed bundle 183,732 of 184,320 bytes.

## Expandable controls and transitions — Batch D

- Exercise search can clear the query independently and expand muscle chips into rows. Mobile controls use a two-column layout. Today’s More actions expands in place on supported browsers. Training setup slides in the direction of travel while preserving answers and focus.
- Local build, bundle budgets, 196 tests, routes, motion, syntax and UI types passed. Checked exercise controls at 320, 390 and 1440 px with fixture data. Checked Today by mouse and keyboard after loading.

## Loading motion — Batch C

- Today previews the dashboard with two responsive placeholders. Loading messages across Coach, workouts, exercises, meals and progress share a brief text shimmer. It starts after 200 ms, stops after three sweeps and respects forced colours and reduced motion. Loading and retry timings are unchanged.
- Checked delayed startup at 320, 390 and 1440 px locally. Build, size budgets, 196 tests, syntax, UI types, route and motion checks passed.

## Homepage motion — Batch B

- Removed the radial spotlight on Home and Today and the dashed ring behind the weights. Mouse movement now shifts a soft diagonal reflection. Touch scrolling leaves the plate pose alone.
- Added a staggered settling motion and short steel reflections on first entry, plus hover and focus feedback on quick links. Reduced motion keeps the static scene.
- Checked local Home screenshots at 320, 390 and 1440 px. Build, size limits, 196 tests, syntax, UI types, routes and motion checks passed.

## Navigation and motion — Batch A

- Home and the logo open /home. Returning guests and accounts also have Today at /. First-time visitors keep the shorter menu.
- Added an active tab marker, mobile menu animation, reminder hint and outside dismissal for header menus. Kept existing routes and motion preferences.
- Local checks passed for build, bundle limits, 196 tests, syntax, UI types, contrast, routes and motion. Checked header widths from 320 to 1440 px. Smoke audit recorded 69 measurements, 0 errors, 14 warnings and 0 axe violations.

## Cinematic motion batch

- Home uses layered CSS 3D plates, directional lighting, magnetic mouse responses and animated headline type. Scrolling moves the scene and reveals Plan, Lift, Repeat. The plan action morphs into the setup progress strip in browsers supporting View Transitions. Today adds interactive light and a weekly completion ring. Custom Finish and newly completed scheduled workouts can show a brief check burst. Motion preferences keep the static design available.
- Coach loads on demand with its own 5 KiB compressed budget. No new dependencies or schema changes. Production build, bundle (182,086 of 184,320 bytes initial and 3,903 bytes Coach), routes, motion, UI types, lint and 196 tests passed. Vite still warns on a 509 kB chunk.
- Chrome smoke-UHchMf passed 69 measurements, zero errors, zero axe findings and 14 warnings unchanged. Checked custom workout completion, pointer effects, reduced motion, touch emulation and Back. Browser tests used simulated accounts and fallback fonts. Physical phones and hosted preview remain unverified.

## Premium UI / Batch H - local release verification

- Tested the production build of 90daf24. Build, 196 tests, lint, UI types, routes, motion, contrast and bundle checks passed. Compressed app JS/CSS 183,333 of 184,320 bytes. Vite still warns on the 517 kB minified JS chunk.
- Chrome smoke (smoke-CEqmGX) passed 69 measurements, zero errors, zero axe findings, 14 warnings matching baseline. Stress (stress-6nzv0j) passed 92 long-text and spacing measurements, zero errors and 16 warnings. Warnings cover simulated service failures and small SVG targets with alternative controls. Stress does not run axe. Limited fixture scanning and extended its dev navigation timeout after cold-start failures. No app changes.
- Compared 12 phone and three desktop views against Batch F captures. Web fonts changed wrapping without new clipping in the samples. Local comparison sheets H-first.jpg, H-compare.jpg and H-desktop.jpg are under ignored e2e/audit/report. Guest and simulated account flows include offline sync, touch emulation, keyboard and reduced motion.
- Release pending. GitHub premium-ui was at 5dceabf (D) and main at e77fc0e. Public Vercel returned 200 with a different bundle. Test the latest branch preview on an actual phone before merging. No deployment or production data changes.

## Premium UI / Batch G - motion feedback

- Removed page and card entrance cascades, global smooth scrolling and repeated countdown pulses. Keep one row pulse on save and a single loading sweep. Preview days fade only after a change. Plate motion stays finished after Back or interruption.
- Keyboard links and workout jumps are immediate. Skip active route transitions on hidden tabs or reduced motion. No new animation dependency. Local Chrome recordings in ignored e2e/audit/report/G-before.json and G-after.json cover Settings and Home. Settings had ten concurrent rise-ins at the sampled frame before and none afterwards.
- Passed production build, bundle (183,333 of 184,320 compressed app bytes), lint, UI types, 196 tests, routes and motion checks. Vite still warns about a chunk over 500 kB. Tested touch scrolling in Chrome emulation, rapid preview changes, reduced motion, Escape focus return, keyboard navigation and Back. Physical phone scrolling and performance remain unverified.

## Premium UI / Batch F - setup, nutrition and accounts

- Group goal, days and equipment before experience and duration. Keep restrictions and a plain review on the final step. Diary shows logged amounts independently from missing targets. Add food focuses search or the open portion. Mobile nutrition tabs and history filters share the available width.
- Coach opens with the question field, two shortcuts and six additional prompts. Preserve scroll position while reading. Settings labels device preferences and separates resets. Privacy separates consent, export and deletion. Auth explains optional import, login destination and recovery.
- Updated route checks, walkthrough and navigation map. Build, lint, UI types, contrast, route and motion checks and 196 tests passed. Local Chrome with simulated accounts and fallback fonts at 320, 375, 768 and 1440px. Verified consent return and recovery with mocked endpoints. No live email or production data changes. Smoke passed after retrying a suspended Chrome connection. 69 measurements, zero errors, zero axe findings and 14 warnings unchanged from E (nine simulated failures and five small muscle regions). Main bundle 183,537 of 184,320 bytes compressed. Vite still warns about a chunk above 500 kB.

## Premium UI / Batch E - training and exercise discovery

- Put previous performance beside active set controls. Collapse upcoming exercises and focus the chosen lift on jump. Custom workouts offer empty and routine starts, cancellable drag and keyboard reordering.
- Compact mobile library with filter dialog and result navigation. Exercise guides keep the workout action near the demonstration with section links and stage transitions. Mobile muscle explorer has a labelled picker and front/back controls. Reduced motion remains supported.
- Build, bundle, lint, UI types, contrast, routes, motion and 196 tests passed. Chrome checks at 320, 375, 768 and 1440px with fixtures and fallback fonts. Smoke passed across 69 measurements with zero errors and zero axe findings. 14 warnings (13 in D), including five SVG targets 38–41px tall with alternative selection controls and nine network-related warnings. External fonts unavailable. Main bundle 183,246 of 184,320 bytes compressed. Vite still flags a chunk over 500 kB.

## Premium UI / Batch D - Today and progress

- Today uses one pending status with recovery after eight seconds. Keep the active session first, followed by the week and any missed-workout prompt. Plan selects today or the linked day, with the corresponding workout action below the week. No automatic changes to training.
- History shares calendar symbols and compares the last two recorded dates. Body progress shows the last dated weight above entry, breaks the line across gaps and highlights a saved measurement. Updated the navigation map and walkthrough checks.
- Local Chrome with simulated accounts and fallback fonts at 320, 375, 768 and 1440px. Checked guest save/reload, history query retention, keyboard day selection, rest, startup, resume and offline sync. Build, syntax, UI types, contrast, routes, motion and 196 tests passed. Smoke passed on retry after a local fixture timeout. 69 measurements, zero errors, 13 warnings, zero axe findings. Main bundle 183,056 of 184,320 bytes compressed. Vite still flags a chunk over 500 kB.

## Premium UI / Batch C - public homepage

- Replaced the carousel with original SVG weight plates. The entrance runs once per page load and respects reduced motion. Both training choices and all four tool shortcuts stay in place. Today is unchanged.
- Checked the guest homepage at 320, 375, 768, 1024 and 1440px with fallback fonts. Verified the six-day setup, custom logging, direct nutrition links and Back navigation locally with mocked APIs.
- Build, syntax, UI types, contrast, routes, motion and 196 tests passed. Smoke had 69 measurements, zero errors, 13 warnings and zero axe violations. App compressed JS and CSS total 181,789 bytes. Vite still flags a chunk over 500 kB.

## Premium UI / Batch B - shared foundations

- Aligned legacy colours with live lime and charcoal tokens. Adjusted type hierarchy, touch areas, card selection, fields and button wrapping. Fixed development route titles.
- Compared guest setup, four account pages and gallery at 320, 375, 768 and 1440px with fallback fonts. Local build, syntax, UI types, contrast, routes, motion and 196 tests passed. Smoke: 69 measurements, zero errors, 13 warnings (four tap targets and nine simulated failure warnings), zero axe violations.
- Main compressed size 183,848 of 184,320 bytes. Preserve that budget in Batch C. No new dependencies or migrations. Live deployment and physical device checks pending.

- Homepage follow-up. The LiftStreak logo opens the public homepage at `/home` for any visitor. Today at `/` shows a loading status while saved activity is checked, then opens the correct view.

## Plan eligibility and exercise logging · December 4, 2026

- New plans and suggested substitutions share a 12-movement pool. Each movement has a publisher demonstration, local catalogue instructions and explicit mapped regions. The build checks the reference URLs, variant IDs, regions and equipment metadata. Independent instructor review and production playback remain unverified.
- The full 876-exercise library and earlier recorded exercises remain accessible. The six new floor-movement mappings cover squats, push-ups, bridges and crunches. Two additional mappings cover the dumbbell row and standing military press.
- Exercise previews show targeted anatomy where mapped or an equipment symbol for basic guides. Guide anatomy links to the interactive explorer. The logger places rest controls inside the exercise during a session and removes the plate calculator.
- Chrome checked the library, guide and active logger at 1440, 1024 and 390 pixels and tested offline set replay. Licensed anatomy and publisher media differ from the rendered reference figures and photographs.

## Muscle Target Map redesign · December 4, 2026

- Rebuilt `/muscles` into an Exercises workspace with muscle navigation, front and back maps and a live details area. Phones have a front/back switch.
- The app uses its existing published-source exercise mappings for assisting regions and labels cases without a mapped example.
- Some recommendation cards have a text preview. Exact visual matching and independently reviewed full catalogue coverage remain open.
- The compressed app budget stays at 180 KiB. The lazy Muscle Explorer JavaScript has a separate 6 KiB budget. No migrations, seeds or new packages are needed.

## Interactive muscle explorer · December 4, 2026

- Added /muscles to the homepage, Today actions and exercise library. Its 12 training muscle groups link to existing primary-muscle library results and the custom workout and routine flow.
- Chrome exercised mobile layout, adding an exercise to a routine draft, and the muscle list. The build, bundle check, 162 tests and syntax check passed. No database migration or runtime dependency.

## Visual implementation Batch 5 · Today startup and release QA

- Reused the initial account response for the matching signed-in owner. Today shows a saved workout while its weekly history and plan details load. Slow startup offers the public homepage immediately and a retry after eight seconds. Weekly history has its own retry.
- Verified fresh and returning guests, signed-in startup with a single account read, delayed history, sign-in failure and recovery, and a direct exercise link in local Chrome. Across Today, Library, anatomy and logging, 17 automated accessibility scans passed. Also exercised offline reload, sync and duplicate-write recovery. Build, lint and 162 unit tests passed. Terser is a development dependency for release minification. Compressed frontend size is 180,543 bytes, within the 180 KiB limit.
- A six-page desktop and mobile visual comparison is in the workspace output folder. Baselines are from the previous walkthrough. The three original target screenshots remain unavailable for exact comparison. Live deployment is pending the owner’s push.

## Visual implementation Batch 4 · Workout logger

- Scheduled and custom exercises now show a movement preview beside the set table on desktop, with stacked controls on phones. Both flows use the same illustration catalogue, exercise navigation and circular rest indicator. Warm-ups retain their own logging action. Custom timed and distance entries preserve their original units.
- Checked the production build, 162 unit tests, and local Chrome with a controlled API. Browser checks covered five accessibility scans, editing entry points, previous/next exercise focus, rest controls, offline reload and retry after a lost response. The before/after screenshots use the existing walkthrough and the new local build. Exact reference-image comparison awaits the original target screens.

## Visual implementation Batch 3 · Muscle map

- Replaced the pilot outline with front and back SVG muscle paths adapted from react-native-body-highlighter 3.2.0. Its MIT notice ships in public/anatomy-LICENSE.txt. The same five exercise-specific mappings drive the figure, selectable muscle list and training-effect details.
- Desktop uses paired figures and mobile offers a front/back switch. The original three target screenshots are still needed for exact visual comparison.

## Visual implementation Batch 2 · Exercise Library

- Moved sorting and filters beside the search bar and added a scrollable row of muscle filters. The library shows four cards per row on wide screens and reflows to three, two or one as space decreases.
- Cards reuse the five exercise-specific pilot illustrations by slug. Other cards show that a preview is unavailable. The full catalogue remains searchable, and upstream photos remain excluded while their reuse rights are unverified.
- Browser checks used a controlled API to cover desktop and mobile layout, alias search, sort, muscle selection, keyboard filter dismissal, guest favourite persistence, signed-in favourites and return focus. Compared with the prior walkthrough. The three target screenshots were unavailable for exact visual comparison.

## Workflow repair Batch 9 · Release QA and walkthrough

- Completed the final planned workflow repair batch. Chrome passed 144 layout checks across guest and signed-in routes from 320 to 1920 CSS pixels, including a 640-pixel reflow equivalent to 200% zoom on a 1280-pixel window. All 48 route accessibility scans passed. Keyboard checks covered setup, the mobile menu, and History charts. Also checked visible focus, accessibility-tree names, reduced motion and forced colours.
- Rechecked initial Today loading, returning guests, account and consent return paths, library retry, search restoration, exercise-to-workout navigation, set Undo, diary math and persistence. Offline tests covered a queued set surviving refresh, retry sending it once, and an interrupted custom set response reusing the same record ID. Browser checks covered skipping import and retaining guest favourites. Disposable PostgreSQL confirmed import applies once and protects existing account data.
- Rebuilt the release walkthrough with 88 labelled screenshots and clickable indexes. It covers the opening Today states, exercise stages and muscle maps, mobile navigation, and what offline sync looks like. The PDF is separate from the app repository.
- All 162 tests passed, along with syntax, the production build and the 180 KiB compressed bundle check. No app changes, dependencies, migrations, or seeds were needed for this batch. Production deployment, physical-device testing and a manual screen-reader session remain outside these local checks.

## Workflow repair Batch 8 · Motion and shared UI polish

- Nutrition and History use a moving underline for the selected view and keep their links, focus and browser Back behavior. Training setup briefly reveals each step, focuses its heading and retains answers on Back and Continue. Plan, workout, food and reminder disclosures keep their native controls and reveal their contents on opening.
- Newly saved workout sets and food diary confirmations get brief feedback. Rest progress uses the existing timer deadline and a CSS transform. Workout counters show exact values immediately, and session, weekly goal and nutrition progress bars keep their native values and labels. Reading progress stays on Home and exercise guides. Coach chat history appears immediately.
- Reused the existing motion timings and CSS reduced-motion support. Verified 162 tests, syntax, the production build and bundle budget, keyboard focus, 320/768/1440 px layouts and reduced motion in Chrome. The workout and food diary browser regressions passed, including 19 diary accessibility scans. No packages, migrations or seeds are required.

## Workflow repair Batch 7 · Exercise demonstrations and form guides

- Barbell bench press, barbell squat, conventional deadlift, pull-ups and forearm plank now have original illustrated stages with written cues. Users can choose a stage, play it through once, pause or slow the sequence. Plank uses a setup and a timed-hold cue. Each guide includes a common mistake and either a linked alternative or a simpler variation.
- The opening illustration is the poster. The written stages remain available if the illustration fails, and the library instructions cover a failed guide-data request. Publisher videos open by link. The self-hosted player waits for input and reports when a file is unavailable. The five diagrams are original LiftStreak assets. Coaching cues were checked against published references. Independent instructor review remains open. [ACE bench press](https://www.acefitness.org/resources/everyone/exercise-library/5/chest-press/) · [CrossFit squat](https://www.youtube.com/watch?v=ultWZbUMPL8) · [CrossFit deadlift](https://www.crossfit.com/essentials/the-deadlift-crossfit-foundational-movement) · [CrossFit pull-up](https://www.crossfit.com/essentials/the-strict-pull-up) · [ACE plank](https://www.acefitness.org/resources/everyone/exercise-library/32/front-plank/)
- Verified 162 tests, the production build and bundle budget, Chrome at 320, 768 and 1440 pixels, keyboard controls, reduced motion, failed media and a targeted automated accessibility scan. Library restoration, routine drafts and active workout confirmation passed the existing browser regression. No packages, migrations or seeds are required.

## Workflow repair Batch 6 · Interactive muscle maps

- Added an original front-and-back diagram for barbell bench press, barbell squat, conventional deadlift, pull-ups and plank. Front and Back buttons change the view. Solid and dashed highlights, plus written labels, distinguish primary and assisting muscles. Users can select a region with a mouse or keyboard to open the corresponding exercise filter.
- The five mappings explain selected muscles in each movement. Their roles can vary with technique. [OpenStax anatomy](https://openstax.org/books/anatomy-and-physiology-2e/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs) · [Bench press](https://pubmed.ncbi.nlm.nih.gov/31199829/) · [Squat](https://pubmed.ncbi.nlm.nih.gov/42512881/) · [Deadlift](https://pmc.ncbi.nlm.nih.gov/articles/PMC6323186/) · [Pull-up](https://pubmed.ncbi.nlm.nih.gov/21068680/) · [Plank](https://pubmed.ncbi.nlm.nih.gov/30063527/)
- Verified 161 tests, the production build and bundle budget, Chrome at 320, 390 and 1440 pixels, and an automated accessibility scan of the muscle map. No dependencies, migrations or seeds are required.

## Workflow repair Batch 5 · History, Coach and account settings

- History keeps the view, period, selected date and metric in its links. Desktop exercise charts sit beside exact results. The CSV action describes the included records and reports when the download starts. Body measurements open the same dated editor from History and Body Progress.
- Coach shows the attached exercise or schedule date and lets users remove it while keeping their question. Duration proposals show the current value, suggested value and difference. Approval still requires a separate click, and approved proposals link back to Plan.
- Reminder settings explain when alerts appear, label unsaved changes and let each day return to the default time. Import shows browser record counts after consent. The import still requires an empty account and keeps browser records. Privacy explains what the export contains and asks for the current password in the final deletion dialog.
- Verified 160 tests, the production build and bundle budget, Chrome keyboard and layout flows from 320 to 1920 pixels, 24 automated accessibility scans, and account operations in disposable local PostgreSQL. No dependencies, migrations or seeds are required.

## Workflow repair Batch 4 · Food diary and meal plans

- The diary shows the date and destination meal beside the portion editor. A date change with a portion in progress offers Keep, Move or Discard. Draft portions are stored by date in the current tab, and the selected diary date and meal-plan weekday survive switching views.
- Portion, meal and daily totals share the same gram conversion and nutrient calculations. A measured zero stays zero. Missing or invalid values show as unknown or partial. The diary and API use the same maximum portion size.
- The meal plan names and compares both recipes in a swap, with estimated calories and protein scaled to the selected servings. Mixed-diet choices apply to the selected day. Shopping-only estimates, edits and checkmarks stay separate from recipes and are retained for each servings setting.
- Verified 159 tests, the production build and bundle budget, Chrome reflow from 320 to 1920 pixels, 19 automated accessibility scans, and authenticated diary and plan requests in disposable PostgreSQL. No dependencies, migrations or seeds are required.

## Workflow repair Batch 3 · Exercise discovery and custom routines

- Exercise library results retain their search, filters and sort in the URL. Returning from a guide restores loaded pages, focus and scroll in the same tab, including after refreshing the guide. A changed favourites list is checked again before showing results.
- Exercise guides offer a routine or one-off workout choice. Add an exercise to a named routine, keep it in the routine draft, or start a separate one-off and return to the earlier draft when it finishes. Confirm separately before adding to an active custom workout. Logged sets stay with the same session.
- A guide opened from a workout links back to the same dated workout or custom builder with its search intact. Saved routines have distinct Use, Edit and Duplicate actions. Previewing a guide, choosing an option or using a saved routine to log a session does not save edits to the routine.
- Local verification covered 157 unit tests, the production build and bundle budget, Chrome at 1440 and 390 pixels, and authenticated routine saves in disposable PostgreSQL. The routine append validates capacity, avoids duplicate exercises and keeps both additions when requests happen together. No dependencies, migrations or seeds are required.

## Workflow repair Batch 2 · Workout logging and plan adjustments

- Completed scheduled sets show a Logged state and a separate Edit action. Removing a measured set asks for confirmation. Scheduled and custom workouts offer Undo last log after saving. The same tab retains unsubmitted fields on refresh. The save status distinguishes browser saves, queued writes and account sync.
- Both workout modes have a desktop exercise queue and a compact mobile selector. The rest timer uses a clock deadline and keeps its completion visible across refreshes until dismissed or replaced. Retrying the same custom set reuses its record ID.
- Today, Plan and History distinguish in-progress, completed, skipped and finished-early scheduled workouts. A finish-early recap remains resumable. Credited custom workouts count once toward the schedule. Missed-workout previews name the affected dates and sessions, avoid reserved days and omit workouts the user explicitly finished early. Undo restores the plan before work begins on the affected session.
- Verified 155 unit tests, the production build and bundle budget, desktop and mobile Chrome flows, offline retry, and authenticated workout and schedule requests against disposable local PostgreSQL. No dependencies, migrations, or seeds are required to deploy.

## Workflow repair Batch 1 · Navigation, Home and Today

- The logo continues to open the public homepage for everyone. Today waits for saved activity before choosing the first-visit homepage or the personal dashboard. It offers a retry if activity cannot be loaded. An available workout can still be resumed if weekly history is unavailable.
- Today gives Resume or Start the primary spot, with up to three quick links and a More actions section. The footer keeps privacy and the guest Settings link. Missing pages offer clearly labelled links to Today and the public homepage.
- Login and registration accept a validated internal return URL and preserve its query across refreshes and the privacy consent screen. External, unknown and account-form destinations fall back to Today.
- Verified the production build, bundle budget, 152 tests and local Chrome flows at 1440 and 390 pixels. Browser checks used demo account responses. No package install, database migration or seed is required.

## UI audit Batch N · Motion, feedback and release QA

- Shared motion timings are 140 ms for quick feedback, 190 ms for entrances and 320 ms for progress. Homepage carousel labels stay readable, and pointer-following effects, looping highlights and per-second timer movement were removed. User-triggered carousel, menu and dialog feedback respects reduced motion.
- Shared empty, loading and error cards use consistent text and visual markers. Workout status names the set that was logged, edited, undone or removed. Rest completion stays visible until dismissed or replaced. Settings can mute rest sound and vibration in the current browser.
- All batch G–M Chrome regression suites passed against the final build, including the 174-layout sweep, 58 route-level accessibility scans and the offline workout retry. Targeted checks also passed for reduced-motion carousel behavior, mute persistence, timer completion, library error and retry, reminder saving, reset cancellation, demo account export and deletion cancellation.
- The production build, bundle budget, syntax checks and all 142 tests passed. Account flows used demo data. Live Vercel, physical devices and manual screen readers remain outside local verification. No dependencies or schema changes are required. Batch N closes the planned UI audit.

## UI audit Batch M · Accessibility and responsive verification

- Keyboard navigation moves focus into the page after opening another route, while the skip link closes open navigation. The mobile menu and account panel scroll independently on short screens. Key navigation and table-edit controls have larger touch targets, and selected states keep a visible outline or border in forced-colors mode.
- Training setup associates custom errors with their controls and focuses the first invalid choice or field. The form prevents duplicate saves. Nutrition setup now submits the selected diet preference, including Mixed, and reloads it from the saved profile.
- Chrome checked 174 guest and demo-account layouts across 320–1920 CSS px and ran 58 route-level axe scans with no reported violations. Targeted checks covered keyboard navigation, short-screen scrolling, focus and description on the logout dialog, selected color contrast, reduced motion, forced colors, an equivalent 200% reflow viewport, and queued workout recovery. The production build, bundle budget, syntax checks and all 142 tests passed.
- Manual screen-reader use, physical devices, native browser zoom and live Vercel were outside the local verification. No dependencies or migrations were added.

## UI audit Batch L · History, body measurements and Coach

- History has separate Workout log, Calendar, Exercise progress and Body measurements views. The calendar labels dates with text and symbols, and selecting a date shows its status and available workouts. A past day is only marked missed if its saved schedule shows a planned session.
- Exercise and measurement charts show dated values on hover or keyboard focus and offer a table. Body Progress adds 30-day and 90-day ranges, identifies historical entries and confirms dated deletion.
- Coach groups starter questions by goal and puts them in the composer for review. Recognized source lines are set apart with links, and failed sends offer a retry before a saved turn is acknowledged. Proposals still require an explicit apply or keep-current decision.
- The authenticated schedule-history route can include existing schedule records. Its previous response shape is still available. No database migrations or dependencies were added.
- The production build, bundle budget, syntax checks and all 142 tests passed. Chrome checked 320–1920 px layouts and 21 automated accessibility scans using demo account data. An Express route check used a stubbed database. Live Vercel, physical devices and a manual screen-reader pass remain open.

## UI audit Batch K · Food diary and weekly meal planning

- Food Diary and Meal Plan have separate navigation. The diary keeps its selected date, meal and portion while switching between the two within Nutrition.
- The diary puts logged calories, targets and macro progress above the food logger and meals. Missing data is shown as unknown or partial and the remaining-calorie calculation is withheld when energy data is incomplete. Vitamins and minerals are available below the main diary.
- Food logging shows the destination meal, serving and estimated nutrition before saving. Recent foods, saved foods and saved meals remain available. Barcode and custom foods share a secondary disclosure. A successful save followed by a failed refresh can be recovered by reloading the diary without submitting the save again.
- The meal plan has a weekly day selector, daily recipes and a comparison before saving a replacement. Existing filters and allergy exclusions govern eligible swaps. The shopping checklist groups items and saves checks and quantity edits in this browser for the current week. Quantity edits affect only the checklist.
- Production build, bundle budget, syntax checks and all 141 tests passed. Chrome checked 320–1920 px reflow and 18 automated accessibility scans. Guest storage and fixture-backed account flows covered serving preview, missing data, a failed refresh after save, mixed plans, swaps and the shopping list. Live Vercel, physical devices and manual screen-reader checks remain open. No dependencies or database migrations were added.

## UI audit Batch J · Exercise library and guides

- Search, muscle and equipment filters are visible on the library page. More filters adds experience level and exercise type. The URL retains filters and alphabetical sort, and results show how many exercises have loaded.
- Returning from a guide restores the loaded pages, scroll position, and keyboard focus on the selected result. If a saved exercise is removed from a favourites-only view, the list rechecks its results.
- Guides put available demonstrations and numbered steps beside equipment, muscles and Add to workout. Curated cues and mistakes appear where available. Related exercises link to their guides. Media failures leave instructions available, and the production restriction on unverified photos remains in effect.
- The exercise and paginated favourites endpoints accept type and name order. The unpaginated favourites endpoint once again returns the saved slugs used by account state. No database migration, package or deployment configuration changes.
- Production build, syntax checks and all 141 tests passed. Chrome checked reflow from 320 to 1920 px, 16 automated accessibility scans, favourites, retry, return navigation, Add to workout and image fallback using fixtures. The Express route checks used a stubbed database. Live Vercel, physical devices and manual screen-reader checks remain open.

## UI audit Batch I · Workout logging, rest timer and routines

- Scheduled workouts show the inline set logger at phone and desktop widths. Each exercise shows its target and last result, and extra guidance sits under Exercise details. Unsubmitted set fields stay in the current tab through navigation or reload. Saved sets retain detailed effort, editing and undo.
- The rest timer can pause, resume, add 15 or 30 seconds, subtract 15 seconds or skip. A paused timer survives reload in the same tab. Assistive updates announce rest states without reading every tick.
- Recaps show logged sets, completed exercises, recorded elapsed time and weighted volume when the source data supports those metrics. Early finishes retain the logged sets and offer Resume. Existing notes can be displayed.
- Custom workouts protect pending input, allow editing and confirmed removal of logged sets, and preview templates and saved routines. Preview time ranges assume 4–7 minutes per exercise including rest. The app distinguishes routine deletion from resetting a dated workout.
- Production build, size budget, syntax checks and all 141 tests passed. Chrome verified guest and controlled account flows, 320–1920 px reflow, 16 automated accessibility checks, and offline recovery with one server write per queued set. Physical devices, screen readers and live Vercel remain open. No dependencies, database schema or deployment configuration changed.

## UI audit Batch H · Navigation, Today and training setup

- Main navigation has an explicit Today link and highlights the active section during setup. Signed-in users can find Settings, privacy and logout under Account. Guests can build a plan, log a workout and explore exercises or nutrition from the public homepage.
- Returning users see one main action for today’s workout, with a weekly schedule, completion count and shortcuts. Today and Plan share the same schedule display. Completion uses saved scheduled workouts and credited custom sessions. The browser supplies data for guests and the account API supplies it for signed-in users.
- Training setup names all three steps and continues to restore drafts. Nutrition setup separates target inputs from meal preferences and provides a direct route to the food diary. Missed-workout choices explain their effect before confirmation and show feedback on apply and undo.
- The production build, size budget, syntax checks and 141 tests passed. Chrome checked reflow from 320 to 1440 px, keyboard navigation, browser-only plan setup, signed-in workout states and the missed-workout preview, apply and undo flow with demo API data. Automated accessibility checks found no violations in the sampled views. Production, physical-device and screen-reader checks remain open. No packages or migrations were added.

## UI audit Batch G · Shared design system

- Shared CSS variables define typography, spacing, control sizes, page and dialog widths, focus, surfaces and action colors. Buttons, fields, cards, dialogs and feedback use these values. Existing component classes still work across the app.
- Login, registration and password recovery use a compact account panel and one shared field label pattern. Password visibility, autocomplete, validation and account routing still work. Pending actions name what is happening, and repeated submissions use one request.
- Settings uses the shared heading and field styles and distinguishes reset actions visually. The reset dialog announces what will be cleared, focuses Cancel first, and restores focus to the opener when dismissed.
- The production build, size budget, syntax checks and all 141 tests passed. Chrome exercised account and Settings controls at widths from 320 to 1440 px using demo API data. The same desktop views were captured before and after Batch G. Manual screen-reader, physical-device and production checks remain open. No package or schema changes.

## UI audit Batches E and F · Library, progress, Coach, settings and QA

- The exercise library uses a responsive grid with real-slug favourite buttons, removable filter chips, and a clear-all action. Search and filters are part of the URL and follow you back from exercise guides. A failed load can be retried, and a failed next page leaves the existing results visible.
- Body Progress displays dates and units on the chart, exact values on hover, and a dated table with edit links. Workout History shows units beside results and offers exact values in a table. Desktop layouts give Body Progress and Coach more room.
- Coach compares the current and proposed workout duration before offering Apply change or Keep current plan. The existing explicit decision endpoint still governs approval. Settings groups training, nutrition, reminders, data and privacy, and shows saved and unsaved reminder settings. Shared status cards clarify empty, loading and recoverable error states.
- The production build, syntax check, 141 unit tests, frontend size budget and Chromium regressions passed locally. Automated accessibility checks found zero violations across 28 sampled views after the workout labels were fixed. Guest workflows used browser storage. Signed-in flows used a controlled API. Checks included 320–1440 px reflow, skip-link and dialog keyboard behavior, offline refresh, a rejected workout write, and exactly one successful sync per queued set after recovery.
- Manual checks with a screen reader, physical phones and tablets, and the live Vercel deployment remain open. No packages or migrations were added.

## UI audit Batches C and D · Workout logging and nutrition

- Scheduled workouts offer inline reps and optional weight for the next working set on desktop. Logging moves keyboard focus to the next set or recap. Set tiles still open the detailed entry, which has optional effort rating. Session options holds shorten, finish, skip and reset. Reset still requires confirmation. Completed, skipped and early-finished sessions clear their rest timer.
- Custom workouts separate saved routines from beginner templates. Timed exercises have a distinct label and logging action. Routine reorder still supports both dragging and keyboard buttons.
- Nutrition puts the diary and food search first. Each meal can send you directly to the search with that meal selected. Portions appear below the search immediately. Desktop pairs the diary with targets and weekly meal planning. Mixed-diet switches, swaps, shopping, micronutrients and diary-only mode are still available.
- Allergy choices show singular and plural variants once. Editing other choices preserves saved spellings, and the meal planner treats equivalent spellings as the same exclusion. No packages or migrations were added.
- The production build, syntax checks and all 141 tests passed. In Chrome, guest checks saved sets and food in browser storage and verified the workout recap, rest timer, reset, mobile modal, timed hold and food diary after reload. Account nutrition, mixed-diet controls and the shopping list were checked with demo API data.

## UI audit Batch B · Homepage, Today and setup

- First visits show training and logging choices, a separate nutrition and exercise row, and a labeled 3–6-day sample. Returning guests can resume a browser workout. Regular login and signup open Today, including setup choices for new accounts. Today links completed sessions to their dated recap.
- Training setup uses three steps for goal and experience, schedule and equipment, and bodyweight and restrictions. Back and reload preserve the current draft. The final step shows a plan preview. Nutrition remains a separate, optional setup, and its food diary shortcut stays available.
- Plan groups the overview, week, session exercises, and check-in. The missed-workout prompt appears on Today, can be dismissed for the browser tab, and links directly to the check-in on Plan. Move and skip require a preview and confirmation. Scheduled reminders still use their own notification controls.
- Import explains what is copied, that the browser copy stays, and what skipping does. The one-time import rules and plan safety checks still apply. No migration or package changes.
- Verified the production build, syntax checks and all 140 tests. Chrome covered guest flows using local browser storage and account screens using demo API data at widths from 320 to 1440 px. Live Vercel and system notification delivery were outside this check.

## UI audit Batch A · Shared controls and layout

- Dropdowns use one chevron with native selection and a system control in high-contrast mode. Exercise filters expand in the page at every width and stack on small screens. Short pages fill the viewport. Settings and nutrition form controls align to the top of each grid row. Calendar markers have more space.
- Shared styles improve placeholder and feedback contrast, disabled controls, focus indicators and tap areas. Destructive confirmations use red, and their shared native dialogs focus Cancel first. Account feedback and exercise results expose live announcements.
- Internal links use forward arrows. Plan, schedule, nutrition, History, body-progress and Coach context dates use the same day-first display, with saved date keys, date inputs and exports kept in their existing formats.
- The production build, syntax checks and all 140 tests passed. Chrome checks with demo data covered 320, 360, 768 and 1440 px, focus restoration, Escape, reduced motion and short-page footer placement. Full screen-reader and device reviews are part of Batch F.

## Batches C and D · Reminders and missed workouts

- Plan → Training reminders (also linked from Settings) lets guests and signed-in users choose a local time, weekdays and time zone, dismiss today's reminder or turn reminders off. Previous settings are available when reminders are enabled again. Delivery is in-app while LiftStreak is open. The existing daily Vercel job can prepare reminder records; it does not send email or device notifications.
- Plan places the weekly schedule before the check-in. Desktop uses paired overview and session cards. Small screens use wrapping controls and a compact week grid.
- A closed, incomplete training date can produce an offer through Sunday of the same week. The app checks at opening and after a date rollover while open. Closed apps catch up on return. Options show the destination dates, exercises and sets. Apply rechecks the preview. Undo is available within the week until a destination workout has started.
- The planner first tries a later rest day with an intervening recovery day for overlapping muscle groups and at least one full rest day remaining. Actual workout times are unknown; the move preview asks the user to allow 48 hours. Spreading work uses remaining unlogged sets, an estimated four minutes per added set, the exercise/session caps and the weekly muscle budget. Unknown custom volume blocks additions when it cannot be assessed. An easy return replaces extra sets after two consecutive misses.
- The planner offers extra work only for an eligible adult profile without injury restrictions, outside a deload. Reporting sickness or injury suspends pending extra work that week. Sickness, injury and travel absences protect attendance. Progression continues to use actual workouts. Workout records keep the prescription that was logged.
- Guest changes live in the browser. Accounts store dated decisions and offer/apply/undo events using existing tables. Guest import keeps schedule history and rechecks pending choices against the account plan. History and Coach can explain an accepted change. No new package, migration, email provider or paid service.
- Local verification included the production build, syntax checks, unit tests, a disposable PostgreSQL deployment, guest and account Chrome flows, and layout checks at 360px and 1440px. Production delivery and physical-device behaviour need owner verification.

### Implementation map

| Files | Change |
|---|---|
| src/lib/makeupPolicy.js, makeup.js | Keep load and recovery limits together, calculate options and apply dated changes. |
| src/lib/trainingCheckin.js, behaviour.js | Combine attendance and schedule credit, protect excused days and read the reminder clock. |
| src/data/planExercises.json | Adds the exercise library’s secondary muscle groups for recovery checks. |
| src/lib/workoutPlan.js, workoutProgress.js, workoutAdjustments.js | Load dated prescriptions, isolate extra sets from load suggestions and store skip reasons. |
| src/lib/guestBehaviour.js, storage.js, accountData.jsx | Save guest choices, import preferences and connect pages to the appropriate data source. |
| server/training-snapshot.js, server/routes/behaviour.js | Calculate account offers and reminders, validate actions and log changes transactionally. |
| server/workout-plans.js, server/routes/sessions.js, server/routes/me.js | Resolve dated workouts, record protected skips and validate browser imports. |
| server/coach/context.js, tools.js, server/routes/coach.js | Explain the effective week, completed workouts and accepted changes. |
| src/components/TrainingReview.jsx, MakeupChoices.jsx, ReminderEditor.jsx | Preview and apply options, undo a decision and configure reminders. |
| src/components/Layout.jsx, TrainingNotice.jsx | Surface due reminders and missed-session check-ins while the app is open. |
| src/pages/Plan.jsx, Workout.jsx, History.jsx, Settings.jsx | Show the week, actual workout, decision history and reminder settings. |
| src/styles.css | Arrange week cards, check-in controls and settings across screen sizes. |
| src/lib/makeup.test.js | Exercise schedule splits, recovery and workload limits, attendance, deloads, week rollover and time zones. |

## Batch B · Profile and nutrition

Settings is available from Plan and the footer. A user can redo training answers, clear nutrition setup, clear one week's meal suggestions, or open a dated workout or measurement for correction. Resetting nutrition setup preserves the food diary, measurements, allergies and safety answers.

New profiles may defer nutrition or use the diary alone. Existing profiles keep estimate mode. Each calculation still requires an eligible adult profile. The server stores height in centimetres and weight in kilograms. The form accepts feet and inches. Body progress shows a weight chart, a dated entry list and controls to edit or delete an entry.

Injury selections use the plan generator's movement exclusions. Existing text remains available. A restriction the generator cannot interpret pauses plan generation. Allergy selections use the recipe filter's vocabulary. An unknown allergy blocks meal generation until clarified.

Mixed plans start with vegetarian days. Changing one day uses the same allergy and nutrition rules. A non-vegetarian day requires an eligible meat or fish meal. When a change cannot meet the rules, the current day stays saved. The migration adds a nutrition mode on profiles and day preferences on meal plans.

Verification: 122 unit tests, syntax checks and the production build passed. A disposable PostgreSQL deployment verified mixed-day changes after reload, diary preservation after a plan reset, account isolation and the log-only target gate. Chrome at phone width exercised guest setup, signed-in profile editing, weight corrections and reset confirmation. Live Vercel and physical-device checks remain open.

### Changed files

| File | Purpose |
|---|---|
| prisma/schema.prisma | Declares nutrition mode and per-day diet choices. |
| prisma/migrations/20261201000000_profile_preferences/migration.sql | Adds both fields and defaults existing profiles to estimate mode. |
| server/account-data.js | Validates mixed diet and nutrition mode in account writes and imports. |
| server/app.js | Handles direct requests for Settings. |
| server/coach/context.js | Supplies the saved nutrition mode to Coach’s target checks. |
| server/routes/diet-plans.js | Saves individual day changes and clears a selected week's plan. |
| src/App.jsx | Registers Settings and its page title. |
| src/components/Layout.jsx | Links to Settings from the footer. |
| src/components/ProfileFields.jsx | Provides the height input and searchable preference checkboxes. |
| src/components/DietPlan.jsx | Switches the selected day between vegetarian and non-vegetarian meals. |
| src/lib/accountData.jsx | Handles profile changes and scoped resets for guests and accounts. |
| src/lib/dietPlan.js | Generates and swaps meals within the selected day's diet and allergies. |
| src/lib/dietPlan.test.js | Checks day isolation, allergens and nutrition opt-outs. |
| src/lib/nutrition.js | Suppresses targets when the profile chooses food logging or defers setup. |
| src/lib/workoutPlan.js | Explains excluded movements and pauses for an unrecognised restriction. |
| src/lib/workoutPlan.test.js | Tests a known and unknown restriction saved together. |
| src/pages/BodyProgress.jsx | Displays date-based weight history with edit and delete controls. |
| src/pages/Nutrition.jsx | Shows the chosen nutrition experience. |
| src/pages/Onboarding.jsx | Collects the new choices while retaining earlier answers. |
| src/pages/Plan.jsx | Opens Settings and reflects the food-only choice. |
| src/pages/Settings.jsx | Groups profile actions and confirms the scope of each reset. |
| src/styles.css | Lays out the preference selectors and dated measurements. |


## Batch A · Workout history

- Added six training days to setup, the homepage preview and plan generation. The six-day split runs Monday through Saturday with Sunday off.
- History combines scheduled and custom sets by date. Same-day exercise charts use the best recorded value for each measure. Timed and distance records retain their units.
- A custom session can fulfil a scheduled day after its first logged set. Weekly adherence and streaks count that date once. Extra sessions still appear in the workout log and contribute to exercise statistics.
- Routines support updating, saving a copy and deletion. Logged sets keep their original exercise details. History supports corrections, dated resets and review of past scheduled workouts. The builder accepts a past date for a forgotten session.
- Verified with a disposable PostgreSQL database and Chrome at a 390px viewport. Checks covered signed-in custom logging, a six-day profile, duplicate schedule credit, stale reset counts, editing a historical set, reset, cross-account isolation and backup restore. Physical-device, production and real-gym checks remain open.
- The workout edits migration grants the runtime role permission to update and delete custom entries. Apply it before deploying.


## Checkpoint status

| # | Checkpoint | Status |
|---|---|---|
| 1 | React conversion (6 pages, routing) | DONE |
| 2 | Full exercise library (876 exercises, search, filters, detail pages) | DONE |
| 3 | Backend and database (Express + PostgreSQL + Prisma) | DONE |
| 4 | Login and accounts (register, login, logout, password reset) | DONE (+ polish: strong passwords, logout confirmation) |
| 5 | Server-side data (profile, workouts, favourites synced to account) | Implemented, live verification pending |
| 6 | Onboarding and nutrition engine | Implemented, database migration pending locally |
| 7 | Go live (deploy API, DB, frontend; real emails; CI) | Done. Public deployment and Brevo reset email delivery confirmed by the owner. |
| 8 | AI coach (lite) | Live with training summaries. Optional AI provider activation pending. |
| 9 | Smart workout generator | Shipped. Live deployment confirmed by the owner. |
| 10 | Progression, PRs, deloads, mid-session swaps | Shipped per owner confirmation. |
| 11 | Workout history and charts | Implemented locally. Production deployment pending. |
| 12 | Food database (USDA + curated Indian foods) | Owner reported deployment complete. |
| 13 | Food search and meal logging | Implemented and tested locally. Production migration and deployment pending. |
| 14 | Daily nutrient breakdown (micronutrients) | Implemented locally. Vercel deployment pending. |
| 15 | Custom diet plans (veg / non-veg / allergies) | Implemented and verified locally. Production migration and deployment pending. |
| 16 | Meal swaps and shopping list | Implemented and verified locally. Vercel deployment pending. |
| 17 | Body progress tracking + adaptive calorie targets | Implemented and tested locally. Production migration and deployment pending. |
| 18 | Behavioural coaching (adherence, reminders, weekly review) | Implemented and tested locally. Production migration and deployment pending. |
| 19 | Full Coach | Implemented locally. Neon migration and Vercel deployment pending. |
| 20 | Security, monitoring, backups, offline logging | Implemented and tested locally. Production configuration and launch review pending. |
| 21 | Custom workouts and exercise coverage | Implemented and tested locally. Production migration and deployment pending. |

## What exists today

Frontend pages: Home, Onboarding (answers saved through the account data layer), Plan (generated weekly schedule, streak card, nutrition snapshot),
Workout (today's routine, previews, suggested weights and PRs, optional effort, set editing, swaps, shortening and skip/resume), Exercises (server-side search,
muscle/equipment/level filters, favourites filter, "show more"), Exercise (876 detail pages from the API with images + similar exercises;
hand-written guide for squat; video slot), Nutrition (macros from profile, food guide, what-to-ignore), Auth (login / register /
forgot / reset, live password checklist), and Coach (training questions, saved chats and suggested prompts). Nav shows Log in / Log out (with confirmation modal).

Backend: see `AGENTS.md` §6 for files. Endpoints:
- `GET /api/v1/health` → `{status:"ok", db:"up"}` (503 if DB down)
- `GET /api/v1/exercises?q&muscle&equipment&level&slugs&limit(≤100,def 30)&offset` → `{items:[{slug,name,level,equipment,primary}], total, limit, offset}`
- `GET /api/v1/exercises/meta` → `{muscles[], equipment[], levels[], total}`
- `GET /api/v1/exercises/:slug` → full exercise + `similar:[{slug,name}]` (404 if unknown)
- `POST /api/v1/auth/register|login` `{email,password}` → `{user:{id,email}}` + cookies (409 `EMAIL_TAKEN`, 401 `INVALID_CREDENTIALS`)
- `POST /api/v1/auth/refresh`, `/logout`, `/forgot {email}`, `/reset {token,password}`
- `GET /api/v1/me` returns the user, profile and import eligibility. `PATCH /api/v1/me` saves profile answers.
- `POST /api/v1/me/local-import` saves the import or skip decision and copies browser data only when the account is empty.
- `GET /api/v1/sessions?from&to` reads sessions by local date. `POST /api/v1/sessions` starts a session, `PATCH /api/v1/sessions/:id` saves notes, and `POST /api/v1/sessions/:id/sets` records a set or undoes it.
- `GET /api/v1/exercises/favourites` lists saved exercises. `POST` and `DELETE /api/v1/exercises/:slug/favourite` save or remove one.
- `GET /api/v1/coach/conversations` lists saved chats, `GET /api/v1/coach/conversations/:id` reads a chat, and `POST /api/v1/coach/messages` streams acceptance and the checked reply as newline-delimited JSON. All three require login.
- `GET /api/v1/plans/current` reads or flags an out-of-date saved plan. `POST /api/v1/plans/generate` generates from account preferences. `GET /api/v1/exercises/:slug/alternatives` lists beginner alternatives by movement pattern.
- `GET /api/v1/sessions/progress?before&slugs` returns prior records and suggested loads. `POST /api/v1/sessions/:id/adjust` swaps, shortens, skips or resumes today's session. `DELETE /api/v1/sessions/:id/sets/:slug/:number?version=N` removes a set.

Database tables (Prisma): `exercises` (slug unique, name, level, force, mechanic, category, equipment, primaryMuscles[], secondaryMuscles[],
instructions[], images[]), `users` (email unique, passwordHash), `refresh_tokens` (tokenHash unique, expiresAt, revokedAt),
`password_resets` (tokenHash unique, expiresAt, usedAt). Checkpoint 5 adds `profiles`, `workout_sessions`, `session_sets`, and
`user_favourites`, plus an import decision timestamp on `users`. Migrations: `init`, `auth`, `server_side_data`.

Checkpoint 5 passed the frontend build, JavaScript syntax checks, Prisma schema validation, and a schema-to-schema migration
comparison. Browser storage helpers and API handlers were checked with sample data and an in-memory database stand-in.
The owner has run the PostgreSQL migration, seeded 876 exercises, and started both dev servers. Live cross-device and
account import checks are pending.

### Checkpoint 5 UI polish

- Reworked the landing page with an animated weight-plate illustration and an interactive preview of the three training schedules.
- Added shared desktop and mobile navigation, onboarding progress, a starting point for today's workout on Plan, and a visual rest countdown.
- Switched workout and account prompts to native dialogs for keyboard focus. Motion follows the system's reduced-motion setting.
- Verified the frontend build and checked the interactive flows in Chromium at desktop and phone sizes using sample API responses.

### Checkpoint 6 nutrition setup

- Onboarding captures age, height, sex for the energy equation, optional body fat, daily activity, nutrition eligibility, session length, diet preference, allergies, cuisine, and meals per day.
- Signed-in targets are calculated on the server and saved with the profile. Guests calculate targets from the same engine on their device. Existing profiles can be updated in place.
- The adult target calculator uses Mifflin–St Jeor or Katch–McArdle. It withholds estimates for minors, pregnancy, breastfeeding, and users who decline the safety question or need professional support.
- The plan and workout show the week calculated from the saved start date. Automated nutrition tests cover both equations, activity and goals, the calorie floor, and eligibility.
- Diet preferences and allergies are used by the checkpoint 15 meal planner. The current food examples still require individual ingredient checks.

### Checkpoint 7 deployment

- The Render Blueprint serves the frontend and API on one HTTPS origin and provisions a service health check. Neon supplies PostgreSQL and Brevo supplies email delivery.
- Startup applies Prisma migrations and seeds a fresh library. GitHub Actions verifies the build, tests, and production API against disposable PostgreSQL.
- See [Deployment](DEPLOYMENT.md) for service setup and the public smoke checks.

### Checkpoint 8 coach

- Coach uses the saved profile and nutrition targets, current schedule, workout logs from the past 14 calendar days in the user's time zone, and exercise library matches. Sign-in is required and each account can reopen its own chats.
- The migration adds `ai_conversations`, `ai_messages`, and `ai_budgets`. Each account gets 12 messages in a rolling 24-hour window. Model requests reserve part of an app-wide monthly budget before calling the provider.
- The server checks questions and model replies for out-of-scope or unsafe guidance. Medical concerns are directed to a qualified professional. Saved nutrition targets come from the existing eligibility checks.
- The optional OpenAI adapter uses a server-only key. The coach can summarize training and link to exercises while the AI key is absent, a provider reply fails, or the monthly budget is exhausted.
- Signup and reset accept passwords without symbols. Eight characters, uppercase, lowercase, and a number are still required.
- Verification covered the production build, disposable PostgreSQL migration and API, mocked AI budget and guardrails, reset with a symbol-free password, and Coach interaction in Chromium at seven widths.

### Checkpoint 9 smart workout plans

- Guests and signed-in accounts use the same rules for equipment, experience, schedule, session length, goal and favourites. New Plan and Workout screens show the resulting sessions and explain the exercise choices. Coach reads the same weekly plan.
- The beginner catalogue uses 67 matched library exercises. They have reviewed movement and equipment tags, pattern-specific cues and mistakes, and same-pattern alternatives. Generic library exercises get a rule-based movement tag when viewed. No-equipment users get floor/bodyweight exercises and skip pulls that require a bar or weights.
- Injury/avoid notes exclude recognized movement groups. Unclear or higher-risk notes pause plan generation and direct the user to a professional. The filters are conservative and do not prescribe rehabilitation.
- New signed-in plans use `workout_plans`, `plan_days`, `plan_day_exercises` and `exercise_alternatives`. Each started session stores its exact exercise list and set targets. Legacy workouts and guest imports still work. Rest days offer read-only previews.
- Plans use general healthy-adult training principles and simple starter ranges. [ACSM 2026 resistance training position stand](https://pubmed.ncbi.nlm.nih.gov/41843416/)
- Verified the build, automated checks, plan generation and session logging with disposable PostgreSQL, and the guest flows and responsive layout in Chromium.

### Checkpoint 18 training check-in

Plan shows rolling 14-day adherence, a training-session streak and a review of the previous Monday–Sunday week. Rest days and an unfinished current day do not count as misses. One freeze per calendar week can bridge a missed session without adding a completion. Before schedule snapshots are available, historical adherence uses the earliest known schedule and saved sessions.

After two consecutive missed scheduled workouts, the next available training day offers an easy return: warm-up if prescribed, then one set of up to two planned lifts. The saved workout opens in the usual logger. Three comparable sessions with an identical best weight and reps trigger a lift check-in.

Account activity is recorded transactionally in events without copying free-text notes or measurement values. Opt-in reminders appear in the app. Prior workout times suggest an initial time; the saved time, weekdays and time zone take precedence. Vercel runs one daily scheduler in place of a continuously running Node cron process, with on-open catch-up. Production scheduler requires CRON_SECRET. Guests use browser data. Device push and email delivery are outside this checkpoint.

### Checkpoint 17 body progress and adaptive targets

The Body progress page stores one editable entry per local date: weight (kg), waist (cm), optional body fat (%) and a full-day food diary confirmation. Guests use browser storage and can import measurements into an eligible empty account. Accounts use body_metrics. Trend charts show actual dated measurements. Photos remain optional future work.

The estimator uses the last 21 completed local days. It compares the first and last seven-day weight averages, each requiring four weigh-ins, and aligns intake to the centers of the observed dates. At least 10 days and 80% of that interval must have confirmed complete food diaries with measured energy for every item. The rough maintenance estimate is average intake minus 7,700 times daily weight change in kg. Estimates outside 50–150% of the profile estimate are withheld. These coverage rules and limits are product choices. A user can apply or restore the target. The maintenance adjustment is capped at 150 kcal/day from the formula estimate and never stacks on repeated application. Existing eligibility checks and calorie floors still apply. Profile edits reset the adjustment. Meal planning uses the accepted target.

### Checkpoint 16 meal swaps and weekly shopping list

Each planned meal offers replacements allowed by the current diet and allergy settings. The generator adjusts portions to the remaining daily targets. The save action rechecks the stored day, including its calorie floor, 5% calorie tolerance and 10% protein tolerance. Signed-in writes use the account transaction; guests save to the current browser week. The shopping list groups ingredients across all seven days using the plan’s edible weights. Cooked ingredients retain their cooked-weight labels. Checkpoint 16 uses the checkpoint 15 tables.

### Checkpoint 15 weekly meal plans

Nutrition generates a Monday–Sunday plan using the saved profile, requested number of meals and existing calorie/protein targets. Each day must meet the calorie floor and stay within 5% of calories and 10% of protein. A shared generator adjusts weighed recipe ingredients and balances meals across the day. Nutrition values are from the checkpoint 12 USDA SR Legacy release (CC0); each ingredient includes its FDC ID. The pool includes Indian and mixed-cuisine dishes. Cuisine is a preference. An unrecognized allergy, restricted profile or infeasible combination prevents generation. Self-reported allergies filter listed ingredients; packaged products still need individual label checks.

Account weeks and their portions are saved in meal_plans and meal_plan_items. The guest keeps the current week in browser storage. Changing targets or diet constraints invalidates a saved plan. Checkpoint 16 adds swaps and groceries to this plan.

### Checkpoint 14 daily nutrients

The diary shows nine vitamins and minerals for the selected date using saved quantities and FDC nutrient IDs. Percentages use general U.S. FDA food-label Daily Values. Restricted profiles see logged amounts alone. Partial totals show coverage, measured zero stays zero, and missing values display as unknown. Existing diary entries work without a migration or food import.

### Checkpoint 13 meal diary

Nutrition now supports breakfast, lunch, dinner and snacks for a chosen local date. Gram amounts and household portions feed daily calorie and macro totals. Unknown values are flagged individually. Saved meals and custom foods stay private to the browser or account, and guest diaries participate in the one-time import. Logged food snapshots preserve their original nutrient values. The optional packet lookup uses Open Food Facts (ODbL), with manual barcode entry and photo scanning where the browser supports it. Camera hardware and live packet coverage require device verification. The production database needs only the meal diary migration.

### Checkpoint 12 food database

The catalogue contains 7,793 SR Legacy foods, 411 Foundation foods and 149 Indian ingredients and recipe estimates. The search API exposes available nutrient measurements per 100 g, their sources and weighed portions. Optional USDA live search caches additional foods. No new npm dependencies. Deployment and source notes are in `docs/DEPLOYMENT.md`. Food search UI and meal logging are checkpoint 13.

### Checkpoint 11 workout history

History pages through four calendar weeks at a time. Exercise charts show the heaviest set or best reps for each logged day. Weekly muscle volume counts completed working sets, including bodyweight exercises. Timed warm-ups are excluded. Guest and account histories share the same calculations and use the existing session data. No migration or chart dependency.

### Checkpoint 10 progression and workout adjustments

- The last working weight is the starting point. GymForge suggests a small increase after all sets hit the top of the rep range at the same load. A high effort rating, missing data or a shortened session holds the increase. Two consecutive logged misses at the same load or the sixth week of a cycle prompt a lighter load. The schedule and step sizes are GymForge rules. [Resistance training progression guidance](https://pubmed.ncbi.nlm.nih.gov/19204579/) · [Deload research](https://pubmed.ncbi.nlm.nih.gov/37730925/)
- A weight record means heaviest logged load. A rep record means more reps at a previously logged load. Badges recalculate when a set is edited or deleted. Effort (RPE) is optional on a scale from 1 to 10.
- A user can swap an unlogged lift for a compatible alternative, shorten a session once, or skip and resume the same day. Existing sets stay saved. Workout adjustments update the saved session snapshot and a version number to guard against stale tabs.
- The migration adds effort to workout sets and skip/version fields to workouts. Existing workouts keep their logs and new fields default to blank or zero. Guests use the same rules, and importing browser workouts preserves effort and adjustments.
- Verified the build, 44 automated tests, signed-in workout API flows on disposable PostgreSQL, and guest edit, swap, shorten and skip/resume flows in Chromium at seven widths.

## Known gaps / tech debt (fix at the checkpoint noted)

- The home page retains the sample split preview. The current Workout screen offers progression and adjustments. A cross-day workout history and charts arrive at **#11**.
- Production exercise photos are omitted pending individual rights verification.
- Deployed URLs use clean paths such as `/plan`.
- Brevo replaced the Resend test sender. The owner confirmed reset email delivery from the live app.
- No rate limiting, helmet, CSRF hardening beyond SameSite=Lax + JSON-only bodies → **#20**.
- Vitest covers nutrition, Coach and workout rules. A persistent browser suite is still planned.
- `npm audit` reports vulnerabilities in dev tooling (Vite dev server) → review at **#7**; do not use `npm audit fix --force`.
- 401 lines in the network tab on page load when logged out are expected (the app asks `/me`, then tries `/auth/refresh`).

## Decisions log

- Own auth (argon2id + JWT access + rotating refresh in httpOnly cookies) instead of a managed service (TRD open decision #2 → decided).
- PostgreSQL + Prisma 6; exercise muscles stored as string arrays for now (TRD suggests join tables; revisit if filtering needs it).
- Exercise search uses case-insensitive `contains` per word (876 rows is small); `pg_trgm` later if search quality or scale needs it.
- Frontend uses JavaScript, BrowserRouter, and React state with a small shared data layer.
- Express 4, Zod 3, Prisma 6 pinned deliberately.
- Passwords require upper + lower + number + 8 chars (owner's preference over NIST-style length-only).
- Logout asks for confirmation (owner's preference).
- The owner keeps MySQL installed; the project uses PostgreSQL only.
- Guests keep browser saves. Signed-in users read and write account data via `src/lib/accountData.jsx`.
- Any signed-in account with browser data and no account data gets one import choice. Import and Skip are saved in the account.
  Import is atomic, preserves existing server records, and leaves the browser copy untouched. Older sets keep unknown reps empty.
- Workout date keys are recalculated on load and save. An open workout switches to the new date at local midnight.
- Favourites use library slugs. The workout's old short favourites are mapped when read or imported.
- The seed upserts by slug and deletes only entries absent from the dataset. A removed exercise's slug stays in historical set logs.
- Workout taps and undo stay in place. The weight modal now collects actual reps, prefilled with the prescribed count.
  Separate edit/delete controls are deferred to checkpoint 10.

## Backlog (owner's custom requests — park here, attach to the right checkpoint)

- **Own demo videos** → slot already exists: add `slug: 'https://youtube…'` entries to `src/data/videos.js` (no code change needed).
- **Veg / non-veg / eggetarian / vegan preference + allergies in the profile** → collect at #6, enforce in the diet generator at #15 (hard constraints).
- **Indian food data** → #12 implemented with original estimates and USDA ingredient references.
- Hosting choice and free-tier terms → decide with the owner at #7 (terms change; check current ones).
- (Add new requests here with the checkpoint they attach to.)

## Open decisions (from the TRD)

1. Hosting for #7 and when/if to migrate to AWS (owner holds AWS Cloud Foundations + Architecting certificates — a good IaC portfolio piece later).
2. Indian food data licences (NIN / INDB authors).
3. Optional live AI activation and its monthly cost cap.
4. Exercise images: dataset images vs own/commissioned (before public launch).
5. Languages: English only at launch, or Hindi too.
6. Public launch vs portfolio-only (affects privacy and health-guidance obligations).

### Checkpoint 19 Coach

Coach reads the signed-in user's diet plan, diary and adherence, searches catalogue foods and retrieves short GymForge guidance notes by topic. Workout duration changes require an explicit approval. A stale suggestion expires if the saved duration has changed. The 50-prompt regression set runs with the regular tests alongside the calorie-floor and provider checks.

### Checkpoint 20

- Signed-in users can log sets offline after opening the workout online. The account-specific IndexedDB queue survives refreshes in the same tab and replays with stable set IDs and an account guard. Browser testing used an offline Chrome tab and a controlled API.
- New accounts consent at signup. Existing accounts review the notice. Authenticated export and password-confirmed deletion are under Privacy and account. The API checks consent on account writes.
- Helmet, origin checks, database-backed authentication throttling, existing Coach limits, Pino request IDs and optional sanitized Sentry events protect the API. Dependabot watches npm and GitHub Actions.
- All 113 unit tests passed. The local database drill applied 14 migrations, exercised account controls and restored a saved account into a separate database. Production-mode login, library reads and signup passed using the runtime role. Automated WCAG A/AA checks reported no violations on 13 guest route views. The compressed frontend measured 118,435 bytes against a 180 KiB budget. Local homepage Lighthouse scores were 91 performance, 100 accessibility, 96 best practices and 100 SEO.
- Before public launch: configure the runtime and backup logins, complete a production encrypted restore drill, verify hosted monitoring, supply the privacy contact and complete the DPDP and full-site WCAG reviews. See [the launch guide](LAUNCH.md). AWS migration remains optional.

#### Checkpoint 20 file guide

| File | Purpose |
| --- | --- |
| AGENTS.md | Records the offline-cache and database-role rules. |
| docs/PROGRESS.md | Tracks local verification and launch work. |
| docs/DEPLOYMENT.md | Links deployment instructions. |
| docs/LAUNCH.md | Explains publishing, backup keys, restore drills, monitoring and privacy review. |
| package.json | Adds Helmet, Pino and the Sentry server SDK. |
| package-lock.json | Locks the dependencies used by CI and deployment. |
| prisma/schema.prisma | Models consent and authentication throttling. |
| prisma/migrations/20261130030000_launch_controls/migration.sql | Adds the records to PostgreSQL. |
| server/security.js | Applies headers, rate limits, request IDs and sanitized error monitoring. |
| server/app.js | Checks request origin, mounts privacy routes and handles failures. |
| server/auth/middleware.js | Checks offline account identity and consent for writes. |
| server/routes/auth.js | Requires consent on signup and reports consent on login. |
| server/routes/me.js | Returns consent when an existing session opens. |
| server/routes/privacy.js | Handles consent, export and deletion. |
| src/lib/offlineWorkout.js | Saves workout snapshots and replays pending sets per account. |
| public/sw.js | Caches public app files for an offline return visit. |
| src/main.jsx | Registers the worker for the production build. |
| src/lib/api.js | Attaches the expected account ID to replayed writes. |
| src/lib/AuthProvider.jsx | Remembers the active account in a tab through a connection loss. |
| src/lib/accountData.jsx | Connects the workout page to the offline queue and sync feedback. |
| src/pages/Auth.jsx | Adds explicit signup consent and an accessible email field. |
| src/pages/Privacy.jsx | Provides the notice, export and password-confirmed deletion. |
| src/App.jsx | Routes to Privacy and prompts existing accounts for consent. |
| src/components/Layout.jsx | Adds keyboard navigation, the privacy link and queue conflict recovery. |
| src/styles.css | Improves text contrast and keyboard focus visibility. |
| index.html | Describes the site to search engines. |
| vercel.json | Adds browser security headers to static hosting. |
| scripts/runtime-role.sql | Grants limited permissions for normal app use. |
| scripts/check-account-controls.js | Exercises account rights, consent, ownership and throttling on a disposable database. |
| scripts/check-deployment.js | Verifies registration with consent in production mode. |
| scripts/check-bundle.js | Checks compressed JS and CSS against the size budget. |
| .github/workflows/ci.yml | Runs the backup restore, account checks and bundle budget on CI. |
| .github/workflows/backup.yml | Schedules an encrypted daily dump with seven-day retention. |
| .github/dependabot.yml | Checks application and CI dependencies weekly. |

### Post-checkpoint mobile and navigation review

Added a keyboard-accessible mobile menu, responsive footer, current copyright year, route titles and descriptions, a brand favicon and missing-page views. Fixed logout feedback, exercise-filter retry, and the empty video player. Barcode photos are decoded locally with a size limit. Signup rejects unexpected fields, and Git excludes environment overrides. The app has no checkout, coupon or admin signup flow.

Fixed the runtime role permissions used to cache online USDA food results. Existing installations using the restricted role should rerun scripts/runtime-role.sql before using online food search.
Local verification covered 16 routes at widths of 320, 390, 768 and 1024 pixels, including guest and signed-in navigation. No page-level horizontal overflow was observed. The production build, 113 unit tests, account checks, HTTP 404 response and food-cache insert/reuse passed.

### Checkpoint 21

Workout → Custom workout supports one-off sessions and named routines. Users can choose and reorder movements, override the suggested tracking type, or save a personal exercise. Each logged set appears under Custom workouts in History. Custom sets are separate from scheduled-plan completion and progression charts. Guests use browser storage. Account records support sync, export, deletion and the existing one-time import flow.

The migration adds 13 movements to the 876-entry catalogue. It also creates the account records table and grants the existing runtime role access. The deployment needs only the migration and a push. No separate seed or package install is required.

### LiftStreak brand and public homepage

Updated the public interface, reset emails, favicon and sharing artwork. The homepage includes readable HTML, app structured data, canonical and social tags, robots.txt and a sitemap. When liftstreak.in is connected, switch the public origin in index.html, public/robots.txt and public/sitemap.xml together and update the production APP_URL. Historical records and storage identifiers retain their existing identity.

### Motion update

Adapted the supplied motion patterns to React and plain CSS. The homepage carousel links to custom workouts, nutrition and history. Exercise guides with two frames offer a keyboard-operated comparison slider. The library filters expand in place on phones and open as a popover on larger screens. Workout counts, meal panels, Coach feedback and dialogs use short transitions with reduced-motion support. This is a frontend-only change.

### Form and dropdown polish

Unified dropdowns, date and time inputs, and expandable sections across the app. Browsers with customizable select menus use LiftStreak's colors inside the menu. Other browsers use their system menu. The Plan check-in now gives reminder settings, weekday buttons and missed-workout actions room to fit on smaller screens.

### Experience Batch A

The first-visit homepage gives equal space to building a training plan and logging a custom workout, with direct links to meal setup, food logging and the exercise library. Returning users see Today with a start, resume, results or rest-day action and shortcuts for logging and progress.

Training setup previews the generated week and hands off to Plan, which offers separate nutrition setup. Training and nutrition drafts are saved in the current tab and cleared after submission. Nutrition setup can save without training preferences, with a separate goal for its estimates. Existing profiles continue to use their training goal as the fallback until an explicit nutrition goal is set.

Apply `20261201010000_independent_nutrition_setup` before deploying. The migration makes training answers optional for a nutrition-only profile and adds its nutrition goal. Chrome covered the guest flow at 320, 390, 768 and 1440 pixels. A disposable PostgreSQL database verified creating nutrition first, generating a workout plan later and preserving each flow's preferences.

### Experience Batch B

Scheduled and custom workouts have larger set controls, a previous-set shortcut, a barbell plate calculator and an adjustable rest timer. Active timers survive a refresh in the same tab. Signed-in users can see when a set is queued on this device and retry syncing it. Scheduled plan changes and finishing a scheduled workout early require a connection for signed-in users.

During a scheduled workout, Equipment busy? offers compatible alternatives and explains the match. A swap can change the remaining sets, save a preference for future plans, or do both. A partially swapped exercise keeps its original logged sets and does not drive automatic load increases. The Plan check-in lets users choose their regular weekdays or confirm a one-time move to an available rest day in the current week. Shortening or making up a workout shows the affected sets before saving.

Workout recaps show saved sets, personal bests where history is available and a next-session suggestion. A scheduled workout finished early remains visible in History as a partial session, with the option to resume it.

Apply `20261201020000_workout_experience` before deploying. It stores usual training days, exercise preferences and the finish-early timestamp. No new packages or seed changes are required.

### Experience Batch C

Custom workouts can start from an existing routine, a separate copy, a past workout, or a beginner template. The builder shows recent results and supports drag handles and keyboard buttons for reordering. The exercise library supports aliases, recent searches and direct access to favourites. Guides show tracking type and can add an exercise to the custom workout.

History shows scheduled and custom workouts on one calendar, with filters, weekly activity, bests and a bodyweight chart. CSV export includes the workouts shown for the selected period and available body measurements. Batch C uses existing tables.

Use `npm.cmd run db:production` in the Windows project terminal when a future release needs a production migration. On the first successful run, the helper encrypts the direct Neon migration URL for this Windows user under Local AppData. Later runs reuse it. To replace it after rotation, run `npm.cmd run db:production -- -Refresh`.

### Experience Batches D and E

The food diary repeats the previous day's breakfast, suggests recent foods with the last used portions, logs saved meals and copies a meal to another date. Copying adds to the destination diary. Weekly meal plans have a veg or non-veg switch for each day, swap filters, a servings selector and a checkable shopping list. Prep time and budget are estimates. Changes to servings scale cooking quantities only. Shopping and browser-alert preferences are saved on the current device.

Workout and History links can open Coach with an exercise or schedule question ready to send. Contextual answers use the account's saved prescription, sets or schedule changes. Plan changes proposed in Coach still require approval.

Reminders support weekday times, a week-long pause, a 30-minute snooze, direct links to workout logging and optional browser alerts while LiftStreak is open. Settings brings together units, reminder time zone and reset confirmations that name the affected records. History has an optional weekly training-days goal, first-workout and personal-best milestones, and shareable recaps with a preview before copying or sharing.

Apply `20261202010000_flexible_reminders` with `npm.cmd run db:production` before deploying. It adds reminder overrides, pause and snooze state, and timestamps to order recent food portions. No package install or seed is needed.

## Exercise guide, startup and catalogue follow-up · December 4, 2026

- Today shows account and activity checks using actual readiness flags. The public homepage and slow-load retry stay available.
- The library links directly to the Muscle Target Map. Cards without an exact illustration show a written-guide icon. The same preview appears in the logger.
- Squat, deadlift and pull-up guides offer click-to-load publisher players with external links. Bench press and plank link to the publisher guide. The illustrated steps remain available with restart controls.
- PLAN-COVERAGE.md lists all 67 generator candidates. Four have existing exact illustrated sequences. Full verified demo coverage and the planner eligibility gate remain open. Enforcing the current illustrated subset would remove home and bodyweight movement options.
- Production build, size checks, syntax and 162 unit tests passed. Local Chrome checked library, exercise guide and workout routes at 1440 and 390 pixels with controlled API responses. External video playback was not verified.

## Exercise library pass · December 5, 2026

The library groups the title and description alongside the map link. Cards prefer exact movement artwork, then a labelled anatomy preview for matching muscle regions, then a written-guide symbol. Broad labels such as shoulders still need more specific mapping. Local Chrome checked responsive columns, search aliases, filters, sort, favourite persistence and return navigation using controlled API responses. The planner build gate now checks 12 eligible movements from 67 candidates.

## Muscle explorer pass · December 5, 2026

The explorer uses the curated exercise mappings for examples and highlights all primary groups represented in its map. Selecting a secondary muscle on mobile opens the matching front or back view. Recommendations use the library’s exact artwork or labelled target previews where available. Local Chrome checked selection, squat co-primary labels, mobile triceps orientation, exercise links and the text controls at viewport widths from 390 to 1600 pixels with controlled API responses.

## Final guide and workout logger pass · December 5, 2026

The planned logger places the rest timer between the set table and the next set entry. Custom sessions can show target previews from saved exercise metadata. The guide uses one publisher link and opens YouTube with an origin referrer. The deployed squat player reproduced Error 153. Applying the new iframe attributes temporarily in the browser on the production origin let squat, deadlift and pull-up videos play for over 14 seconds each.

Local Chrome verified a guest could open a plank guide from search, start a one-off workout, log a 37-second hold and reload the saved set. Controlled API checks covered set editing, timer controls, offline recovery and retry without duplicate sets. Five logger accessibility scans passed, along with the production build, lint and 163 unit tests. Only 12 of 67 planner candidates currently qualify for generated plans.

## Batch A design foundations

Step 0 inventories the existing UI in docs/ui-recon.md. The A1 token layer now loads before the existing stylesheet and preserves legacy variable names. CI checks 14 contrast pairs. The production build, syntax checks and 163 existing tests passed locally. Login screenshots at 375 and 1440 pixels are in the workspace output/ui-foundations folder.

Batch A is in progress. The repo uses JavaScript and currently has no typecheck command. The A2 primitive contracts, development gallery, B1 baseline and A3 migration are pending. The existing screenshot walkthrough provides scenario fixtures, but does not implement the B1 geometry audit.

### A2 shared controls and development gallery

The UI kit in src/ui uses JavaScript/JSX with strict JSDoc checking through npm run typecheck:ui. Components are grouped by controls, feedback and layout, with a common entry point. Icons use Lucide. The development-only /dev/ui route demonstrates the components and the production bundle excludes it.

Local Chrome checked gallery layout and axe accessibility at 375 and 1440 pixels, safe initial focus in confirmations, Escape dismissal, persistent error feedback and the mobile menu sheet. The next dependency is B1 and its baseline before A3 changes existing screens.
