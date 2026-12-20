# Arch1tech Integrations Roadmap

Dustin, 2026-12-18: integrations and computer use are the next step — GitHub, Hugging Face, E2B, Unsloth, Kaggle, Google Colab, etc.

This is the wedge competitors don't have: Lindy/Gumloop/Relevance connect business apps. Arch1tech connects the builder stack. Astrid doesn't just plan an agent, she ships it to GitHub, deploys it to Hugging Face, runs it in a sandbox, and fine-tunes its model.

## Sequence

1. **GitHub export/deploy** — Astrid plan → repo with agent code, README, config; GitHub Pages deploy. Reuses existing Architech Colab notebook push_to_github tool pattern. User token, scoped, never stored server-side.
2. **Hugging Face** — model/space publishing, inference endpoints, ArchitechLLM-style model cards with measured evals only. Reuses push_to_huggingface pattern. Write token via user secrets only.
3. **E2B sandbox computer use** — agents run code in isolated sandboxes: test before deploy, simulation with real execution instead of mocked traces, Launch Medic diagnosis reproduction. BYO E2B key on free/Starter, included runs on Pro with fair-use cap.
4. **Google Colab + Kaggle export** — one-click notebook export of any agent plan/training job, free GPU path for users. Existing Architech Colab notebook is the template.
5. **Unsloth fine-tuning recipes** — Astrid generates a fine-tune notebook (dataset prep, Unsloth config, eval, push to HF). Same path planned to eliminate PulseAudit per-scan API costs. Label compute requirements honestly; free Colab/Kaggle GPU limits apply.

## Pricing tie-in (proposed 0/15/30 + $250 founders)

- Free: Astrid plan, 1 agent, GitHub/Colab/Kaggle export, BYO keys.
- Starter $15: 3 agents, scheduled runs, HF deploy, E2B test runs.
- Pro $30: unlimited plans, highest run allowance, Unsloth recipes, priority.
- Founders $250 lifetime limited: Pro tier, fair-use cap, product lifetime.

## Honesty/security rules

- Roadmap items labelled "coming" until live and tested; never sell an integration that doesn't work yet.
- Tokens/keys: user-supplied, scoped minimum, stored only in user's browser/secrets manager, never in repo, never sent to Or4cl3 servers without explicit design + disclosure.
- Sandbox runs isolated, time-boxed, no production credentials in E2B by default.
- Model claims measured only: eval numbers from real runs, no hard-coded benchmarks.
