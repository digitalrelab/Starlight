import { createHash } from "node:crypto";
import { join, sep } from "node:path";
import type { AppDataUsage } from "@starlight/contracts";
import { app } from "electron";
import { listFiles } from "./list-files.ts";

const DATA_KEY_LENGTH = 8;

const worktreesFor = (root: string) => {
  const parent = join(app.getPath("home"), ".starlight");
  if (app.isPackaged) return join(parent, "worktrees");
  const key = createHash("sha256").update(root).digest("hex").slice(0, DATA_KEY_LENGTH);
  return join(parent, "development-worktrees", key);
};

export const appData = () => {
  const root = app.getPath("userData");
  return {
    root,
    database: join(root, "starlight.db"),
    renditions: join(root, "previews"),
    login: (name: string) => join(root, `${name}-login`),
    agent: join(root, "agent"),
    chatFiles: join(root, "images"),
    logs: app.getPath("logs"),
    worktrees: worktreesFor(root),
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
