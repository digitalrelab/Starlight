import { appendFileSync, renameSync, statSync } from "node:fs";
import { join } from "node:path";
import { app } from "electron";

const MAX_BYTES = 1024 * 1024;

export const openLog = (name: string) => {
  const directory = app.getPath("logs");
  const file = join(directory, `${name}.log`);

  return (message: string, error: unknown) => {
    const [reason] = String(error).split("\n", 1);
    try {
      const size = statSync(file, { throwIfNoEntry: false })?.size ?? 0;
      if (size >= MAX_BYTES) renameSync(file, join(directory, `${name}.old.log`));
      appendFileSync(file, `${new Date().toISOString()} ${message}: ${reason}\n`);
    } catch (failure) {
      console.error(failure);
    }
  };
};
