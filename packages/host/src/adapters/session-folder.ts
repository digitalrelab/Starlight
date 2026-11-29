import { rm } from "node:fs/promises";
import { join } from "node:path";

const FOLDER_NAME = /^[\w-]+$/;

export const removeSessionFolder = async (parent: string, session: string) => {
  if (FOLDER_NAME.test(session)) await rm(join(parent, session), { recursive: true, force: true });
};
