import type { Entry } from "@starlight/client";

export const nounOf = ({ kind }: Pick<Entry, "kind">) => {
  switch (kind) {
    case "file":
      return "file";
    case "directory":
      return "folder";
    default:
      return "item";
  }
};
