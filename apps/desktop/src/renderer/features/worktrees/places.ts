import { FolderIcon, GitBranchIcon } from "@starlight/icons";
import type { StartPlace } from "#renderer/features/projects/start-place.ts";

export const PLACES = {
  project: { icon: FolderIcon, label: "Project files" },
  copy: { icon: GitBranchIcon, label: "Separate copy" },
} satisfies Record<StartPlace, unknown>;
