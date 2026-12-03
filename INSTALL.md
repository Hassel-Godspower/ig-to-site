# Business OS → gòke (Phase 2 core) — Install

## What this package is

Adapted Business OS V3 **core** for the real gòke repo:

- Does **not** require Supabase Auth for owners (uses existing dashboard email tokens)
- Links workspace `goke_site_id` → `jobs.id`
- CRM: contacts, leads, tasks
- Provision + enquiry ingestion hooks
- Service-role APIs with explicit membership checks

## 1. Database

In Supabase SQL editor, run:

```
supabase/migrations/bos_0001_goke_adapted.sql
```

## 2. Copy files into repo root

```
lib/businessOs/types.ts
lib/businessOs/capabilities.ts
lib/businessOs/industry.ts
lib/businessOs/tenancy.ts
lib/businessOs/provision.ts
lib/businessOs/crm.ts
lib/businessOs/wire-hooks.ts
lib/businessOs/index.ts
app/api/business/workspace/route.ts
app/api/business/crm/contacts/route.ts
app/api/business/crm/leads/route.ts
app/api/business/crm/tasks/route.ts
```

## 3. Wire provision when owner email is known

In `lib/completePaidJob.ts` (or checkout verify), after `updateJob` sets email:

```ts
import { onJobOwnerKnown } from "@/lib/businessOs/wire-hooks";

// after job email is persisted:
await onJobOwnerKnown({
  jobId: job.id,
  email: job.email!,
  name: job.customerName || job.username || "Business",
  niche: /* if you store niche on job / meta */,
});
```

## 4. Optional: public enquiry API

Create `app/api/site/[jobId]/enquiry/route.ts` that calls `onPublicEnquiry`.

## 5. Dashboard link

In `/api/dashboard/sites`, add:

```ts
businessOsUrl: `/business/${j.id}?access=${accessQ}`,
// or API-only until UI exists:
hasBusinessOs: true,
```

Minimal UI can call:

- `GET /api/business/workspace?access=&jobId=`
- `GET /api/business/crm/leads?access=&jobId=`

## 6. Verify isolation

1. Provision workspace for site A (email A)
2. Create a lead with token A
3. Request leads with token B → 403
4. Confirm site generation still works without Business OS tables (generation must not depend on BOS)

## Not in Phase 2

- Full dashboard shell UI from V3 (can copy components later under `/business`)
- Automation worker + provider adapters
- Industry-specific UIs beyond module flags
