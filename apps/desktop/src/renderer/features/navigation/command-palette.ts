import { createStore } from "@starlight/store";
import { Channel } from "#shared/channels.ts";
import { COMMAND_PALETTE_KEY, CREATE_PALETTE_KEY, PROJECT_SWITCHER_KEY } from "#shared/menu-keys.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";
import { defineLauncher } from "./launchers.ts";

export const COMMAND_PALETTE_SHORTCUT = ["Meta", COMMAND_PALETTE_KEY];
export const CREATE_PALETTE_SHORTCUT = ["Meta", CREATE_PALETTE_KEY];
export const PROJECT_SWITCHER_SHORTCUT = ["Meta", PROJECT_SWITCHER_KEY];

type Mode = "search" | "create" | "projects";

export const commandPalette = {
  isOpen: defineLauncher(),
  mode: createStore<Mode>("search"),
  query: createStore(""),
};

const open = (mode: Mode, text: string) => {
  commandPalette.mode.set(mode);
  commandPalette.query.set(text);
  commandPalette.isOpen.set(true);
};

export const openCommandPalette = (text = "") => open("search", text);

export const openCreatePalette = () => open("create", "");

export const openProjectSwitcher = () => open("projects", "");

const toggle = (mode: Mode) =>
  commandPalette.isOpen.get() && commandPalette.mode.get() === mode
    ? commandPalette.isOpen.set(false)
    : open(mode, "");

onMainMessage(Channel.commandPalette, () => toggle("search"));
onMainMessage(Channel.createPalette, () => toggle("create"));
onMainMessage(Channel.projectSwitcher, () => toggle("projects"));
