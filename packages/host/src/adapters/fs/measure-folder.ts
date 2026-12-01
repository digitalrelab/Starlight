import { Effect } from "effect";
import { output } from "#adapters/command.ts";

const BLOCK_BYTES = 1024;
const TIMEOUT_MS = 120_000;

export const measureFolder = (path: string) =>
  output("/usr/bin/du", ["-skx", path], { timeout: TIMEOUT_MS }).pipe(
    Effect.map((total) => Number.parseInt(total, 10) * BLOCK_BYTES),
    Effect.filterOrFail(Number.isFinite, () => new Error("The folder's size couldn't be read.")),
  );
