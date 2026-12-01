import { lstatSync, rmdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { AgentCommand } from "@starlight/contracts";
import type { AgentWorkspace } from "@starlight/core";

const SETTINGS_FOLDER = ".claude";
const STAGING_FOLDER = ".cc-writes";
const PERSONAL_SETTINGS = join(homedir(), SETTINGS_FOLDER);

const removeIfEmpty = (directory: string) => {
  const settings = join(directory, SETTINGS_FOLDER);
  try {
    if (settings === PERSONAL_SETTINGS || !lstatSync(settings).isDirectory()) return;
    rmdirSync(join(settings, STAGING_FOLDER));
    rmdirSync(settings);
  } catch {}
};

export const trackStagingFolders = ({ directory, gitDirectories }: AgentWorkspace) => {
  const directories = new Set<string>();
  return {
    onCommand: (command: AgentCommand) => {
      for (const each of [directory, ...gitDirectories.map((path) => dirname(path)), command.directory]) {
        directories.add(each);
      }
    },
    remove: () => directories.forEach(removeIfEmpty),
  };
};
