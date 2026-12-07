# Architecture

`index.html` provides the accessible page shell. `src/main.ts` defines the tool registry, input rendering, in-memory drafts, validation feedback and user-triggered exports. `src/style.css` defines the responsive layout. `src/calculators/finance.ts` exports pure functions with no DOM, network or storage dependencies. `tests/cases.mjs` defines shared assertions used by Vitest and the optional dependency-free Node runner.

## Calculation contract

Amounts are finite nonnegative numbers unless explicitly signed (the growth rate may be negative). Margin and markup are returned as null when their denominator is zero. Growth uses an effective annual rate converted to a monthly factor and end-of-month deposits; durations are integral years, 0–100. The currency converter uses a manually supplied rate, not live data. Tax calculations use user-entered rates, with rounding only for display. Floating-point arithmetic is not suitable for legally binding invoice rounding.

## Data flow

Inputs → native form constraints → numeric parsing → pure calculation function → result rendering. Inputs are held in memory only. Growth CSV uses a locally created Blob. Clipboard access is explicitly triggered by the user. No application-initiated network requests for calculation data.

## Deployment

Vite produces a static `dist/` folder with relative asset paths. GitHub Pages can serve it without a backend. The manual deployment workflow runs tests and build before publishing. CI uses a lockfile; generate and commit it on the first installation.
