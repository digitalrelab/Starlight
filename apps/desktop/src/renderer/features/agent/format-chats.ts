import { formatCount } from "#renderer/lib/format.ts";

export const formatChats = (chatCount: number, draftCount: number) =>
  [
    ...(chatCount > 0 ? [formatCount(chatCount, "chat")] : []),
    ...(draftCount > 0 ? [formatCount(draftCount, "draft")] : []),
  ].join(" and ");
