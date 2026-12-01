import { createStore } from "@starlight/store";
import { Channel } from "#shared/channels.ts";
import { COMMAND_PALETTE_KEY, CREATE_PALETTE_KEY } from "#shared/menu-keys.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";
import { defineLauncher } from "./launchers.ts";

export const COMMAND_PALETTE_SHORTCUT = ["Meta", COMMAND_PALETTE_KEY];
export const CREATE_PALETTE_SHORTCUT = ["Meta", CREATE_PALETTE_KEY];

type Mode = "search" | "create";

export const commandPalette = {
  isOpen: defineLauncher(),
  mode: createStore<Mode>("search"),
  query: createStore(""),
  showsAllNeedsYou: createStore(false),
};

const open = (mode: Mode, text: string) => {
  commandPalette.mode.set(mode);
  commandPalette.query.set(text);
  commandPalette.showsAllNeedsYou.set(false);
  commandPalette.isOpen.set(true);
};

export const openCommandPalette = (text = "") => open("search", text);

export const openCreatePalette = () => open("create", "");

const toggle = (mode: Mode) =>
  commandPalette.isOpen.get() && commandPalette.mode.get() === mode
    ? commandPalette.isOpen.set(false)
    : open(mode, "");

onMainMessage(Channel.commandPalette, () => toggle("search"));
onMainMessage(Channel.createPalette, () => toggle("create"));
