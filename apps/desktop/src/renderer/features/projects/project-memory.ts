import { type EntryRef, entryRef, type Project } from "@starlight/client";
import { linkOptions } from "@tanstack/react-router";
import { anyString, defineStored, defineStoredFamily, json } from "#renderer/lib/storage.ts";

const SEPARATOR = ",";

const locations = defineStoredFamily((projectId) => `project-location.${projectId}`, anyString, "");
const directories = defineStoredFamily(
  (projectId) => `project-directory.${projectId}`,
  json((value): EntryRef | null => {
    const { source, id } = (value ?? {}) as Record<string, unknown>;
    return typeof source === "string" && typeof id === "string" ? entryRef(source, id) : null;
  }),
  null,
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
  directories(projectId).set(null);
};

export const lastDirectory = directories;

export const rememberDirectory = (projectId: string, directory: EntryRef) =>
  directories(projectId).set(directory);

export const rememberLocation = (projectId: string, href: string) => {
  locations(projectId).set(href);
  const ids = recentIds();
  if (ids[0] !== projectId) setRecent([projectId, ...ids.filter((id) => id !== projectId)]);
};
