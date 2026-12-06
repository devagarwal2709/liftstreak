# Responsive layout audit

Run from the project root with npm dependencies installed. Build the current checkout first with `npm run build`. The walkthrough serves the production bundle locally, using sample API responses, an isolated browser profile and a fixed date. The component gallery and detector self-test run against a separate Vite development server. The audit never needs Neon credentials.

| Command | Coverage |
|---|---|
| `npm run audit` | 23 core states at 375, 768 and 1440 pixels |
| `npm run audit:full` | 114 walkthrough states plus the component gallery at 320, 375, 768, 1024 and 1440 pixels |
| `npm run audit:stress` | The core states at 375 and 1440 pixels with increased text spacing and longer labels, tested separately |

On Windows the runner can use installed Chrome. On Linux or macOS install the Playwright browser with `npx playwright install chromium`; CI runners can use `npx playwright install --with-deps chromium`. Set AUDIT_CHROME to use a specific Chrome executable.

Each invocation creates a fresh directory under e2e/audit/report. Open report.md for findings by screen, or report.json for the rectangles, CSS selectors and machine-readable results. A JPEG beside each scenario result highlights detected elements. The report checks coverage and the presence of the matching screenshots. Errors intentionally produce a nonzero exit code; baseline findings need review before changing a page. Identical findings at several widths count as separate observations.

The scenarios replay the December 5 walkthrough. Loading, failed login, rejected requests and offline recovery deliberately exercise failure paths, so inspect network and console messages in context. The geometry checks sample top, middle and bottom scroll positions. Results depend on the browser and installed or available fonts. The full matrix includes responsive versions of the same walkthrough interaction; a mobile-only control can disappear on desktop.
