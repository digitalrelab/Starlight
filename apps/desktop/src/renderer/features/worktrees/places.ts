import { Folder01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { StartPlace } from "#renderer/features/projects/start-place.ts";
import { SEPARATE_COPY } from "./separate-copy.ts";

export const PLACES = {
  project: { icon: Folder01Icon, label: "Project files" },
  copy: SEPARATE_COPY,
} as const satisfies Record<StartPlace, unknown>;
