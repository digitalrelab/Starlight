import { Channel } from "#shared/channels.ts";
import { COMMAND_PALETTE_KEY, CREATE_PALETTE_KEY } from "#shared/command-palette.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";
import { defineStore } from "#renderer/lib/store.ts";

export const COMMAND_PALETTE_SHORTCUT = ["Meta", COMMAND_PALETTE_KEY];
export const CREATE_PALETTE_SHORTCUT = ["Meta", CREATE_PALETTE_KEY];

type Mode = "search" | "create";

export const palette = {
  isOpen: defineStore(false),
  mode: defineStore<Mode>("search"),
  query: defineStore(""),
};

const open = (mode: Mode, text: string) => {
  palette.mode.set(mode);
  palette.query.set(text);
  palette.isOpen.set(true);
};

export const openCommandPalette = (text = "") => open("search", text);

export const openCreatePalette = () => open("create", "");

const toggle = (mode: Mode) =>
  palette.isOpen.get() && palette.mode.get() === mode ? palette.isOpen.set(false) : open(mode, "");

onMainMessage(Channel.commandPalette, () => toggle("search"));
onMainMessage(Channel.createPalette, () => toggle("create"));
