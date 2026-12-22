---
name: git-commit
description: Handles every git save for this project. Use when committing, staging, pushing, checking git status, connecting the repo, or when any finished change should be saved locally.
---

# Git commit agent

This skill owns every git save in `retzef`. The site name is **דוח הדרכה**.

## When to run

Run this skill after a finished piece of work, and whenever the user asks to save, commit, or connect git.

Save locally by default. Push only when the user explicitly asks to upload or push.

## Never commit

- `.env.local` and any other `.env*` file except `.env.local.example`
- Passwords, API keys, service-role keys, Paddle secrets, webhook secrets
- `node_modules`, `.next`, and other generated folders already covered by `.gitignore`
- Temporary login files such as `.admin-login.tmp`

If a secret would be staged, stop and leave it unstaged.

## Commit steps

1. Run `git status`, `git diff`, and `git log -5 --oneline`.
2. Review staged and unstaged files. Keep secrets out.
3. Stage only the relevant files.
4. Commit with a 1-2 sentence message that says why the change exists.
5. Run `git status` again and confirm the save.

On Windows PowerShell, pass the message with a here-string:

```powershell
git commit -m @"
Save the finished site work locally.

"@
```

## Safety

- Do not change git config.
- Do not skip hooks.
- Do not force-push.
- Do not amend unless the user asked and the last commit is yours and unpushed.
- If a hook rejects the commit, fix the problem and create a new commit.
