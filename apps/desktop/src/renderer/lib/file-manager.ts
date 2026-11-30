import { platform } from "./bridge.ts";

const NAMES: Readonly<Record<string, string>> = { darwin: "Finder", win32: "File Explorer" };

export const SHOW_IN_FILE_MANAGER = `Show in ${NAMES[platform] ?? "File Manager"}`;
