import { useStore } from "@starlight/store";
import { defineStored, defineStoredFamily, oneOf } from "#renderer/lib/storage.ts";

export const START_PLACES = ["project", "copy"] as const;

export type StartPlace = (typeof START_PLACES)[number];

export const PROJECT_START_PLACES = ["default", ...START_PLACES] as const;

export const defaultStartPlace = defineStored("start-place", oneOf(START_PLACES), "project");

export const projectStartPlace = defineStoredFamily(
  (projectId) => `project-start-place.${projectId}`,
  oneOf(PROJECT_START_PLACES),
  "default",
);

export const useStartPlace = (projectId: string): StartPlace => {
  const defaultPlace = useStore(defaultStartPlace);
  const place = useStore(projectStartPlace(projectId));
  return place === "default" ? defaultPlace : place;
};
