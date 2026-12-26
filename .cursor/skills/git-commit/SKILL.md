---
name: git-commit
description: Keeps GitHub updated for this project. Use when committing, staging, pushing, checking git status, connecting the repo, or when any finished change should be saved and published to GitHub.
---

# GitHub sync

This skill owns every git save and every GitHub update in the project root `espgisrael`. The site name is **דוח הדרכה**. The remote is `origin` at `https://github.com/barak2rozenfeld/ecpgIsrael.git`, branch `master`.

## Job

Keep GitHub current. After every local update, run release checks, bump the site version, write the version notes in `CHANGELOG.md`, commit locally, tag the version, and push to `origin/master` so Vercel can deploy the same code.

## When to run

Run this skill after every local update, and whenever the user asks to save, commit, push, or connect git.

Do not publish until `.cursor/skills/release-check/SKILL.md` has passed.

## Never commit or push

- `.env.local` and any other `.env*` file except `.env.local.example`
- Passwords, API keys, service-role keys, Paddle secrets, webhook secrets
- `node_modules`, `.next`, and other generated folders already covered by `.gitignore`
- Temporary login files such as `.admin-login.tmp`

If a secret would be staged, stop and leave it unstaged. Do not push.

## Sync steps

1. Confirm release checks passed. Fill `qa/testers/16-github.md`.
2. Run `git status`, `git diff`, and `git log -5 --oneline`.
3. Review staged and unstaged files. Keep secrets out.
4. Bump `site.version` in `src/lib/site.ts` and the version in `package.json`, unless this commit is only publishing a version bump that is already in those files.
5. Add the new version at the top of `CHANGELOG.md`, with the date and what changed. Keep older entries.
6. Stage only the relevant files.
7. Commit with a 1-2 sentence message that says why the change exists.
8. Push `master` to `origin`.
9. Create an annotated tag `v` plus the site version, for example `v1.11.1`, on that commit. Do not move or delete a tag that was already published.
10. Push the tag to `origin`.
11. Create a GitHub Release for that tag, with the same notes as the `CHANGELOG.md` entry.
12. Run `git status` again and confirm the branch matches `origin/master`. Confirm the tag is on GitHub.

On Windows PowerShell, pass the message with a here-string:

```powershell
git commit -m @"
Save the finished site work and publish it to GitHub.

"@
git push origin master
git tag -a v1.11.1 -m "Release 1.11.1"
git push origin v1.11.1
```

## Safety

- Do not change git config.
- Do not skip hooks.
- Do not force-push.
- Do not amend unless the user asked and the last commit is yours and unpushed.
- If a hook rejects the commit, fix the problem and create a new commit.
- If push is rejected, fetch, inspect, and report. Do not overwrite remote history.
