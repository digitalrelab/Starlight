export const asError = (cause: unknown) => (cause instanceof Error ? cause : new Error(String(cause)));
