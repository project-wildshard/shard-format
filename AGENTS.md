# AGENTS.md

> Human-written section (Jake). Empty until Jake writes it; until then the agent section below holds the working rules.

<!-- agents-below: everything under this line is agent-written (Claude, Codex); agents never edit above it (J241) -->

## Agent-written

> Written by: Claude and Codex (agents). Jake gardens this; it may be purged or promoted above the line.

 - AGENTS.md: agents edit only below the marker, never above it (Jake, 2026-11-10); README.md stays humans-only unless Jake says otherwise
 - Every request for work from Jake -> src/scripts/.kit/ask-new.sh "<his words>", rules in docs/tasks/asks/README.md
 - Follow-up work is a row in a live plan, never a new ask.

Zone-generic code

 - No new zone noun (a shard's slug or name: pine, driftwood, nalati, nine-dragon, far-reach, sunscar, glowfen,
   brasscap ...) in code or comments, and no new kind, host, section, file family or field that exists for one zone
   (Jake, 2026-12-05, HOST-AUDIT grill).
 - A mechanic a second zone would want is a generic host named for the mechanic (mount, boss.arena, weather, stealth);
   one zone's quirk goes in that shard's own WASM. Contact, movers, physics, saves and authority stay engine
   primitives, never shard WASM.
 - What is already silly, and the plan that fixes it: meta `docs/plans-jake/0review-2026-10-22-opus-host-audit-PLAN.md`
   and `docs/plans-jake/support/host-audit/SILLY-LIST.md` (`~/projects/games/project-wildshard-meta`).

Git hygiene

 - Small Commit early & often.
 - Shared-checkout work commits on main. Plan work may instead use a plan worktree and `land` (Jake, 2026-11-10): `node src/scripts/.kit/worktree.mjs new <slug>` makes `.worktrees/<slug>` on `plan/<slug>`; commit there by pathspec. Never push `plan/<slug>` by hand: only `land` pushes it (a hand push spends a CI run and can cancel the one land waits on). `WS_LANE_NAME=<lane> node src/scripts/.kit/land.mjs` pushes the branch, waits for its exact-SHA `ci` (land.config.json), rebases and fast-forwards main. Never hand-push a plan branch to main, never `--no-verify` or `SKIP_*`, never force main; only `land` force-pushes your `plan/*` branch, under its own lease. No other branches or worktrees.
 - Use pre-commit & pre-push git hooks for keeping checks/quality/lints etc.
 - On main: push after every commit. In a plan worktree: commit often; `land` does the pushing.
 - Every meaningful commit writes a journal into project/journal, the why & informal.

Shared checkout

 - Many agents work here, git add only for new files, use git commit -- <filespec>
 - Never git add -A / . / -u, never git commit -a, never bare git commit.
 - Never stash, checkout, restore or delete what you didn't author.

Githooks

 - pnpm install will install the hooks.

Docs / Repo shape

 - docs/ is living: edit in place, keep it true. See docs/plans-jake for all the plans.
 - project/ is for history. See project/archive for the archives.
 - Code in ./src/ etc.
 - Top level directory is thin & lean.
 - Dev commands, layout, code rules in docs/dev.md
 - Scratch goes in ./tmp/<task>; delete it when done.

Code rules

 - In the test suite, No LLM, no claude, no herdr.
 - **Wire freeze (WIRE-STABILITY WR14, declared 2026-11-19; Jake, 2026-11-18):** a wire change is a lock diff: edit
   `packages/wire`, regenerate `wire.lock.json`, pass `wire check` (release rules against the newest `wire-vM.m.0` tag)
   and tag a new `wire-vM.m.0`; never edit a released id or `frozen/`. A save change is engine's: a `v`, a migration and
   a pin. `pnpm check:wire` runs in pre-push (`pnpm check`) and the CI `wire` job; the cross-version harness compares
   HEAD with the newest released minor.
 - Every Chromium launch passes `--use-mock-keychain` and `--password-store=basic` (else a macOS keychain dialog opens).

Agent tooling

 - Claude Code and Codex load the same tooling from one source (meta MULTI-AGENT-TOOLING): skills in `.agents/skills/`, hook scripts in `.agents/hooks/`, hooks declared once in `.agents/hooks.json` (this repo's own in `.agents/hooks.local.json`). `pnpm agents:sync` writes the rest; never edit `.claude/settings.json` hooks, `.codex/hooks.json` or `.claude/skills` by hand. repo-kit stamps it: `node ../repo-kit/scripts/agent-sync.mjs --from ../repo-kit`.
