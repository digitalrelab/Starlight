import type { AppDataUsage, DatabaseUsage } from "@starlight/contracts";

export const diskUsageOf = (files: AppDataUsage, { chats, used }: DatabaseUsage) => ({
  renditions: files.renditions,
  chats: files.chatFiles + chats,
  library: used - chats,
  other: files.other + Math.max(0, files.database - used),
});

export type DiskUsage = ReturnType<typeof diskUsageOf>;
