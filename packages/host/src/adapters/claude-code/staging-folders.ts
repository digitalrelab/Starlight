import { lstatSync, rmdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { AgentWorkspace } from "@starlight/core";

const SETTINGS_FOLDER = ".claude";
const STAGING_FOLDER = ".cc-writes";
const PERSONAL_SETTINGS = join(homedir(), SETTINGS_FOLDER);

const removeIfEmpty = (settings: string) => {
  try {
    if (!lstatSync(settings).isDirectory()) return;
    rmdirSync(join(settings, STAGING_FOLDER));
    rmdirSync(settings);
  } catch {}
};

export const trackStagingFolders = ({ directory, gitDirectories }: AgentWorkspace) => {
  const shared = [directory, ...gitDirectories.map((gitDirectory) => dirname(gitDirectory))];
  const parents = new Set<string>();
  return {
    onCommand: (commandDirectory: string) => {
      for (const parent of [...shared, commandDirectory]) parents.add(join(parent, SETTINGS_FOLDER));
      parents.delete(PERSONAL_SETTINGS);
    },
    remove: () => parents.forEach(removeIfEmpty),
  };
};
