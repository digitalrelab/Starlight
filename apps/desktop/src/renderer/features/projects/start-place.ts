import { defineStoredFamily, oneOf } from "#renderer/lib/storage.ts";

export const START_PLACES = ["project", "copy"] as const;

export type StartPlace = (typeof START_PLACES)[number];

export const lastStartPlace = defineStoredFamily(
  (projectId) => `project-start-place.${projectId}`,
  oneOf(START_PLACES),
  "project",
);
