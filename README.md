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


## Private OCR learning backend

The app includes a Vercel Function at `/api/learning-examples` backed by a **private Vercel Blob store**. No separate Postgres database is required.

- Receipt images are never uploaded to the learning store; OCR runs in the browser.
- Each contribution requires an explicit per-receipt confirmation, permission to share the receipt, and parent/guardian approval.
- The server stores only filtered receipt-summary text and aggregate fields. It deliberately excludes product/item lines and filters common contact, address, payment-number, and sensitive-provider details.
- Every example is private and marked `unreviewed`. It is a review/evaluation queue, not automatic model training. A separate review and training/evaluation pipeline is required before any example is used to tune a model.
- Deleting a receipt also requests deletion of its contributed example. The owner token stays on that device; clearing browser storage means the device can no longer request deletion using that token.
- Do not contribute receipts containing someone else's information or sensitive purchases. Do not upload receipts without permission.

### Vercel setup

The private Blob store `receipt-scanner-learning` is connected to this project. Vercel injects `BLOB_READ_WRITE_TOKEN` into the server environment. `LEARNING_TOKEN_SECRET` is also configured as an encrypted server-only variable.

The learning endpoint remains unavailable until a new deployment picks up the Blob connection and the latest code. Keep all storage and AI keys out of frontend JavaScript and GitHub.


The app includes a Vercel Function at `/api/learning-examples` and a Neon Postgres table defined in `db/schema.sql`.

- Receipt images are never sent to the learning endpoint; OCR still runs in the browser.
- A separate confirmation is required for each receipt. The prompt requires parent/guardian approval and permission to share the receipt.
- The server removes common contact, address, loyalty and payment-number patterns, stores only the filtered OCR text and extracted fields, and labels each example `unreviewed`.
- Examples are a review/evaluation queue, not automatic model training. A human review and a separately managed training/evaluation pipeline are still required before any example is used to train or tune a model.
- A random owner token is kept on the device so the app can request deletion of that user's submitted example when its receipt is deleted. Clearing browser storage also removes the token, so keep a private backup if you need to manage those contributions later.
- Do not submit receipts containing someone else's information unless you have permission. Do not upload sensitive receipts.

### Backend setup required

1. Install a Neon Postgres database through the Vercel Marketplace and connect it to this project.
2. Ensure Vercel provides `DATABASE_URL` to Production, Preview and Development.
3. Add `LEARNING_TOKEN_SECRET` as an encrypted Vercel environment variable (a random secret of at least 32 bytes). Never put it in frontend code or commit its value.
4. Redeploy the project so the Function receives the new variables.

Until Neon and the environment variables are connected, receipts remain local and the learning endpoint returns a setup-unavailable response. This repo does not silently collect receipt data.
