# Receipt Scanner

A single-file receipt scanner and expense tracker (`index.html`).

- Scan or upload receipts and extract merchant, items, tax and total
- Automatic tax detection and checks
- Store directory with hours, location and more
- Nearby stores, map and Google Maps search
- Monthly insights, budget, recurring charges and overpay alerts
- CSV export and JSON backup

Data is stored in the browser (localStorage).

Note: scanning and web lookups use Claude features that only work when the page runs as a Claude artifact. To run it elsewhere, replace the `claude.use('sample')` calls with your own backend that calls a vision model. Never put API keys in the page.
