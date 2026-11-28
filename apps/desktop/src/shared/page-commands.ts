import { Channel } from "./channels.ts";

export const PAGE_COMMANDS = [
  Channel.commandPalette,
  Channel.createPalette,
  Channel.newFolder,
  Channel.projectSwitcher,
  Channel.settings,
  Channel.toggleHiddenFiles,
] as const;

export type PageCommand = (typeof PAGE_COMMANDS)[number];
