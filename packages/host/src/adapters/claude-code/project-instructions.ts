import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { AgentWorkspace } from "@starlight/core";
import { Option } from "effect";

const FILE_NAMES = ["AGENTS.md", "CLAUDE.md"];

export const projectInstructionsFor = async (workspace: Option.Option<AgentWorkspace>) => {
  if (Option.isNone(workspace)) return [];
  for (const name of FILE_NAMES) {
    const path = join(workspace.value.directory, name);
    const text = (await readFile(path, "utf8").catch(() => "")).trim();
    if (text) return [`The project's instructions in ${path}, which you must follow:\n\n${text}`];
  }
  return [];
};
