# General

## Verification

- No automated tests in the codebase.
- Beyond the check command, run or package the code only for a specific suspected bug. Try only that, once.
- After a fix, retry only what failed.
- Leave visual checks to the user.

## Docs

- Docs have only what code can't show. No descriptions, tours, procedures or examples that restate code.
- State the general rule, not the case that prompted it.
- No code comments.

## Git

- Commits and PR titles follow Conventional Commits: `type(scope): summary`.
- Never add commit co-author.
- Never amend commits.
- Don't ask for permissions to commit, push or create PRs.

## Pull Requests

Body follows this structure, in lean language, nothing more:

```
## What
<the technical pitch, two sentences at most>

## Why it matters
<the value in plain english, two sentences at most>

## Before vs after
<plain English; a table when comparing more than one thing>

## Tradeoffs
<what was chosen or excluded, and what it costs>

## Rollout
<migrations, secrets, flags, deploy order>

## Follow-ups
<work this PR leaves for later>
```

- Omit a category when there's nothing to say.
- Describe the branch as it stands, not its history or the conversation that produced it.
- When branch changes, rewrite whole body to match.
- Never append updates or make it a journal.

# Project

- Check command: `bunx vp check`. For the site, also `bun run --cwd apps/site check`.
- A commit counts toward an app release unless it changes only `apps/site`. Other changes for the site go in a separate non-breaking `build`, `ci`, `chore` or `refactor` PR.
- Define each platform-specific name or behavior once, behind a platform-neutral name.
- During a `ResizeObserver` delivery, synchronously resize only observed elements nested deeper than its shallowest target; others raise `ResizeObserver loop` errors.
