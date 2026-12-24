---
name: release-check
description: Runs the pre-publish checks for this site, then requires a version bump, GitHub push, live footer check, and a final test report table. Use before every commit or publish, and when the user asks to verify, לבדוק, or לוודא שהכול תקין.
---

# Release check

Run this before every GitHub publish.

## Steps

1. Read `TESTING.md`.
2. Run `npm run lint`.
3. Run `npm run build` when code, config, dependency, or version files changed.
4. Run the matching specialists:
   - copy or direction: `hebrew-rtl`
   - screens: `ux-ui-rtl`
   - access, API, admin, billing: `security` and `role-qa`
   - `/manage`, coupons, orgs: `admin-qa`
   - prices, checkout, coupons: `paddle`
5. Check guest redirects even when the change looks small.
6. If a blocking check fails, fix and run the checks again. Do not publish.
7. Bump `site.version` and `package.json` together.
8. Publish with `.cursor/skills/git-commit/SKILL.md`.
9. After deploy, open `https://ecpgisrael.space` and confirm the footer version.
10. End the session with the agent work table and the test report table from `TESTING.md`.

## Blocking failures

- lint or build failed
- a forbidden role can see or change private data
- secrets would be committed
- Hebrew page lost RTL
- live footer did not move to the new version after deploy wait

If the live deploy is still building, wait and check again. If it still shows the old version, mark `גרסה ופרסום` as `לא מתאים`.
