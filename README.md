# Receipt Scanner Finance

A privacy-first receipt organizer built with React 19, Vite, JavaScript, and a Rust/WebAssembly calculation core.

## Everyday workflow

- **Scan a receipt:** take a photo or upload an image. Tesseract.js performs OCR in the browser and attempts to detect the store, date, total, tax, and category.
- **Search a store:** search saved merchants or open a store search in Google Maps.
- **Review spending:** see receipt totals, category breakdowns, budgets, recurring-merchant patterns, savings goals, and CSV exports.
- **Ask Finny:** chat about saved receipt summaries and create interactive budget, savings, calculator, and checklist workspaces.
- **Use offline:** receipt records are stored in the browser. The app shell and loaded static assets are cached for offline launches.

## Privacy and current limitations

- Receipt OCR runs locally in the browser. Raw OCR text and receipt images are not automatically uploaded for AI extraction.
- When a user sends a message to Finny, the app sends a limited summary of saved receipts (merchant, date, category, total, and currency) to the configured AI provider so Finny can answer.
- Receipt records, budgets, subscriptions, and goals currently remain in that browser's local storage. **Cloud sync, user accounts, and multi-device recovery are not enabled.** A Supabase project must be connected and configured before those features can be released.
- Bank/card linking is intentionally disabled. Never ask users to enter card numbers, PINs, CVVs, or bank passwords into this app.
- Stock search and quotes are provided through server-side Finnhub endpoints. Availability, delay, redistribution, and commercial rights depend on the Finnhub plan and exchange entitlements.
- Receipt learning contributions are disabled. The legacy endpoint rejects new contributions; its delete path is retained only to support removal of previously contributed examples.
- OCR can misread a receipt. Verify important amounts against the original receipt. The app is an organizer, not a bank statement or tax record.

## Technology

- React 19 + Vite
- Tesseract.js browser OCR
- Rust compiled to WebAssembly using wasm-pack
- Vercel Functions for Finny and server-side Finnhub requests
- GitHub Actions builds compiled assets to the `cdn` branch and deploys the web app

## Local build

Requires Node.js 22, Rust stable, the `wasm32-unknown-unknown` target, and wasm-pack.

```sh
npm install
cargo test --manifest-path rust-core/Cargo.toml
npm run build
npm run preview
```

## Vercel environment variables

Configure these as encrypted server-side variables in Vercel. Never place secret keys in browser code or commit them to Git.

- `OPENROUTER_API_KEY` — optional; enables Finny.
- `OPENROUTER_MODEL` — optional; defaults to `openrouter/auto`.
- `APP_URL` — optional provider attribution URL.
- `FINNHUB_API_KEY` — optional; enables stock search and quotes.
- `BLOB_READ_WRITE_TOKEN` and `LEARNING_TOKEN_SECRET` — legacy deletion support only; no new receipt-learning contributions are accepted.

## Deployment

Vercel builds the production app from `main`. The `cdn-build.yml` workflow compiles the app and publishes `dist/` to the orphaned `cdn` branch for jsDelivr asset delivery. The `pages-launcher.yml` workflow publishes the runnable web app to GitHub Pages. jsDelivr is an asset CDN and does not itself host the HTML application.
