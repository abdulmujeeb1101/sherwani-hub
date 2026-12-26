# Sherwani Hub — handoff (updated 2026-12-26)

Start here next time. Say to Claude: **"Continue Sherwani Hub from docs/handoff.md"**.

## Where things stand

- **Round 1 (core) is in progress: 29 of 31 tasks done.** Scope: `docs/plan.md`, section "Round 1 (core) scope".
- **Mode:** Claude builds the tasks itself (no helper per task), tests first, one full review at the end.
- **Where (since 2026-12-26):** the laptop copy `C:\Users\abdul.mohd\Desktop\sherwani-hub-github`, a clone of the
  user's GitHub repo (branch `main`). Commits made here are **not pushed yet** (the laptop has no GitHub write key;
  pushing needs the user's sign-in). The server copy (`/home/toudev/abdul_workspace/sherwani-hub`) is behind and
  must not be changed meanwhile.
- **How the user works:** from the laptop (VS Code). Keep going task after task (commit each) until the user says stop.
- **Review fixes done:** part 1 (money services, 2026-12-19), part 2 (money screens: refunds on the order page and
  dashboard, dispatch override, whole-rupee counter payments, 48-hour Terms line), part 3 (security and privacy:
  visitor address from the trusted proxy hop, SMS caps, safe sign-in redirects, owner 2-step required in
  production, account deletion scrubs messages/codes/order phone, uploads need a size, tailors' appointment view,
  password change signs out other sessions).
- **Review fixes: all done** (part 4 on 2026-12-26: messages and SMS templates, tailor assignment and trial dates, stage clips,
  shop measurements kept, option extra days and quote making days in the ready date, quote embroidery, unused settings
  removed, closed dates, search without blog links, safer sample removal; `npm run dev` now applies new migrations).
- **Next:** Task 33's browser journeys (the test browser is already on the laptop), then the final checks (full suites,
  a production build including the owner 2-step page), then the whole-project review.
