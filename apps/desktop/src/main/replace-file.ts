import { randomUUID } from "node:crypto";
import { rename, writeFile } from "node:fs/promises";

export const replaceFile = async (path: string, content: Uint8Array, mode?: number) => {
  const temporary = `${path}.${randomUUID()}`;
  await writeFile(temporary, content, { mode });
  await rename(temporary, path);
};
