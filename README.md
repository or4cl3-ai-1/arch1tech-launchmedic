<div align="center">

<img src="assets/arch1tech-logo.jpg" alt="Arch1tech logo" width="180" />

# Arch1tech 2.0

**The prompt is the product.** Talk to Astrid, get a working agent.

[Live site](https://or4cl3-ai-1.github.io/arch1tech-launchmedic/) ·
[Pricing](https://or4cl3-ai-1.github.io/arch1tech-launchmedic/pricing.html) ·
[Launch Medic](https://or4cl3-ai-1.github.io/arch1tech-launchmedic/medic.html) ·
[Migration rescue](https://or4cl3-ai-1.github.io/arch1tech-launchmedic/migration.html)

*Arch1tech by Or4cl3 AI Solutions*

</div>

---

Arch1tech is a mobile-first, multi-page web app for people who want an AI agent without
learning a builder canvas. You describe the job in plain language; **Astrid**, the built-in
architect, turns that description into a complete, editable agent plan. **Launch Medic** is the
supplemental offer inside Arch1tech for the opposite problem: an existing AI-built app
(Lovable, Bolt, Replit, v0, Cursor) that is stuck, broken, or stranded on a builder that is
shutting down.

One company, two doors:

- **Arch1tech** — a new agent, built for you.
- **Launch Medic** — your existing app, fixed.

## What's live

| Page | What it does |
|---|---|
| [`index.html`](index.html) | Short homepage, mobile app shell with bottom tab bar |
| [`astrid-plan.html`](astrid-plan.html) | Astrid's six-question flow: describe the job, get an agent plan you can edit, save, and export |
| [`pricing.html`](pricing.html) | Full pricing with live Stripe checkout |
| [`medic.html`](medic.html) | Launch Medic: free diagnosis form for stuck AI-built apps |
| [`migration.html`](migration.html) | Shutdown-migration rescue for apps stranded on closing builders, with export checklist |
| [`lab.html`](lab.html) | The Lab: builder tools (below) |
| [`app.html`](app.html) | Sign-up / sign-in and dashboard (beta, browser-local accounts) |
| [`compare.html`](compare.html) | Honest comparison against Lindy, Gumloop, Relevance, and Tasklet |
| [`faq.html`](faq.html) · [`blog.html`](blog.html) · [`roadmap.html`](roadmap.html) | FAQ, writing, and what's coming next |

### The Lab

- **VibeCodeAI** ([`vibecodeai.html`](vibecodeai.html)) — paste a design doc or description;
  Astrid fills a complete, editable spec form, then generates builder-ready prompt packs for
  Lovable, Bolt.new, v0, Cursor, and Replit, including sequenced build prompts and fix-it prompts.
- **Custom LLM Studio** ([`llm-studio.html`](llm-studio.html)) — describe the model you want;
  Astrid infers the technical details and fills the full form, then packages a ready-to-run
  Colab notebook. Benchmarks are measured in the notebook against a baseline — no invented
  numbers. Includes a Hugging Face import-to-finish audit for incomplete model repos.
- **Synthetic Dataset Generator** ([`dataset.html`](dataset.html)) — describe the dataset;
  Astrid infers the schema, generates locally with dedupe and PII scanning, and exports
  JSONL, Alpaca, ShareGPT, or CSV with train/validation/test splits and a datasheet.

The Astrid rule across every tool: **description in → complete visible form first → output
regenerates from the form.** Nothing is generated from raw input behind your back, and every
field is tagged as coming from your input, inferred, or a decision you can change.

## Pricing

| Offer | Price | Notes |
|---|---|---|
| Arch1tech Free | $0 forever | Astrid agent plan, saved agents, no card required |
| Arch1tech Starter | $15/month | More agents and scheduled runs |
| Arch1tech Pro | $30/month | Unlimited agent plans, priority support |
| Founders Pass | $250 one-time | Pro for the life of the product, limited to 25 |
| Custom build | $149 | A new agent, built for you, delivered within 7 days |
| Launch Medic fix | $99 first 20, then $149 | Your existing app, fixed; free diagnosis first, price confirmed before you pay |
| Rescue Plus | $195 | Fix plus auth, Stripe, and deploy checks |

Checkout is live through Stripe Payment Links wired into [`pricing.html`](pricing.html).
If we can't fix your app, you pay nothing. Every fix is reviewed and shipped by hand.

## How it's built

- **No build step, no backend, no framework.** Plain HTML, CSS, and JavaScript, deployable to
  any static host by uploading the `.html` files and the `assets/` folder together.
- **Mobile-first app shell** — sticky bottom tab bar (Home / Astrid / Lab / Medic / Pricing)
  via `assets/shell.css` and `assets/shell.js`, plus a PWA manifest and service worker
  (`manifest.json`, `sw.js`) so it installs like an app.
- **Brand** — supplied Arch1tech and Or4cl3 artwork used as-is (`assets/arch1tech-logo.jpg`,
  `assets/or4cl3-mark.png`), Or4cl3 spectral palette: backgrounds `#09090E`–`#1B1B26`,
  cyan `#3EB8D8`, violet `#6B5FD4`, pink `#C45B9A`, gold `#D4A05A`; IBM Plex Sans/Mono with
  Instrument Serif display accents.
- **Honesty constraints** — no fake testimonials, logos, customer counts, or benchmark claims.
  Sample content is labelled as an example. Integrations that aren't live yet are labelled
  "Coming" (see [`INTEGRATIONS-ROADMAP.md`](INTEGRATIONS-ROADMAP.md): GitHub export →
  Hugging Face → E2B sandbox → Colab/Kaggle → Unsloth, bring-your-own scoped tokens only).
  Accounts are currently browser-local beta; agent plans save to `localStorage`.

## Run it locally

```bash
git clone https://github.com/or4cl3-ai-1/arch1tech-launchmedic.git
cd arch1tech-launchmedic
python3 -m http.server 8000
# open http://localhost:8000
```

No dependencies to install. A static server is recommended over `file://` so the service
worker and relative paths behave as they do in production.

## Deployment

Deployed on **GitHub Pages** from the `main` branch root:
<https://or4cl3-ai-1.github.io/arch1tech-launchmedic/>

Every push to `main` redeploys automatically. To deploy your own copy: fork or clone, then
**Settings → Pages → Deploy from a branch → `main` / (root)**.

## Security notes

- No secret keys, card fields, or credentials anywhere in this repo. Checkout happens entirely
  on Stripe's hosted pages via Payment Links.
- The diagnosis forms never ask for passwords or secrets — they open a pre-filled email to
  the team instead.
- Bring-your-own API keys, where supported, stay in your browser.

## Contact

Built by **Dustin Groves**, Or4cl3 AI Solutions — an independent AI research and product studio.
Questions or a stuck app: dgroves003@gmail.com, or use the
[free diagnosis form](https://or4cl3-ai-1.github.io/arch1tech-launchmedic/medic.html).

---

<div align="center">
<img src="assets/or4cl3-mark.png" alt="Or4cl3 mark" width="72" />
<br />
<sub>by Or4cl3 AI Solutions</sub>
</div>
