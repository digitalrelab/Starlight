import { defineStoredFamily, oneOf } from "#renderer/lib/storage.ts";

export const startInCopy = defineStoredFamily(
  (projectId) => `start-in-copy.${projectId}`,
  oneOf(["yes", "no"]),
  "no",
);
