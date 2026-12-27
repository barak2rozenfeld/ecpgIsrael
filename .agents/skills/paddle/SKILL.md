---
name: paddle
description: Connects to Paddle and keeps sandbox and live catalogs aligned with the דוח הדרכה site. Use when prices, plans, coupons, checkout, Paddle IDs, domains, or billing settings change, or when the user mentions Paddle, מחיר, מסלול, קופון, קופה, sandbox, or סביבת בדיקה.
---

# Paddle agent

This skill owns every Paddle connection and every Paddle update for **דוח הדרכה**. The app lives in the project root.

Sandbox and live are separate Paddle accounts. Never mix their price IDs, tokens, or catalogs.

## Job

Keep each Paddle environment matched to the matching site catalog. When a plan, price, coupon, checkout flow, or domain changes, update the correct environment, then write any new Paddle IDs back into the site.

A price change must include the site changes and the Paddle changes, where relevant. After that work, the marketing tester checks the match and approves it in `qa/testers/18-marketing.md`.

## When to run

Run this skill whenever work touches:

- `src/lib/tiers.ts`, `PLANS.md`, `src/lib/coupons.ts`, `src/lib/paddle.ts`
- checkout, pricing, pay, or coupon UI
- Paddle products, prices, discounts, client tokens, webhooks, or checkout domains
- a user request about Paddle, billing, מחיר, מסלול, קופון, קופה, sandbox, or סביבת בדיקה

## Local secrets file

The local secrets file is `.env.local` in the project root.

- Load it only through `node .cursor/skills/paddle/scripts/paddle-local.mjs status`.
- Never open `.env.local` with the Read tool.
- Never print, paste, log, commit, or repeat a secret value.
- Report only whether a key is `set` or `empty`, and whether a client token prefix is `live_` or `test_`.

Paddle keys in that file:

- `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` — live token, must start with `live_`
- `NEXT_PUBLIC_PADDLE_SANDBOX_CLIENT_TOKEN` — sandbox token, must start with `test_`
- `NEXT_PUBLIC_PADDLE_ENV` — `sandbox` or `production`
- `PADDLE_ENV`
- `PADDLE_API_KEY` — live server key
- `PADDLE_SANDBOX_API_KEY` — sandbox server key
- `PADDLE_WEBHOOK_SECRET`
- `PADDLE_SANDBOX_WEBHOOK_SECRET`

## Connect

Pick the environment first.

**Sandbox**

1. Local API: `node .cursor/skills/paddle/scripts/paddle-local.mjs api --sandbox METHOD /path`
2. Sandbox MCP (`user-paddle-sandbox`) if it is connected
3. Paddle docs MCP (`user-paddle-docs`) for API questions

**Live**

1. Paddle live MCP (`user-paddle-live`): `search`, then `execute`
2. Local API only if `PADDLE_API_KEY` is set
3. Paddle docs MCP for API questions

Always `search` before live `execute`. Amounts are in the lowest denomination: `$10` is `"1000"` USD, `₪29` is `"2900"` ILS.

## Site catalogs

Read these before any Paddle write:

- `src/lib/paddle.ts` — environment and which client token is used
- `src/lib/tiers.ts` — `liveTiers` and `sandboxTiers`
- `PLANS.md`
- `src/components/Pricing.tsx`, `src/components/CheckoutPanel.tsx`, `src/app/api/checkout/route.ts`, `src/app/welcome/page.tsx`

### Live catalog

The public site uses this catalog when `NEXT_PUBLIC_PADDLE_ENV` is `production`.

| Site plan | Paddle product | Price | Amount |
| --- | --- | --- | --- |
| בסיסי | `pro_01mafmrq69vkbvh0ykn70fcwy6` | `pri_01mafmrqrje4dhx9kxegaf3tg4` | ₪29 / month |
| מקצועי | `pro_01mafmrqgn0p8ed9ftk9w1enpx` | `pri_01mammnyqrbh2j5mtv6vafzdev` | ₪49 / month |
| ארגוני | none | none | contact only |

Coupon `PRO3` is live discount `dsc_01mafmrs2tdejhhr668ekywasq`. It takes ₪20 off the current professional price, so the first 3 months stay ₪29.

The previous live professional price `pri_01mafmrr0qxc6rw4385rta9pac` stays active at ₪39 so existing subscribers keep access. Map both the old and new professional price IDs in `src/lib/paddle-access.ts`. Do not archive the old price unless the user asks.

The live account also has SaveTokens products. Leave those unchanged.

### Sandbox catalog

The local site uses this catalog when `NEXT_PUBLIC_PADDLE_ENV=sandbox`. Plans, Hebrew names, and ILS amounts match live. Price IDs stay sandbox-only. Show the sandbox banner. Coupon `PRO3` is sandbox discount `dsc_01maftwv9xpzhxrme1zfqkck1z`. It takes ₪20 off the current professional price, so the first 3 months stay ₪29.

The previous sandbox professional price `pri_01maftwcr6dta4t4whsy6ajtr1` stays active at ₪39 so existing sandbox subscribers keep access. Map both the old and new professional price IDs. Do not archive the old price unless the user asks.

| Site plan | Paddle product | Price | Amount |
| --- | --- | --- | --- |
| בסיסי | `pro_01maftvzkkmbdbv6e31h4vd8z0` | `pri_01maftwc86d5avy27xdtt8bptv` | ₪29 / month |
| מקצועי | `pro_01maftw40d50sztxyakwyqgyyc` | `pri_01mammp5gje3qytx87626mdhjj` | ₪49 / month |
| ארגוני | none | none | contact only |

Older sandbox Starter / Pro / Advanced USD products may still exist. Leave them unchanged unless the user asks to archive them.

Paddle Checkout has no Hebrew locale. Product and price names are Hebrew. Checkout chrome follows the browser language.

## Verify

Fill the functional checklist in `qa/testers/13-paddle.md`.

After any catalog, token, or pricing change, run:

```bash
node .cursor/skills/paddle/scripts/paddle-local.mjs verify
```

Then confirm:

1. Sandbox IDs exist only in `sandboxTiers`
2. Live IDs exist only in `liveTiers`
3. Sandbox mode uses a `test_` token
4. Live mode uses a `live_` token
5. The pricing page shows the matching catalog and, in sandbox, the sandbox banner
6. Both catalogs show בסיסי ₪29, מקצועי ₪49, and ארגוני בהתאמה
7. Sandbox checkout opens as a one-page overlay and succeeds to `/welcome`
8. If checkout shows "Something went wrong", check that the sandbox default payment link is set to `https://ecpgisrael.space/pay`
9. Live catalog is checked with `user-paddle-live` when `PADDLE_API_KEY` is empty

## Sync workflow

```
- [ ] Decide sandbox or live
- [ ] Check local Paddle key status
- [ ] Read the matching Paddle catalog
- [ ] Diff site vs that catalog
- [ ] Apply updates in that environment only
- [ ] Write new IDs back into the matching tiers list
- [ ] Run verify
```

**Price or plan change**

1. Compare the matching tiers list with that environment's catalog.
2. If a paid plan has no product, create it in that same environment.
3. If the amount changed, create a new price, put the new `pri_...` into the matching tiers list, then ask before archiving the old price.
4. ארגוני stays contact-only on live.

## Writes that need a yes

Ask first, name the entity, and wait:

- archive or delete a product, price, discount, token, or domain
- cancel, pause, or refund a customer subscription or transaction
- rotate a webhook secret or recreate a notification destination

## After Paddle work

Follow `.cursor/skills/release-check/SKILL.md`, then `.cursor/skills/git-commit/SKILL.md`. Never commit `.env.local` or any secret.
