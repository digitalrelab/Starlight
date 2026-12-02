import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { AgentWorkspace } from "@starlight/core";
import { Option } from "effect";

const FILE_NAMES = ["AGENTS.md", "CLAUDE.md"];

const instructionsIn = async (directory: string) => {
  for (const name of FILE_NAMES) {
    const path = join(directory, name);
    const text = (await readFile(path, "utf8").catch(() => "")).trim();
    if (text) return { path, text };
  }
  return undefined;
};

export const projectInstructionsFor = async (workspace: Option.Option<AgentWorkspace>) => {
  if (Option.isNone(workspace)) return [];
  const { directory, gitDirectories } = workspace.value;
  const files = await Promise.all([...new Set([directory, ...gitDirectories])].map(instructionsIn));
  return files.flatMap((file) =>
    file === undefined
      ? []
      : [`The project's instructions in ${file.path}, which you must follow:\n\n${file.text}`],
  );
};
