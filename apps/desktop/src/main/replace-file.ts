import { randomUUID } from "node:crypto";
import { rename, rm, writeFile } from "node:fs/promises";

export const replaceFile = async (path: string, content: Uint8Array, mode?: number) => {
  const temporary = `${path}.${randomUUID()}`;
  try {
    await writeFile(temporary, content, { mode });
    await rename(temporary, path);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
};
