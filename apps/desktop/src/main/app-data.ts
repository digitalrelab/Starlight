import { join, sep } from "node:path";
import type { AppDataUsage } from "@starlight/contracts";
import { app } from "electron";
import { listFiles } from "./list-files.ts";

export const appData = () => {
  const root = app.getPath("userData");
  return {
    root,
    database: join(root, "starlight.db"),
    renditions: join(root, "previews"),
    login: join(root, "starchive-login"),
    agent: join(root, "agent"),
    chatFiles: join(root, "images"),
    logs: app.getPath("logs"),
    worktrees: join(app.getPath("home"), ".starlight", "worktrees"),
  };
};

export const measureAppData = async (): Promise<AppDataUsage> => {
  const { root, database, renditions, chatFiles } = appData();
  const usage = { renditions: 0, chatFiles: 0, database: 0, other: 0 };
  for (const { path, size } of await listFiles(root)) {
    if (path.startsWith(renditions + sep)) usage.renditions += size;
    else if (path.startsWith(chatFiles + sep)) usage.chatFiles += size;
    else if (path.startsWith(database)) usage.database += size;
    else usage.other += size;
  }
  return usage;
};
