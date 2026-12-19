# Phase 0 — how to put this in the repo

## Option A (recommended): apply the full patch

From the **repo root** (same tree as `package.json`):

```bash
git apply goke-phase0-hardening.patch
# or if you keep the patch outside the repo:
git apply /path/to/goke-phase0-hardening.patch
```

That updates **modified** files and adds **new** files in one step.

Then:

```bash
npm install --no-audit --no-fund
# commit the updated package-lock.json once vitest is in the lockfile
npm run typecheck
npm test
npm run build
```

CI currently uses `npm install`; after you commit the lockfile, switch the workflow line to `npm ci`.

## Option B: copy new files only, then patch the rest

1. Copy these into the repo (paths relative to root):

```
.github/workflows/ci.yml
lib/adminSession.ts
lib/safeEqual.ts
lib/rateLimit.ts
lib/commerceOrderPricing.ts
lib/siteHeaders.ts
vitest.config.ts
tests/adminSession.test.ts
tests/commerceOrderPricing.test.ts
tests/paymentBinding.test.ts
tests/rateLimit.test.ts
tests/siteHeaders.test.ts
tests/templateLiterals.test.ts
```

2. Still apply the **same patch** (or manually edit) for the **modified** files listed below. Copying only the new files is not enough.

## Modified files (must be updated — use the patch)

- app/api/admin/jobs/route.ts
- app/api/admin/login/route.ts
- app/api/admin/visitors/route.ts
- app/api/business/automation/worker/route.ts
- app/api/business/enterprise/activate/route.ts
- app/api/business/enterprise/webhooks/paystack/route.ts
- app/api/checkout/route.ts
- app/api/commerce/public/[jobId]/orders/route.ts
- app/api/deploy/route.ts
- app/api/site/[jobId]/[...path]/route.ts
- app/api/site/[jobId]/edit-token/route.ts
- lib/businessOs/enterprise/checkout.ts
- lib/completePaidJob.ts
- lib/jobStore.ts
- lib/paystack.ts
- lib/premiumShell.ts
- lib/siteBlocks.ts
- middleware.ts
- package.json

## Env

Optional but recommended:

```
ADMIN_SESSION_SECRET=<long random string>
```

If unset, admin session HMAC falls back to `ADMIN_PASSWORD` (cookie never stores the password itself).

## What Phase 0 covers

1. Fix mangled template literals in generators
2. Checkout only for draft/pending_payment
3. Edit-token restricted for published jobs
4. Commerce prices from server catalogue
5. Signed admin session + rate limit + timing-safe compare
6. Automation worker fail-closed; secret from header only
7. Enterprise Paystack webhook timing-safe + re-verify
8. completePaidJob deploy claim / idempotency
9. CSP on /api/site/* HTML/SVG
10. CI + Vitest suite
