import type { ComparisonBase } from "@starlight/client";

export const baseLabel = (base: ComparisonBase) => {
  switch (base._tag) {
    case "Branch":
      return `Compared with ${base.name}`;
    case "Start":
      return "Since this copy was made";
    case "Head":
      return "Uncommitted changes";
  }
};
