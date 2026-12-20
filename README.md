# Receipt Scanner 3.0

A React + JavaScript receipt organizer with a Rust/WebAssembly calculation core. The intended everyday workflow has only two inputs: upload a receipt image or search a store name.

## User workflow
- **Upload receipt:** choose or take a receipt photo. Tesseract.js performs OCR in the browser and automatically attempts to detect merchant, date, total, tax and a broad category.
- **Search store:** type a store name to find matching saved merchants or open that name in Google Maps.
- There are no required manual merchant, date, category, subtotal or tax forms. If OCR cannot read a total, the app saves the scan and clearly flags the result rather than inventing a value.

## Other included features
- Local receipt storage in the browser.
- Receipt list search and delete.
- Spending totals and category breakdown.
- CSV export and JSON backup/restore.
- Rust/WebAssembly calculation helpers with Rust unit tests.

## Technology
- React 19 + Vite.
- JavaScript browser logic and Tesseract.js OCR.
- Rust compiled to WebAssembly using wasm-pack.
- Finny AI chat powered by OpenRouter through a server-side Vercel Function.
- GitHub Actions publishes compiled assets to the `cdn` branch.
- jsDelivr serves compiled JavaScript, CSS and WebAssembly.
- GitHub Pages serves the HTML launcher; jsDelivr is an asset CDN and does not serve HTML as a runnable website.

## Build
Requires Node.js 22, Rust stable, the `wasm32-unknown-unknown` target and wasm-pack.

```sh
npm install
cargo test --manifest-path rust-core/Cargo.toml
npm run build
```

## Deployment
The `cdn-build.yml` workflow builds and publishes `dist/` to the `cdn` branch. The `pages-launcher.yml` workflow deploys the generated HTML launcher to GitHub Pages. GitHub Pages must be enabled with GitHub Actions as its source.

## Accuracy and privacy
OCR runs in the browser, and receipt data is stored in that browser's local storage. OCR can misread totals, dates or merchants; the app flags missing totals and should not be treated as a financial record without checking the original receipt. The current implementation does not provide cloud synchronization, server-side AI recognition, or guaranteed full legacy feature parity.


## Finny AI setup
Finny can answer questions about saved receipt summaries (merchant, date, category and calculated total). It does not connect to bank accounts or verify transactions, and repeated store visits are not proof of a subscription.

Configure these environment variables in the Vercel project settings:
- `OPENROUTER_API_KEY` — a newly created, private OpenRouter API key. Never commit this value or expose it in client-side code.
- `OPENROUTER_MODEL` — optional; defaults to `openrouter/auto`.
- `APP_URL` — optional public deployment URL for provider attribution.

The chat endpoint is `/api/finance-chat`. It returns a setup message until the server-side key is configured. Receipt summaries are sent to OpenRouter only when the user sends a message to Finny.
