---
name: release-check
description: Runs the pre-publish checks for this site, then requires a version bump, GitHub push, live footer check, and a final test report table. Use before every commit or publish, and when the user asks to verify, לבדוק, or לוודא שהכול תקין.
---

# Release check

Run this before every GitHub publish.

## Steps

1. Read `TESTING.md` and `qa/00-test-manager.md`.
2. Let the test manager assign testers. Each tester fills the checklist in `qa/testers/`.
3. Run `npm run lint`.
4. Run `npm run build` when code, config, dependency, or version files changed.
5. Run the matching specialists:
   - copy or direction: `hebrew-rtl`
   - screens: `ux-ui-rtl` and `qa/testers/14-accessibility.md`
   - access, API, admin, billing: `security` and `role-qa`
   - `/manage`, coupons, orgs: `admin-qa`
   - prices, checkout, coupons: `paddle`
   - Hili, `HILI.md`, transcription, or the AI provider key: `hili-qa`
   - every version: `marketing-qa` and `legal-qa`, then send findings to the responsible agents and recheck
   - a price change: marketing confirms the site and Paddle were both updated where relevant, and approves that match in the checklist
   - legal pages, `LEGAL.md`, billing, account deletion, org report access, or Hili data: `legal-qa`
6. Check guest redirects even when the change looks small. Fill `qa/testers/15-release.md`. Fill `qa/testers/18-marketing.md`. Fill `qa/testers/19-legal.md`.
7. If a blocking check fails, fix and run the checks again. Do not publish.
8. Bump `site.version` and `package.json` together.
9. Add the new version notes at the top of `CHANGELOG.md`.
10. Publish with `.cursor/skills/git-commit/SKILL.md`, including the version tag and GitHub Release.
11. After deploy, open `https://ecpgisrael.space` and confirm the footer version.
12. End the session with the agent work table and the test report table from `TESTING.md`.

## Blocking failures

- lint or build failed
- a forbidden role can see or change private data
- secrets would be committed
- Hebrew page lost RTL
- a public page claims a capability the product does not have, or a public price differs from `PLANS.md`
- a legal page is missing, omits a required disclosure, or describes a capability the product does not have
- a price change updated the site without Paddle, or Paddle without the site, for a paid plan where that update is relevant
- live footer did not move to the new version after deploy wait

If the live deploy is still building, wait and check again. If it still shows the old version, mark `גרסה ופרסום` as `לא מתאים`.
