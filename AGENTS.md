# General

## Verification

- No automated tests in the codebase.
- Beyond the check command, run or package the code only for a specific suspected bug or a change to a risky area listed under Project. Try only that, once.
- After a fix, retry only what failed.
- Leave visual checks to the user.

## Docs

- Docs have only what code can't show. No descriptions, tours, procedures or examples that restate code.
- State the general rule, not the case that prompted it.
- No code comments.

## Git

- Commits and PR titles follow Conventional Commits: `type(scope): summary`.
- Never add AI as co-author.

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

Omit Tradeoffs, Rollout and Follow-ups when there's nothing concrete to say. Describe the branch as it stands, not the conversation that produced it. When the branch changes, rewrite the body to match. Never append updates.

# Project

- Check command: `bunx vp check`.
