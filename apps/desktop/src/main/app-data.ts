import { join, sep } from "node:path";
import type { DiskUsage } from "@starlight/contracts";
import { app } from "electron";
import { listFiles } from "./list-files.ts";

export const appData = () => {
  const root = app.getPath("userData");
  return {
    root,
    database: join(root, "starlight.db"),
    renditions: join(root, "previews"),
    agent: join(root, "agent"),
    chatFiles: join(root, "images"),
    logs: app.getPath("logs"),
    worktrees: join(app.getPath("home"), ".starlight", "worktrees"),
  };
};

export const measureAppData = async (): Promise<DiskUsage> => {
  const { root, database, renditions, chatFiles } = appData();
  const usage = { renditions: 0, library: 0, other: 0 };
  for (const { path, size } of await listFiles(root)) {
    if (path.startsWith(renditions + sep)) usage.renditions += size;
    else if (path.startsWith(database) || path.startsWith(chatFiles + sep)) usage.library += size;
    else usage.other += size;
  }
  return usage;
};
