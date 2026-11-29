import { rm } from "node:fs/promises";
import { join } from "node:path";

const SESSION = /^[\w-]+$/;

export const removeSessionData = async (parent: string, session: string, extension = "") => {
  if (SESSION.test(session)) await rm(join(parent, session + extension), { recursive: true, force: true });
};
