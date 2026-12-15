# WP0 recon

## Checkout

- Project root is C:\Users\Dev\Downloads\LiftStreakkkk.
- Branch is main. The starting checkout was clean and matched the local origin/main tracking ref.
- Starting commit is b1f35ba, Batch 7: flat muscle map as the explorer default.
- Origin is https://github.com/devagarwal2709/liftstreak.git for fetch and push.

## File inventory

Every file in Work Order section 1 is present. This includes the UI primitives, the token, touch-target, motion and muscle-map styles, the 2D map SVG, the muscle explorer and 3D renderer, visitor navigation helpers, the navigation map, the audit runner and the check scripts. All five named SVG region IDs and all four visitor helper exports are present. Missing files: none.

## Commands and results

| Command | Result |
|---|---|
| git status, git log --oneline -15, git remote -v, git branch --show-current | Passed. Checkout and starting commit recorded above. |
| npm install | Skipped because node_modules already exists. |
| npx --no-install prisma generate | Passed. Generated Prisma Client 6.12.0 locally. |
| npm run build | Passed. Vite production bundle built in 9.62 seconds. |
| npm test | Passed. 163 tests across 17 files. |
| npm run audit | Completed the full smoke matrix and detector self-test. Exit 1 is the runner's result when it finds audit errors. |

## Audit summary

Chrome self-test passed. The audit completed 23 scenarios and 69 measurements at 375, 768 and 1440 pixels. It recorded 19 errors across 10 distinct issues, 86 warnings across 24 distinct issues and 132 expected notices. This matches the stated baseline.

Evidence is at `e2e/audit/report/smoke-99ny0c/report.md` and `e2e/audit/report/smoke-99ny0c/report.json`. The same directory contains the annotated viewport screenshots.

| Rule | Observations |
|---|---:|
| network-error | 57 |
| console-error | 84 |
| font-too-small | 33 |
| orphan-grid | 7 |
| tight-stack | 13 |
| detached-label | 5 |
| text-overlap | 12 |
| tap-target | 23 |
| cramped-top | 3 |

## Most repeated issues

| Count | Screens | Severity | Rule | Element (and what it overlaps) |
|---:|---:|---|---|---|
| 9 | 3 | warning | font-too-small | `#main-content > section > div > p ` |
| 9 | 3 | warning | font-too-small | `#main-content > header > p ` |
| 6 | 3 | warning | tap-target | `#main-content > header > nav > a ` |
| 6 | 1 | warning | font-too-small | `#main-content > dialog > label ` |
| 6 | 1 | warning | tap-target | `#main-content > div > section > ul > li > button ` |
| 4 | 2 | warning | tight-stack | `#main-content > aside > a ` |
| 3 | 1 | warning | tight-stack | `#main > div > div > section > section > a ` |
| 3 | 1 | warning | tight-stack | `#main > div > div > section > section > button ` |
| 3 | 1 | warning | font-too-small | `#main-content > form > div > p ` |
| 3 | 1 | warning | font-too-small | `#main-content > dialog > details > label ` |
| 3 | 1 | warning | detached-label | `#main-content > dialog > details > label ` |
| 3 | 1 | error | tap-target | `#main-content > section > div > a ` |
| 3 | 1 | warning | font-too-small | `#main-content > div > section > form > label ` |
| 3 | 1 | warning | tight-stack | `#root > nav > div > div > details > div > a ` |
| 3 | 1 | warning | cramped-top | `#main-content > div > header > h1 ` |

## Scope and verification

The audit findings remain open for the later work packages. WP0 is report-only. The three verification commands were run locally with the existing smoke fixtures. Live database and production behavior were outside this check.
