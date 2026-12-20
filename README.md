# Arch1tech 2.0 / Launch Medic — publish-ready site

One company, two doors. Arch1tech is the product ("The prompt is the product" — talk to Astrid, get a working agent). Launch Medic is the supplemental offer inside Arch1tech for stuck AI-built apps.

Multi-page mobile-first static app (restructured 2026-12-20: short homepage, dedicated Astrid/Pricing/Launch Medic pages, bottom tab bar on phones via `assets/shell.css` + `assets/shell.js`). No build step, no backend. Works on any static host — upload all `.html` files and the `assets/` folder together.

## Brand (Or4cl3 kit)

Follows Dustin's supplied logos and Or4cl3 Brand Identity Kit. Assets used as-is, never redrawn:

- `assets/arch1tech-logo.jpg` — Arch1tech circuit-A-in-gear logo, cyan-to-violet gradient. Header lockup, hero, favicon, og:image.
- `assets/or4cl3-mark.png` — Or4cl3 dual-profile brain disc. Footer with "by Or4cl3 AI Solutions".

Kit tokens used: backgrounds `#09090E` / `#0D0D15` / `#14141C` / `#1B1B26`; spectral cyan `#3EB8D8`, violet `#6B5FD4`, pink `#C45B9A`, gold `#D4A05A`; text `#E8EEF4`, muted `#8B95A8`. Typography: IBM Plex Sans body, IBM Plex Mono eyebrow labels, Instrument Serif italic display accents (Google Fonts with system fallbacks). Tagline: "The prompt is the product."

## What's in it

- Mobile-first landing page in the Or4cl3 spectral dark brand theme, no fake testimonials, logos, or customer details. The sample diagnosis card is labelled "Example diagnosis" with no invented email, request number, city, or time.
- **Astrid free-plan flow:** six guided questions (job, what comes in, what should happen, result, schedule, tools) generate a real agent plan in the browser in about a minute, no account or card. Plans save to `localStorage`, appear in the "My agents" dashboard with job, created date and status, and can be deleted or exported as JSON. "Change it by chatting" appends the instruction and regenerates the plan. Labelled beta/local — it does not claim live autonomous agents run server-side.
- **Launch Medic free diagnosis form:** built-with (Bolt/Lovable/Replit/v0/Cursor/other), broken category, description, link/error, email. Validates, saves the lead to `localStorage`, and opens a pre-filled email to dgroves003@gmail.com as the capture route. Confirmation states what happens next and that price is confirmed before payment.
- **Stripe-ready checkout:** `CONFIG` object at the top of the script with seven empty Payment Link slots. Buttons use the link when present; when empty they honestly route to invoice/diagnosis flow ("checkout opening soon"), never a dead button or fake card form. `?purchased=<tier>` success banner is built in. No secret keys, no card fields anywhere.
- Pricing at a glance, how-it-works for both doors, FAQ, Or4cl3 AI Solutions footer, contact email.
- No Instagram automation promise, no guaranteed reliability/revenue/time-saved claims. Wording used: "Every fix is reviewed and shipped by hand."

### Prices (exact)

| Offer | Price | Scope label |
|---|---|---|
| Arch1tech Free | $0 forever | Astrid agent plan, 1 saved agent, daily digest, changes by chatting, BYO keys, no card; GitHub/Colab/Kaggle export coming |
| Arch1tech Starter | $15/month | 3 agents, scheduled runs, email notices; Hugging Face deploy + E2B test runs coming |
| Arch1tech Pro | $30/month | Unlimited agent plans, highest run allowance, API-key connections, priority support, custom-build discount; Unsloth recipes coming |
| Founders Pass | $250 one-time, limited to 25 | Pro tier for life of product, fair-use run cap; custom builds/Launch Medic not included |
| Custom build | $149 one-time, delivered within 7 days | A new agent, built for you |
| Launch Medic | $99 launch promotion for first 20 customers, then $149; standard fix 48 hours | Your existing app, fixed |
| Rescue Plus | $195, 72 hours | Your existing app, fixed + auth/Stripe/deploy checks |

The scope line appears wherever both $149 prices appear.

## Publish free on GitHub Pages

Dustin's go-ahead first — nothing here publishes itself.

1. Create a GitHub repo, e.g. `arch1tech` (or reuse an existing repo you control).
2. Upload `index.html` and the `assets/` folder to the repo root (Add file → Upload files, works from a phone browser) and commit.
3. Repo **Settings → Pages → Build and deployment**: Source = "Deploy from a branch", Branch = `main`, folder = `/ (root)`. Save.
4. Wait a minute; the site is live at `https://<username>.github.io/<repo>/`.
5. Open it on your phone. Test Astrid end to end, submit a test diagnosis to yourself, tap every buy button.
6. Optional later: custom domain in Settings → Pages, then update Stripe link redirect URLs.

## Stripe Payment Links — Dustin's step

Account creation, identity verification, and bank details are Dustin's steps only. Never share secret keys (`sk_...`) with anyone or paste them into this site.

1. Create a Stripe account at stripe.com and complete identity + bank setup so payouts can land.
2. Stay in **test mode** first (toggle in the Stripe dashboard).
3. **Payment Links → Create payment link**, seven links:
   - `Arch1tech Starter` — $15, **recurring monthly** (subscription). Slot: `starter15`
   - `Arch1tech Pro` — $30, **recurring monthly** (subscription). Slot: `pro30`
   - `Arch1tech Founders Pass` — $250 one-time. Slot: `founders250`. **Set the quantity limit to 25** (Payment Link → limit number of payments / inventory) so only 25 passes can sell.
   - `Arch1tech custom build` — $149 one-time. Slot: `customBuild`
   - `Launch Medic launch fix` — $99 one-time. Slot: `launchFix99`
   - `Launch Medic Launch Rescue` — $149 one-time. Slot: `launchRescue149`
   - `Launch Medic Rescue Plus` — $195 one-time. Slot: `rescuePlus195`
4. For each link, set the after-payment redirect to your published URL plus the tier, e.g. `https://<username>.github.io/<repo>/?purchased=customBuild` (tiers: `starter15`, `pro30`, `founders250`, `customBuild`, `launchFix99`, `launchRescue149`, `rescuePlus195`). That triggers the built-in success banner.
5. Paste each `https://buy.stripe.com/...` link into the matching slot in the `CONFIG` object in `pricing.html` / `medic.html` / `astrid-plan.html` / `app.html` (live links wired 2026-12-20). Commit/republish.
6. Test in test mode with card `4242 4242 4242 4242`, any future expiry, any CVC. Confirm the redirect banner shows and the payment appears in Stripe.
7. Recreate the seven links in **live mode** (Founders Pass quantity limit 25 again in live mode), paste those links into `CONFIG`, republish, and run one real small check of each button (do not pay yourself unless you mean to).

Launch Medic payment links are for **after** the free diagnosis confirms scope and price. The page says so on the buttons; keep that order with real customers.

## How leads arrive

- Diagnosis form: opens the visitor's mail app pre-filled to dgroves003@gmail.com; the lead lands when they press send. A copy is also saved in the visitor's own browser `localStorage` (not visible to you). If a visitor abandons the mail app, no lead is captured — that is the honest limit of a no-backend page.
- Astrid plans: saved only in the visitor's browser until they buy or email you the exported JSON.
- Payments: Stripe emails you and shows them in the Stripe dashboard; the buyer lands back on the `?purchased=` banner and is told to email their plan/app details.

## Limitations (say these plainly)

- Dashboard is local to one browser (`localStorage`), beta. No accounts, no cross-device sync, no live agent activity yet.
- No server-side autonomous agents yet. Astrid here generates and edits plans in-browser; running agents for customers is the paid build/operations step.
- Lead capture depends on the visitor sending the pre-filled email. A form backend (e.g. a hosted form endpoint) is the first upgrade once traffic is real.
- Checkout is only as live as the Stripe links pasted into `CONFIG`. Empty slot = honest invoice/diagnosis route, by design.

## Traffic next steps

Do not spend before the page is public and every button/form is tested on a phone. Then, per the $20 plan (`~/workspace/towers/20-dollar-ad-test-plan.md`): Meta Ads direct, $5/day for 4 days, hard stop at $20, aimed at the free diagnosis (Launch Medic door) and the Astrid free plan. Kill rules: no clicks after $10, or clicks with zero form starts after $20 — fix offer/page before another dollar. In parallel, free intent traffic: Fiverr gig listing and answering stuck-founder posts. Fiverr Ads unlock at Level 1 seller; earn that first.

## Site pages

- `index.html` — short homepage: hero, two door cards (Astrid / Launch Medic), Lab tiles, pricing teaser. Stripe `?purchased=` banner handling.
- `astrid-plan.html` — Astrid free-plan flow (6 questions) + local My Agents dashboard (`arch1tech_plans` localStorage).
- `medic.html` — Launch Medic: what we fix, labelled example diagnosis, how it works, free diagnosis form (`launchmedic_leads`), prices with live Stripe links.
- `pricing.html` — full pricing with live Stripe CONFIG links (7 live `buy.stripe.com` links; see `stripe-live-links.json`).
- `faq.html` — expanded FAQ grouped by Arch1tech/Astrid, pricing/billing, custom build, Launch Medic, integrations/roadmap, privacy/keys.
- `compare.html` — honest competitor comparison vs Lindy, Gumloop, Relevance AI, Tasklet. Facts checked December 2026 with source links; prices change. Rows where competitors win today are stated.
- `blog.html` + `blog-free-plans.html`, `blog-launch-blockers.html`, `blog-prompt-is-the-product.html` — starter posts, December 2026, Or4cl3 byline, no invented metrics or testimonials.
- `roadmap.html` — builder-stack integrations (GitHub, Hugging Face, E2B, Colab/Kaggle, Unsloth), all labelled coming, not live.
- `contact.html`, `privacy.html`, `terms.html` — contact routes and plain-language privacy/terms (not legal advice).
- `404.html` — branded not-found page. `sitemap.xml` / `robots.txt` — domain set to the live GitHub Pages URL.
- `assets/` — supplied Arch1tech logo and Or4cl3 mark, used as-is.

Publish: upload all `.html` files, `sitemap.xml`, `robots.txt`, and the `assets/` folder together.
