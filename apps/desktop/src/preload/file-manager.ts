const NAMES: Partial<Record<NodeJS.Platform, string>> = { darwin: "Finder", win32: "File Explorer" };

export const fileManagerName = NAMES[process.platform] ?? "File Manager";
