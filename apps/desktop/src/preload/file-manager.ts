const NAMES: Partial<Record<NodeJS.Platform, string>> = { darwin: "Finder", win32: "File Explorer" };

export const fileManager = NAMES[process.platform] ?? "File Manager";
