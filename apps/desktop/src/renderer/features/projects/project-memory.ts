import type { EntryRef, Project } from "@starlight/client";
import { linkOptions } from "@tanstack/react-router";
import {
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

export const rememberDirectory = (projectId: string, directory: EntryRef) =>
  directories(projectId).set(toDirectorySearch(directory));

export const useLastDirectory = (projectId: string | null) =>
  toDirectory(useStore(projectId === null ? noDirectory : directories(projectId)));

export const rememberLocation = (projectId: string, href: string) => {
  locations(projectId).set(href);
  recentProjects.touch(projectId);
};
