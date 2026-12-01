import type { StarchiveStatus } from "@starlight/contracts";

const failed = (message: string, canSignIn: boolean): StarchiveStatus => ({
  _tag: "Failed",
  message,
  canSignIn,
});

export const SIGNED_OUT: StarchiveStatus = { _tag: "SignedOut" };
export const ENDED = failed("Your Starchive session ended.", true);
export const DEACTIVATED = failed("Your Starchive account is deactivated.", true);
export const UNREADABLE = failed("Couldn’t read your saved Starchive login.", true);
export const UNREACHABLE = failed("Couldn’t check your Starchive account.", false);
