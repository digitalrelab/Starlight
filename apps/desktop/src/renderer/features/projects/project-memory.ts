import type { Project } from "@starlight/client";
import { createStore, useStore } from "@starlight/store";
import { linkOptions, type ParsedLocation } from "@tanstack/react-router";
import {
  directoryKey,
  type DirectorySearch,
  parseDirectorySearch,
  toDirectory,
  toDirectorySearch,
} from "#renderer/features/navigation/directory-search.ts";
import { pageHref } from "#renderer/features/navigation/opened-item.ts";
import { defineRecents } from "#renderer/lib/recents.ts";
import { anyString, defineStoredFamily, json } from "#renderer/lib/storage.ts";
import { lastStartPlace } from "./start-place.ts";

const locations = defineStoredFamily((projectId) => `project-location.${projectId}`, anyString, "");
const directories = defineStoredFamily(
  (projectId) => `project-directory.${projectId}`,
  json((value): DirectorySearch =>
    typeof value === "object" && value !== null ? parseDirectorySearch(value) : {},
  ),
  {},
);
const noDirectory = createStore<DirectorySearch>({});
const recentProjects = defineRecents("recent-projects");

export const projectDestination = (projectId: string) => {
  const href = locations(projectId).get();
  return {
    ...linkOptions({
      to: "/p/$projectId",
      params: { projectId },
      state: { enteredProject: projectId },
    }),
    ...(href ? { href } : {}),
  };
};

export const enterProject = recentProjects.touch;

export const byRecentUse = (projects: ReadonlyArray<Project>) =>
  recentProjects.sort(projects, ({ id }) => id);

export const latestProjectIn = (projects: ReadonlyArray<Project>) => byRecentUse(projects)[0];

export const useLatestProject = (projects: ReadonlyArray<Project>) =>
  useStore(recentProjects.order, () => latestProjectIn(projects));

export const forgetPlace = (projectId: string) => {
  locations(projectId).set("");
  directories(projectId).set({});
};

export const forgetProject = (projectId: string) => {
  recentProjects.forget(projectId);
  lastStartPlace(projectId).set("project");
  forgetPlace(projectId);
};

export const useLastDirectory = (projectId: string | null) =>
  toDirectory(useStore(projectId === null ? noDirectory : directories(projectId)));

export const useNewFileDirectory = (project: Project | null | undefined) =>
  useLastDirectory(project?.id ?? null) ?? project?.mounts[0]?.root ?? null;

const directoryOf = ({ search }: ParsedLocation) => toDirectory(parseDirectorySearch(search));

export const rememberLocation = (projectId: string, location: ParsedLocation) => {
  const directory = directoryOf(location);
  locations(projectId).set(pageHref(location.href));
  if (directory) directories(projectId).set(toDirectorySearch(directory));
  recentProjects.touch(projectId);
};

export const forgetLocation = (projectId: string, location: ParsedLocation) => {
  if (locations(projectId).get() === pageHref(location.href)) locations(projectId).set("");
  const directory = directories(projectId);
  if (directoryKey(toDirectory(directory.get())) === directoryKey(directoryOf(location))) directory.set({});
};
