import { Folder01Icon, GitBranchIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { StartPlace } from "#renderer/features/projects/start-place.ts";

export const PLACES = {
  project: { icon: Folder01Icon, label: "Project files" },
  copy: { icon: GitBranchIcon, label: "Separate copy" },
} satisfies Record<StartPlace, unknown>;
