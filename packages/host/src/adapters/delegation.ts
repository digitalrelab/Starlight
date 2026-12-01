export const MAX_SUBAGENTS = 4;

export const delegationInstructions = (provider: string) =>
  `Only use subagents for separate pieces of work that are large enough to be worth it, or when the user asks. They use up the user's plan faster. Run at most ${MAX_SUBAGENTS} at once. Starlight sets this limit, so never suggest changing it. Don't let subagents change the same files at the same time. ${provider} Check their work before you rely on it.`;
