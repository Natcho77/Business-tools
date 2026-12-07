# Business Tools

**Small tools. Clearer decisions.**

An early-stage, open-source workspace for everyday calculations used by independent professionals and small businesses. No accounts, no required backend, and transparent formulas rather than black-box results.

## Available tools

| Tool | Purpose |
| --- | --- |
| Profit & margin | Calculate profit, gross margin and markup from cost and selling price. |
| VAT calculator | Convert between net and gross amounts using a user-supplied rate. |
| Currency converter | Estimate a conversion using a manual exchange rate and percentage fee. |
| Compound growth | Model constant effective annual returns with monthly contributions; export yearly projections as CSV. |

Each tool includes formula notes, input validation, example values, and a copy-results action. The application uses no analytics, remote fonts, rate API or persistent storage. Calculation inputs stay in memory during the session; opening external links or copying/exporting results is a user action.

## Run locally

Requires Node.js 22.12+ and npm. Clone the repository, then:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. After the lockfile has been generated and committed, use `npm ci` for reproducible installations.

## Quality checks

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

The same calculation test cases can also run directly under Node 22 without installed dependencies: `node --experimental-strip-types --test tests/offline.mjs`.

## Design and scope

TypeScript, Vite and Vitest; plain DOM and CSS, no runtime framework. The pure calculation layer is separate from the interface. See [architecture](docs/ARCHITECTURE.md) and [roadmap](ROADMAP.md).

Results are illustrative. Rates are user supplied; growth scenarios are not forecasts. The project uses JavaScript floating-point arithmetic and is not an accounting or tax-compliance system.

## Contributing

Focused bug reports, formula reviews, accessibility feedback and test improvements are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Report vulnerabilities through the process in [SECURITY.md](SECURITY.md).

## License

See the repository's [LICENSE](LICENSE) file.
