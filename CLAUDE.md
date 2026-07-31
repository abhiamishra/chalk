# CLAUDE.md

Project instructions for building **Chalk** — an open-source, self-hostable, mobile-first workout coach.

Tap an NFC tag → an iOS Shortcut opens the app → today's workout appears as an editable card you log from your phone. You create and edit your own weekly plan. An agent endpoint answers questions about your training history. Deploys to Railway in two clicks; anyone can replicate it.

This file is the source of truth. Read it fully before scaffolding. Build in the phases in §15, deploying after each so nothing is built blind.

---

## 1. Goal

A single-user, self-hosted coach that:
1. Shows today's session as an **editable card** (sets, reps, weights, effort), triggered by an NFC tap.
2. Lets the user **create and edit their own weekly plan**.
3. Has an **agent** that answers questions about the user's own log ("am I progressing on bench?", "what did last leg day look like?").
4. Is **trivial for a non-engineer to stand up**: two-click Railway deploy + an in-app setup wizard. No terminal required.

The Shortcut only opens a URL. The app does everything else. The phone is the trigger and the display; the server is the brain and the store.

---

## 2. Scope

**In scope (v1):**
- Editable NFC-triggered workout card.
- User-created, editable weekly plan (plan builder).
- Read-only agent endpoint over the user's log.
- First-run setup wizard (Anthropic key, units, timezone, plan).
- A deliberate, readable, one-handed-usable UI (see §5).
- Railway template for two-click deploy. MIT license.
- Strength logic quarantined in one folder so it's *extractable* later.

**Explicitly OUT of scope (do not build):**
- Citations / RAG / reference-paper corpus. (Later.)
- Multi-domain / plugin system / domain interface abstraction. (Later — see §4 quarantine rule; keep the door open, don't build the door.)
- Multi-provider hosting adapters. Target Railway only.
- User accounts, multi-tenant, multi-device sync, signup/passwords.
- Native app, Live Activities, Dynamic Island.
- Agent **write** access to the DB (v1 agent is read-only).

If a task seems to require anything in the OUT list, stop and flag it rather than building it.

---

## 3. Stack

- **Framework:** Next.js (App Router, TypeScript). One app serves the mobile page, the JSON API, and the agent endpoint via route handlers.
- **DB:** Postgres (Railway Postgres plugin).
- **ORM/migrations:** Drizzle ORM + drizzle-kit.
- **Styling:** Tailwind CSS, mobile-first, with the design tokens in §5.
- **Agent:** Anthropic Messages API (`@anthropic-ai/sdk`), tool-use loop.
- **Deploy:** Railway + Railway template.

Do not mix stacks or introduce a second backend language.

---

## 4. Repo structure & the quarantine rule

```
/app                      — Next.js routes (pages + /api route handlers)
  /(card)                 — the editable workout card UI
  /plan                   — plan builder / editor
  /setup                  — first-run wizard
  /api/...                — JSON + agent endpoints (see §9, §11)
/lib
  /core                   — domain-AGNOSTIC: db client, agent runtime,
                            tool-runner, settings, auth, session lifecycle
  /domain
    /strength             — ALL strength-specific code lives ONLY here
      schema.ts           — strength tables
      seedPlans.ts        — starter strength templates (optional preset)
      SessionCard.tsx     — the strength logging UI
      PlanBuilder.tsx     — the strength plan editor
      tools.ts            — strength agent tools (read-only)
      prompt.ts           — strength coaching system-prompt fragment
      index.ts            — the ONE registration export core consumes
/drizzle                  — migrations
coach.config.ts           — active domain + non-secret defaults
```

**Quarantine rule (critical):** `/lib/core` must **never** import from `/lib/domain/strength` directly. The only bridge is `/lib/domain/strength/index.ts`, wired in through `coach.config.ts`. This makes strength *extractable* later without us designing a plugin interface now. Do **not** create an abstract `CoachDomain` interface, generic registry, or second domain in v1 — just enforce the import boundary. The real interface will fall out for free when a second domain is actually built.

---

## 5. Design direction

**Ground it in use.** This is a training log opened mid-workout: one-handed, in bad gym lighting, glanced at between sets with your heart rate up. The card's single job is *read today's plan and log the current set in seconds*. Every choice serves legibility-at-a-glance and fast thumb input. The audience lifts; they are not reading a dashboard.

Avoid the AI-default looks (cream background + serif + terracotta; pure-black + one neon accent; broadsheet hairlines). The identity here comes from the gym's own materials — iron, chalk, color-coded plates.

**Palette — "iron & chalk" (dark, high-contrast):**
- `--bg` `#15171A` — graphite, not pure black
- `--surface` `#1F2227` — raised cards / set rows
- `--chalk` `#ECEEF0` — primary text, near-white
- `--muted` `#8A9099` — secondary text / labels
- `--accent` `#4C8DFF` — primary actions, focus ring, the active set (steel blue: calm, high contrast on graphite, not a neon default)
- `--logged` `#3FB27F` — completed-set / success signal
- *Optional signature:* Olympic plate colors (red `#E23B3B`, blue `#2F6FE0`, yellow `#E8B23A`, green `#3FA34D`) as small weight-badge accents — a real cue from the sport's vernacular, used sparingly, never as full backgrounds.

**Type — three roles:**
- **Numbers/display:** a grotesque with **tabular figures** so weight × reps read like a scoreboard and columns align (e.g. Archivo or Oswald). Numbers are the hero.
- **Body/labels:** a clean humanist sans (e.g. Inter), sentence case, comfortable size.
- **Data columns:** tabular/monospaced figures everywhere digits stack, so set rows align vertically.
Set a real scale: the working set's numbers are the largest thing on screen, with a clear step down to labels and secondary info.

**Layout & signature:**
- The **current working set is the hero** — enlarged and forward; completed sets recede; upcoming sets stay quiet.
- A **sticky bottom action bar** in the thumb zone holds the primary action (log set / add set / finish).
- Set rows are a clean scoreboard grid, not a dense form: big numbers, generous row height for tapping, clear vertical rhythm.
- Completed sets get the `--logged` treatment (check + color) so session progress is glanceable at arm's length.

**Readability & copy (quality floor, non-negotiable):**
- Contrast ≥ WCAG AA; push higher for numbers given gym lighting.
- Label things by what the user controls, in plain words: "Add set", "Finish session", "Rest day" — never system terms.
- An action keeps the same verb through the flow: the button says "Finish", the toast says "Finished".
- Empty/rest states give direction, not mood: a rest day says so and offers "Start a session anyway"; a fresh card invites the first action.
- Respect reduced-motion; visible keyboard focus; responsive down to small phones.

The build agent should still run a short design pass (tokens → quick self-critique → build), but derive every color, type, and spacing decision from the above rather than reaching for a default.

---

## 6. Core product behavior — the card

### Daily session lifecycle
- The **plan** (user-created, §7) defines, per weekday, a named session + planned exercises with target sets/reps, or a rest day.
- First load of a given calendar day (in the user's timezone) **creates a session** by copying that weekday's plan.
- All edits mutate **that day's session**, never the plan.
- Exactly **one session per calendar day** (unique constraint on `date`; handle first-load race with an upsert).
- **Rest day:** if today's plan day is a rest day (or has no exercises), the card shows a clear rest state with "Start a session anyway" (creates an empty session you can add exercises to).

### The editable card (`/`)
- **Session name** at top — tap to edit (defaults to the plan day's name).
- Date shown.
- **Exercises** in order. Each: name (tap to edit); set rows `set # | weight | reps | RPE | done ✓` with each numeric cell tap-to-edit (numeric keypad); "add set" (offer "copy last set"); remove set (swipe / long-press).
- "Add exercise" at the bottom.
- **Effort:** optional per-set RPE stepper (6–10, 0.5 steps) + a session-level effort slider (1–10) + notes near a "Finish session" action that stamps `finished_at`.
- **Autosave:** every edit fires a debounced PATCH (~500ms). Optimistic UI. No manual "save" for edits; show a subtle "saved" indicator.

---

## 7. Plan management (`/plan`)

The plan is **user-created and editable any time** — not a fixed preset.

- **View:** the week as 7 days, each a named training day (with its exercises) or a rest day.
- **Edit a day:** set its name, toggle rest on/off, add exercises (name, target sets, target reps, optional target weight), reorder exercises, remove them.
- **Reachable from two places:** the setup wizard (§12, "Build your own" path) and an ongoing **Plan** link from the card — so the plan is living, not one-time.
- Editing the plan applies to **future** sessions (created when their day is first opened). It does **not** rewrite sessions already created — the mirror of "editing a session never touches the plan."
- A preset (`seedPlans.ts`) is offered as a *starting point* the user can then edit; building from scratch is a first-class path, not a fallback.

---

## 8. Data model (Drizzle)

Core (in `/lib/core`):
```
settings                 -- single row
  id                pk
  anthropic_api_key text          -- server-only, never sent to client
  units             text          -- 'kg' | 'lb'
  timezone          text          -- IANA, e.g. 'America/New_York'
  agent_model       text          -- default 'claude-sonnet-5'
  onboarding_done   boolean default false
```

Strength (in `/lib/domain/strength/schema.ts`):
```
plan_days          (id, weekday int unique, name, is_rest bool default false)
plan_exercises     (id, plan_day_id fk, name, order_index, target_sets, target_reps, target_weight null)
sessions           (id, date date unique, name, overall_rpe null, notes null, created_at, finished_at null)
session_exercises  (id, session_id fk cascade, name, order_index, source_plan_exercise_id null)
sets               (id, session_exercise_id fk cascade, set_number, weight null, reps null, rpe null, completed bool, created_at)
```
Seed all 7 `plan_days` on init (so every weekday resolves; unfilled ones default to rest).

---

## 9. Data & plan API (route handlers, all auth-guarded)

Session:
- `GET  /api/session/today` — today's session with nested exercises + sets; **creates from plan if absent** (timezone-correct).
- `PATCH /api/session/:id` — `{ name?, overall_rpe?, notes?, finished_at? }`
- `POST /api/session/:id/exercises` — `{ name }`
- `PATCH /api/exercises/:id` — `{ name?, order_index? }`
- `DELETE /api/exercises/:id`
- `POST /api/exercises/:id/sets` — `{ copyLast?: boolean }`
- `PATCH /api/sets/:id` — `{ weight?, reps?, rpe?, completed? }`
- `DELETE /api/sets/:id`

Plan:
- `GET  /api/plan` — the full weekly plan.
- `PATCH /api/plan/days/:id` — `{ name?, is_rest? }`
- `POST /api/plan/days/:id/exercises` — `{ name, target_sets, target_reps, target_weight? }`
- `PATCH /api/plan-exercises/:id` — `{ name?, target_sets?, target_reps?, target_weight?, order_index? }`
- `DELETE /api/plan-exercises/:id`

The card page server-renders initial state from the same "get today" logic, then hydrates.

---

## 10. Agent endpoint (read-only)

- `POST /api/agent` — `{ message: string, history?: Message[] }` → streamed or full text reply.
- Runs an Anthropic Messages API **tool-use loop**: send the user message + tool definitions; while the model returns tool-use blocks, execute the tools and feed results back; stop when it returns a final text answer.
- **Model:** read `settings.agent_model`, default **`claude-sonnet-5`**. (Current self-serve IDs as of mid-2026: `claude-fable-5`, `claude-opus-5`, `claude-sonnet-5`, `claude-haiku-4-5-20251001`. Verify at https://docs.claude.com/en/docs/about-claude/models/overview and pin an exact ID.)
- **API key:** from `settings.anthropic_api_key`, server-side only. Never expose it to the client.
- **Tools are READ-ONLY** in v1, in `/lib/domain/strength/tools.ts`: `get_recent_sessions(limit)`, `get_session(date)`, `get_exercise_history(name, limit)`, `get_progression(name)`.
- **System prompt:** core guardrails + `/lib/domain/strength/prompt.ts` (progressive overload, RPE autoregulation, sensible deload cues). Ground answers in tool results; say when the log lacks data rather than inventing numbers.

---

## 11. First-run setup wizard (`/setup`)

Runs when `settings.onboarding_done` is false. Steps:
1. **Anthropic API key** — paste; validate with a cheap test call; store in `settings` (server-side).
2. **Units** — kg / lb.
3. **Timezone** — IANA picker (default from browser).
4. **Plan** — choose "Start from a preset" (loads a `seedPlans.ts` template into the plan builder to tweak) **or "Build your own"** (opens the §7 plan builder empty). Either way the user lands in the builder and confirms.
5. Mark `onboarding_done = true` → redirect to the card.

A non-engineer should get from fresh deploy to a working card without a terminal or env vars beyond what the Railway template prompts for.

---

## 12. Auth (single user, minimal)

- `APP_TOKEN` env var = long random secret (Railway template auto-generates it).
- Shortcut opens `https://<app>/?k=<APP_TOKEN>`. Middleware: if `?k` matches, set an httpOnly session cookie, redirect to clean `/`; else accept a valid cookie; else 401.
- The **NFC tag stores no secret** — only the Shortcut injects the token.
- No password UI, OAuth, or user tables.

---

## 13. Railway template & deploy (the "two-click" story)

- Provide a **Railway template** defining two services: the app + a Postgres plugin, with required env declared.
- Template auto-generates `APP_TOKEN`; `DATABASE_URL` comes from the plugin. No other env is mandatory at deploy — the rest is collected by the wizard (§11).
- On deploy: run migrations (drizzle-kit) automatically.
- README: click Deploy → wait for build → open the URL → complete the wizard → set up the Shortcut (§14).
- State honestly in the README: Railway is usage-billed and does not scale to zero, so expect a small monthly cost — the accepted tradeoff for easy setup.

---

## 14. iOS Shortcut setup (document in README)

1. Shortcuts → Automation → **+** → **NFC** → **Scan** the tag → name it.
2. Turn on **Run Immediately**.
3. Action: **Show Web Page**, URL = `https://<app>.up.railway.app/?k=<APP_TOKEN>`.
4. Save. A tap now opens the editable card in the in-app Safari view (full JS + fetch).

---

## 15. Build phases (deploy after each)

1. **Scaffold** Next.js + TS + Tailwind + Drizzle; `/api/health`; Railway + Postgres; migrations on deploy.
2. **Design tokens**: encode §5 palette/type/scale as Tailwind theme + base styles before building screens.
3. **Settings + auth**: settings table, `APP_TOKEN` middleware (token → cookie).
4. **Strength schema + seed** 7 plan_days + optional preset (in `/lib/domain/strength`).
5. **Plan builder** (`/plan`): CRUD over days/exercises, rest toggle, reorder.
6. **Session logic**: `GET /api/session/today` with timezone-correct create-from-plan + rest-day state.
7. **Card**: render today's session per §5/§6.
8. **Inline editing** (names, weight, reps) with debounced autosave + optimistic UI.
9. **Add/remove** sets and exercises.
10. **Effort**: per-set RPE + session slider + notes + Finish.
11. **Setup wizard** (`/setup`): key, units, timezone, plan (preset or build-your-own).
12. **Agent endpoint**: read-only tools + tool-use loop + a minimal chat UI.
13. **Railway template + README**: two-click deploy, Shortcut docs, MIT `LICENSE`.
14. **Design pass & polish**: self-critique against §5, empty/rest states, "saved" indicator, small-phone check.

---

## 16. Gotchas / rules

- Editing a session must **never** mutate the plan; editing the plan must **never** rewrite existing sessions.
- Compute "today" in `settings.timezone`, not UTC — most likely bug.
- One session per calendar day — DB unique constraint + upsert on the first-load race.
- `settings.anthropic_api_key` is server-side only — never send it to the client or log it.
- Agent tools are read-only in v1 — no write tools.
- Enforce the §4 quarantine: `core` never imports `domain/strength` except via its `index.ts`. Don't abstract it into a plugin system yet.
- Derive UI from §5 tokens; don't fall back to a default look. Numbers use tabular figures.
- Pin an exact Anthropic model ID; verify current IDs against the docs before shipping.

---

## 17. License

MIT. Include a `LICENSE` file. Bring-your-own Anthropic API key — self-hosters pay their own inference.
