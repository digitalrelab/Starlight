export const decide = (permissionDecision: "allow" | "ask" | "deny") =>
  ({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision } }) as const;

export const refuse = (permissionDecisionReason: string) => ({
  hookSpecificOutput: { ...decide("deny").hookSpecificOutput, permissionDecisionReason },
});
