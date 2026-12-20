import type { Project } from "@starlight/client";
import { MOD_KEY } from "@starlight/keyboard";
import { createStore } from "@starlight/store";
import { Channel } from "#shared/channels.ts";
import { COMMAND_PALETTE, CREATE_PALETTE, PROJECT_SWITCHER } from "#shared/menu-commands.ts";
import { onMainMessage } from "#renderer/lib/main-messages.ts";
import { defineLauncher } from "./launchers.ts";

export const COMMAND_PALETTE_SHORTCUT = [MOD_KEY, COMMAND_PALETTE.key];
export const CREATE_PALETTE_SHORTCUT = [MOD_KEY, CREATE_PALETTE.key];
export const PROJECT_SWITCHER_SHORTCUT = [MOD_KEY, PROJECT_SWITCHER.key];

type Mode = "search" | "create" | "projects";

export type PaletteScope =
  | { readonly _tag: "Current" }
  | { readonly _tag: "All" }
  | { readonly _tag: "Project"; readonly id: string };

export const CURRENT_SCOPE: PaletteScope = { _tag: "Current" };

export const ALL_SCOPE: PaletteScope = { _tag: "All" };

export const commandPalette = {
  isOpen: defineLauncher(),
  mode: createStore<Mode>("search"),
  query: createStore(""),
  scope: createStore<PaletteScope>(CURRENT_SCOPE),
};

export const scopedProjectOf = (
  scope: PaletteScope,
  current: Project | null,
  projects: ReadonlyArray<Project>,
): Project | null => {
  if (scope._tag === "Current") return current;
  if (scope._tag === "All") return null;
  return projects.find(({ id }) => id === scope.id) ?? null;
};

export const toggleScope = () =>
  commandPalette.scope.set(commandPalette.scope.get()._tag === "Current" ? ALL_SCOPE : CURRENT_SCOPE);

const open = (mode: Mode, text: string) => {
  commandPalette.mode.set(mode);
  commandPalette.query.set(text);
  commandPalette.scope.set(CURRENT_SCOPE);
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
