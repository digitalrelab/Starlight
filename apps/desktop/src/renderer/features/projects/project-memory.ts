import type { Project } from "@starlight/client";
import { linkOptions } from "@tanstack/react-router";
import {
  directoryKey,
  type DirectorySearch,
  parseDirectorySearch,
  toDirectory,
  toDirectorySearch,
} from "#renderer/features/browser/directory-search.ts";
import { defineRecents } from "#renderer/lib/recents.ts";
import { anyString, defineStoredFamily, json } from "#renderer/lib/storage.ts";
import { defineStore, useStore } from "#renderer/lib/store.ts";

const locations = defineStoredFamily((projectId) => `project-location.${projectId}`, anyString, "");
const directories = defineStoredFamily(
  (projectId) => `project-directory.${projectId}`,
  json((value): DirectorySearch =>
    typeof value === "object" && value !== null ? parseDirectorySearch(value) : {},
  ),
  {},
);
const noDirectory = defineStore<DirectorySearch>({});
const recentProjects = defineRecents("recent-projects");

export const projectDestination = (projectId: string) => {
  const href = locations(projectId).get();
  return { ...linkOptions({ to: "/p/$projectId", params: { projectId } }), ...(href ? { href } : {}) };
};

export const byRecentUse = (projects: ReadonlyArray<Project>) =>
  recentProjects.sort(projects, ({ id }) => id);

export const forgetPlace = (projectId: string) => {
  locations(projectId).set("");
  directories(projectId).set({});
};

export const forgetProject = (projectId: string) => {
  recentProjects.forget(projectId);
  forgetPlace(projectId);
};

export const useLastDirectory = (projectId: string | null) =>
  toDirectory(useStore(projectId === null ? noDirectory : directories(projectId)));

interface Page {
  readonly href: string;
  readonly search: Parameters<typeof parseDirectorySearch>[0];
}

const directoryOf = ({ search }: Page) => toDirectory(parseDirectorySearch(search));

export const rememberPage = (projectId: string, page: Page) => {
  const directory = directoryOf(page);
  locations(projectId).set(page.href);
  if (directory) directories(projectId).set(toDirectorySearch(directory));
  recentProjects.touch(projectId);
};

export const forgetPage = (projectId: string | null, page: Page) => {
  for (const id of recentProjects.ids()) if (locations(id).get() === page.href) locations(id).set("");
  if (projectId === null) return;
  const directory = directories(projectId);
  if (directoryKey(toDirectory(directory.get())) === directoryKey(directoryOf(page))) directory.set({});
};
