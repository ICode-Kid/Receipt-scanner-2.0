# Receipt Scanner 3.0 migration

This branch contains the React + JavaScript + Rust/WebAssembly migration in progress. The original app is preserved at `legacy/index.html`.

## Stack
- React 19 + Vite for the browser interface.
- JavaScript for browser interactions, local persistence, receipt lists, export and map links.
- Rust compiled to WebAssembly for shared financial calculations and numeric validation.
- GitHub Actions builds the app and publishes the compiled `dist/` output to the `cdn` branch.
- jsDelivr serves the built JavaScript, CSS and WebAssembly assets from that branch.

## Build
Install Node.js 22, Rust, the `wasm32-unknown-unknown` target and wasm-pack, then run:

```sh
npm install
cargo test --manifest-path rust-core/Cargo.toml
npm run build
```

## CDN note
jsDelivr is an asset CDN, not an HTML website host. The build is configured to load compiled assets from:

`https://cdn.jsdelivr.net/gh/ICode-Kid/Receipt-scanner-2.0@cdn/`

A small HTML document must still be served by a browser-compatible static host to mount the React app. Opening the CDN's `index.html` directly displays source text because jsDelivr serves HTML as a plain file.

## Migration status
The React interface currently includes manual receipt entry, local browser storage, search, CSV export, store spending summaries and Google Maps search links. Rust WebAssembly provides receipt total, tax-rate and amount-validation helpers.

Receipt photo OCR, AI spending analysis, remote store search, detailed map pins, settings, recurring charges, and the full legacy feature set still need to be migrated and connected to a secure backend. Do not put model API keys in client-side CDN files.