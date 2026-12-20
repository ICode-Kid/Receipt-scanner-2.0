# Connected accounts and card architecture

## Release 1: read-only transaction aggregation

This app does not issue a payment card, hold funds, initiate purchases, or move money. Users continue to pay with their existing bank-issued card through their bank's payment rails. Receipt Scanner may display eligible, user-authorized account and transaction data after a production provider integration is approved.

### Planned flow
1. An authenticated user chooses **Connect account**.
2. The backend creates a short-lived provider Link session. The browser only receives that short-lived Link token.
3. The user authenticates directly in the provider-hosted flow and chooses the institution/accounts and permissions to share.
4. The provider returns a one-time public token to the app.
5. The backend exchanges it and stores the long-lived access token in an encrypted server-side secret store. Never place it in localStorage, browser bundles, logs, analytics, or client responses.
6. The backend fetches transactions and balances permitted by the provider, normalizes them, and returns only the minimum fields needed by the UI.
7. Verified webhooks trigger incremental transaction sync. Verify webhook signatures and make sync idempotent.
8. Users can disconnect. The backend revokes/removes provider access, deletes stored tokens and associated cached data according to a documented retention policy.

### Security boundaries
- Never ask users to enter bank passwords, card PAN, CVV/CVC, PIN, or one-time passcodes into Receipt Scanner.
- Do not store full card numbers or sensitive authentication data. Display provider-supplied institution/account labels and masked last-four only where permitted.
- Keep provider secrets and access tokens server-side, encrypted at rest, access-controlled, and redacted from logs.
- Require authenticated user sessions, per-user authorization checks, CSRF/origin protections as appropriate, rate limits, webhook signature verification, audit logs, and a deletion/disconnect path.
- Keep imported bank transactions distinct from receipt scans. Show source and pending/posted status; deduplicate carefully and never silently overwrite user corrections.
- Do not infer an account balance from receipts. If balances are unavailable or stale, show that clearly.
- Do not initiate ACH/card payments, transfers, card freezes, or other money movement in this first release.

## Minor and launch requirements
Live financial-account linking stays disabled in this repository until a provider confirms the product and account type are eligible, the required parent/guardian involvement and consent flow is established, privacy disclosures and retention controls are reviewed, and a qualified security/legal review approves launch. Never bypass provider age, identity, or institution requirements.

## Future payment features
A card that can spend is a separate regulated issuing/payment product. It would require a suitable sponsor/issuing partner, program approvals, identity and eligibility checks, dispute/fraud operations, card-network certification, PCI scope assessment, and compliance review. Do not build card issuance or payment initiation into this read-only aggregation release.

## Current implementation
- The Cards screen is a design/architecture placeholder.
- `POST /api/banking/link-token` deliberately returns 503 and does not create a provider token.
- No card details or bank credentials are collected.
- The existing receipt, budget, subscription, goal, and AI features remain separate from bank-sourced data.
