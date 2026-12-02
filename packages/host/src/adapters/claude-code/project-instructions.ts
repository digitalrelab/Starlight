import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { AgentWorkspace } from "@starlight/core";
import { Option } from "effect";

const FILE_NAMES = ["AGENTS.md", "CLAUDE.md"];

const firstFileIn = async (directory: string) => {
  for (const name of FILE_NAMES) {
    const path = join(directory, name);
    const text = await readFile(path, "utf8").catch(() => undefined);
    if (text?.trim()) return { path, text: text.trim() };
  }
  return undefined;
};

export const projectInstructionsFor = async (
  workspace: Option.Option<AgentWorkspace>,
): Promise<ReadonlyArray<string>> => {
  if (Option.isNone(workspace)) return [];
  const { directory, gitDirectories } = workspace.value;
  const files = await Promise.all([...new Set([directory, ...gitDirectories])].map(firstFileIn));
  return files.flatMap((file) =>
    file === undefined
      ? []
      : [`The project's instructions in ${file.path}, which you must follow:\n\n${file.text}`],
  );
};
