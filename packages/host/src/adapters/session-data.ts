import { rm } from "node:fs/promises";
import { join } from "node:path";

const SESSION_ID = /^[\w-]+$/;

export const removeSessionData = async (parent: string, session: string, extension = "") => {
  if (SESSION_ID.test(session)) await rm(join(parent, session + extension), { recursive: true, force: true });
};
