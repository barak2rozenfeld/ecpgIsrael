---
name: admin-qa
description: Runs organized admin tests for /manage, coupons, organizations, and admin APIs. Use when changing admin screens, coupons, orgs, ADMIN_EMAIL, or when the user mentions מנהל, ניהול, קופון, or ארגון.
---

# Admin tests

Follow `qa/testers/12-admin.md`, the admin section in `TESTING.md`, and `ADMIN.md`. Site-admin identity checks are in `qa/testers/07-site-admin.md`.

## Always

1. Guest opening `/manage` is sent to login.
2. Signed-in non-admin is sent to `/home`.
3. `/api/admin/overview`, `/api/admin/coupons`, and `/api/admin/orgs` return 403 without admin.
4. Admin pages stay `noindex`.

## With an admin account

1. Overview shows users, recent signups, and deletions.
2. Coupon create, disable, and limits work.
3. Org create, seat limit, invite, close, and reopen work.
4. A closed org cannot open reports.

If no admin account is available, mark live admin actions `לא נבדק` and still run the deny checks.

A non-admin who can open admin data is blocking. Then run `.cursor/skills/release-check/SKILL.md`.
