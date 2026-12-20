# Stripe Activation Kit — Arch1tech / Launch Medic

Status 2026-12-20: Stripe LIVE. Account **Or4cl3 AI Solutions**,
livemode:true. Live catalog built (live catalog was empty before: 0 products,
0 prices, 0 payment links), wired into index.html + app.html CONFIG, pushed
to GitHub Pages. Payouts were paused pending Stripe review (expected Dec 22)
at last dashboard check; payments active. No test purchase made.

Inventory before setup: test catalog was empty — 0 products, 0 prices,
0 payment links. No PulseAudit test items existed to rename, archive, or delete.

## Live catalog (built 2026-12-20, livemode:true)

| Slot | Product | Price | Limit | Live payment link |
|---|---|---|---|---|
| starter15 | Arch1tech Starter | $15 /mo | — | https://buy.stripe.com/14AeVc8skahB8XM9C6cZa00 |
| pro30 | Arch1tech Pro | $30 /mo | — | https://buy.stripe.com/7sY8wOcIA1L58XM7tYcZa01 |
| founders250 | Arch1tech Founders Pass | $250 | 25 | https://buy.stripe.com/00wdR86kc9dxde2eWqcZa02 |
| customBuild | Arch1tech Custom Build | $149 | — | https://buy.stripe.com/28EcN49wocpJ1vkdSmcZa03 |
| launchFix99 | Launch Medic Launch Fix | $99 | 20 | https://buy.stripe.com/eVq14m3809dx2zo8y2cZa04 |
| launchRescue149 | Launch Medic Launch Rescue | $149 | — | https://buy.stripe.com/8x28wOeQIblFb5U9C6cZa05 |
| rescuePlus195 | Launch Medic Rescue Plus | $195 | — | https://buy.stripe.com/eVqfZg7og61l4HwbKecZa06 |

IDs: `stripe-live-links.json`. Promotion codes allowed, metadata
`arch1tech_slot=<slot>`, redirect `?purchased=<slot>`.

## Test catalog (built 2026-12-20, all links verified HTTP 200)

| Slot | Product | Price | Limit | Test payment link |
|---|---|---|---|---|
| starter15 | Arch1tech Starter | $15/mo recurring | — | https://buy.stripe.com/test_14AeVc8skahB8XM9C6cZa00 |
| pro30 | Arch1tech Pro | $30/mo recurring | — | https://buy.stripe.com/test_7sY8wOcIA1L58XM7tYcZa01 |
| founders250 | Arch1tech Founders Pass | $250 one-time | 25 completed sessions | https://buy.stripe.com/test_00wdR86kc9dxde2eWqcZa02 |
| customBuild | Arch1tech Custom Build | $149 one-time | — | https://buy.stripe.com/test_28EcN49wocpJ1vkdSmcZa03 |
| launchFix99 | Launch Medic Launch Fix | $99 one-time | 20 completed sessions | https://buy.stripe.com/test_eVq14m3809dx2zo8y2cZa04 |
| launchRescue149 | Launch Medic Launch Rescue | $149 one-time | — | https://buy.stripe.com/test_8x28wOeQIblFb5U9C6cZa05 |
| rescuePlus195 | Launch Medic Rescue Plus | $195 one-time | — | https://buy.stripe.com/test_eVqfZg7og61l4HwbKecZa06 |

Every product/price/link carries metadata `arch1tech_slot=<slot>`.
Every link: promotion codes allowed, email collected by Stripe Checkout,
after-completion redirect to
`https://or4cl3-ai-1.github.io/arch1tech-launchmedic/?purchased=<slot>`.
Product/price/link IDs: `stripe-test-links.json` in this folder.
Test purchase card: 4242 4242 4242 4242, any future date/CVC.

## Dustin's dashboard steps (activation + rename)

There is no API operation to rename the account/business, so these clicks
are Dustin's, during activation at dashboard.stripe.com:

1. Complete activation: business type/details, tax ID/SSN as Stripe asks,
   bank account for payouts, identity verification if prompted.
2. Settings → Business → Public details:
   - Legal name: **Dustin Groves** (sole proprietor, SSN as tax ID)
   - DBA / business name: **Or4cl3 AI Solutions** (the parent; Arch1tech
     is a product under it, Launch Medic an offer inside Arch1tech)
   - Public business name: **Arch1tech by Or4cl3 AI Solutions**
   - Statement descriptor: **ARCH1TECH** (shortened descriptor ARCH1TECH)
   - Support email: **dgroves003@gmail.com**
   - Website: **https://or4cl3-ai-1.github.io/arch1tech-launchmedic/**
   - Product description: AI agent builder and app-rescue service
     (Arch1tech / Launch Medic by Or4cl3 AI Solutions)
3. Settings → Branding: upload Arch1tech logo
   (`assets/arch1tech-logo.jpg` in this repo), brand color cyan #3EB8D8.
4. Settings → Checkout / Payment Links: confirm receipt emails on.
5. Tell Daedalus "activated". Note: the Muse Stripe sign-in expires
   14 days after connecting; reconnect if status says expired.

## Daedalus live-recreation procedure (after activation)

1. `stripe status`, then `list_available_accounts_or_orgs` — confirm a
   **livemode: true** context exists. If only test mode appears, activation
   is not finished; stop and say so.
2. Inventory live products/prices/payment links first (idempotent: reuse any
   with matching `arch1tech_slot` metadata, never duplicate).
3. Recreate the same 7 products + prices + payment links in livemode with
   identical names, descriptions, amounts, intervals, limits (Founders 25,
   Launch Fix 20), metadata, promotion codes, and redirect URLs.
4. Wire the 7 live URLs into CONFIG slots `starter15`, `pro30`,
   `founders250`, `customBuild`, `launchFix99`, `launchRescue149`,
   `rescuePlus195` in `index.html` and `app.html` (check every page that
   carries CONFIG), bump service-worker cache version.
5. Push to `or4cl3-ai-1/arch1tech-launchmedic` main, poll GitHub Pages,
   verify each buy button resolves to its live buy.stripe.com link and each
   link returns HTTP 200 with correct amount.
6. One real test purchase on the cheapest link by Dustin (or a $1 temporary
   link), confirm redirect + `?purchased=` banner + Stripe payment record,
   then refund it from the dashboard and confirm refund state. Never leave
   a test charge unrefunded without Dustin's say-so.
7. Update this file + memory: live links table, date, verified buttons.
   Then traffic unlocks: Fiverr gig, stuck-founder hunting, $20 Meta test.
