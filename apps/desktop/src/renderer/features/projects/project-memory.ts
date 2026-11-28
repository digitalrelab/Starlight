import type { EntryRef, Project } from "@starlight/client";
import { linkOptions } from "@tanstack/react-router";
import {
  type DirectorySearch,
  parseDirectorySearch,
  toDirectory,
  toDirectorySearch,
} from "#renderer/features/browser/directory-search.ts";
import { anyString, defineStored, defineStoredFamily, json } from "#renderer/lib/storage.ts";
import { useStore } from "#renderer/lib/store.ts";

const SEPARATOR = ",";

const locations = defineStoredFamily((projectId) => `project-location.${projectId}`, anyString, "");
const directories = defineStoredFamily(
  (projectId) => `project-directory.${projectId}`,
  json((value): DirectorySearch =>
    typeof value === "object" && value !== null ? parseDirectorySearch(value) : {},
  ),
  {},
);
const recent = defineStored("recent-projects", anyString, "");

const recentIds = () => recent.get().split(SEPARATOR).filter(Boolean);

const setRecent = (ids: ReadonlyArray<string>) => recent.set(ids.join(SEPARATOR));

export const projectDestination = (projectId: string) => {
  const href = locations(projectId).get();
  return { ...linkOptions({ to: "/p/$projectId", params: { projectId } }), ...(href ? { href } : {}) };
};

export const byRecentUse = (projects: ReadonlyArray<Project>) => {
  const ids = recentIds();
  const rank = (project: Project) => {
    const index = ids.indexOf(project.id);
    return index === -1 ? ids.length : index;
  };
  return projects.toSorted((a, b) => rank(a) - rank(b));
};

export const forgetProject = (projectId: string) => {
  setRecent(recentIds().filter((id) => id !== projectId));
  locations(projectId).set("");
  directories(projectId).set({});
};

export const rememberDirectory = (projectId: string, directory: EntryRef) =>
  directories(projectId).set(toDirectorySearch(directory));

export const useLastDirectory = (projectId: string) => toDirectory(useStore(directories(projectId)));

export const rememberLocation = (projectId: string, href: string) => {
  locations(projectId).set(href);
  const ids = recentIds();
  if (ids[0] !== projectId) setRecent([projectId, ...ids.filter((id) => id !== projectId)]);
};
