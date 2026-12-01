import type { AppDataUsage, DatabaseUsage } from "@starlight/contracts";

export interface DiskUsage {
  readonly renditions: number;
  readonly chats: number;
  readonly library: number;
  readonly other: number;
}

export const diskUsageOf = (files: AppDataUsage, { chats, library }: DatabaseUsage): DiskUsage => ({
  renditions: files.renditions,
  chats: files.chatFiles + chats,
  library,
  other: files.other + Math.max(0, files.database - chats - library),
});
