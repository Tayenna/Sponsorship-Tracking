# Firestore Security Specification — TV Sponsorship & Commitment Tracker

## Phase 0: Data Invariants & Access Model

### Collections & Ownership
1. **`users/{userId}`**
   - Private user profile and one-time sample-seeding sentinel (`seededSampleData`).
   - `get`: Owner (`request.auth.uid == userId`) or Admin (`isAdmin()`).
   - `list`: Admin only.
   - `create`: Verified signed-in owner creating their own document with `role == 'custodian'` (or Admin).
   - `update`: Owner can update `displayName`, `photoURL`, `seededSampleData`, `updatedAt`; `uid`, `email`, `role`, and `createdAt` are immutable for non-admins.
   - `delete`: Admin only.

2. **`memos/{memoId}`**
   - Sponsorship memo header records owned by `ownerId == request.auth.uid`.
   - `get`: Owner or Admin.
   - `list`: Authenticated user querying `resource.data.ownerId == request.auth.uid` or Admin.
   - `create`: Verified signed-in user where `request.resource.data.ownerId == request.auth.uid`, valid ID/schema, server timestamps (`request.time`).
   - `update`: Owner or Admin; `id`, `ownerId`, and `createdAt` are immutable; `updatedAt == request.time`.
   - `delete`: Owner or Admin.

3. **`tvBenefits/{benefitId}`**
   - Normalized TV benefit line items linked by `memoId` and `ownerId`.
   - `get`: Owner or Admin.
   - `list`: Authenticated user querying `resource.data.ownerId == request.auth.uid` or Admin.
   - `create`: Verified signed-in owner; **Master Gate** requires parent `memos/$(memoId)` to exist and be owned by `request.auth.uid`; `unitsCompleted <= unitsTotal`; valid `status` enum.
   - `update`: Owner or Admin; `id`, `ownerId`, `memoId`, and `createdAt` immutable; parent memo ownership verified.
   - `delete`: Owner or Admin.

4. **`productionItems/{prodId}`**
   - Normalized `Property: TV` production cost line items linked by `memoId` and `ownerId`.
   - `get`: Owner or Admin.
   - `list`: Authenticated user querying `resource.data.ownerId == request.auth.uid` or Admin.
   - `create`: Verified signed-in owner; **Master Gate** requires parent `memos/$(memoId)` to exist and be owned by `request.auth.uid`.
   - `update`: Owner or Admin; `id`, `ownerId`, `memoId`, and `createdAt` immutable; parent memo ownership verified.
   - `delete`: Owner or Admin.

5. **`memos/{memoId}/activityLogs/{logId}`**
   - Execution & audit log subcollection under each memo.
   - `get`: Parent memo owner (`isMemoOwner(memoId)`) or Admin.
   - `list`: Authenticated user querying `resource.data.ownerId == request.auth.uid` or Admin.
   - `create`: Verified signed-in owner; **Master Gate** requires parent `memos/$(memoId)` to exist and be owned by `request.auth.uid`.
   - `update`: Disallowed for non-admins (append-only audit history; Admins may moderate if needed).
   - `delete`: Parent memo owner (for cascading memo deletion) or Admin.

---

## Dirty Dozen Test Matrix (Must Reject)

1. Unauthenticated read (`get`/`list`) on `memos`, `tvBenefits`, `productionItems`, `activityLogs`, or `users`.
2. Unverified email account (`email_verified == false`) attempting `create`/`update`/`delete`.
3. Cross-user read (`User B` reading `User A`'s memo, benefit, production item, log, or profile).
4. Cross-user query (`list` without `ownerId == request.auth.uid` filter).
5. Privilege escalation: User creating `users/{uid}` with `role: "admin"`, or updating `role` from `"custodian"` to `"admin"`.
6. Owner hijacking: User A creating a memo with `ownerId: "user_b"`, or mutating `ownerId` on `update`.
7. Parent spoofing: Creating a `tvBenefit`, `productionItem`, or `activityLog` pointing to a non-existent `memoId` or another user's `memoId`.
8. Backdated/spoofed `createdAt` or `updatedAt` timestamps (not equal to `request.time`).
9. Invalid status enum (e.g. `status: "Approved"` instead of `"Not Aired" | "In Progress" | "Completed"`).
10. Negative financials or invalid unit counts (`tvInvestment: -100`, `unitsCompleted > unitsTotal`, `unitsTotal: 0`).
11. Oversized strings / unbounded payload injection (`notes.size() > 1000`, `deliverable.size() > 500`, unexpected extra fields).
12. Invalid document ID format (e.g. path traversal or special characters violating `^[a-zA-Z0-9_-]+$`).
