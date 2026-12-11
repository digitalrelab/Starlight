import type { McpServerStatus } from "@starlight/contracts";

const failed = (message: string, canSignIn: boolean): McpServerStatus => ({
  _tag: "Failed",
  message,
  canSignIn,
});

export const READY: McpServerStatus = { _tag: "Ready" };
export const SIGNED_OUT: McpServerStatus = { _tag: "SignedOut" };
export const ENDED = failed("Your sign-in ended", true);
export const UNREADABLE = failed("Couldn’t read your saved login", true);
export const UNREACHABLE = failed("Couldn’t reach the server", false);
