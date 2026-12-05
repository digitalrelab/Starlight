import type { Stats } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { basename, join } from "node:path";
import { type FolderPlace, localRef, type SuggestedFolder } from "@starlight/contracts";
import { app } from "electron";

const PLACES = ["desktop", "documents", "downloads"] as const;
const CODE_PARENTS = [
  "Developer",
  "Projects",
  "projects",
  "Code",
  "code",
  "dev",
  "src",
  "repos",
  "workspace",
  "GitHub",
  join("source", "repos"),
];
const CODE_LIMIT = 3;

const statOf = (path: string) => stat(path).catch(() => null);

const identityOf = ({ dev, ino }: Stats) => `${dev}:${ino}`;

const suggestion = (path: string, place: FolderPlace): SuggestedFolder => ({
  ref: localRef(path),
  name: basename(path),
  place,
});

const pathOf = (place: (typeof PLACES)[number]) => {
  try {
    return app.getPath(place);
  } catch {
    return null;
  }
};

const placeAt = async (place: (typeof PLACES)[number]) => {
  const path = pathOf(place);
  if (!path) return null;
  const stats = await statOf(path);
  return stats?.isDirectory() ? suggestion(path, place) : null;
};

const repositoriesIn = async (parent: string) => {
  const entries = await readdir(parent, { withFileTypes: true }).catch(() => []);
  const found = await Promise.all(
    entries
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
      .map(async ({ name }) => {
        const path = join(parent, name);
        const git = await statOf(join(path, ".git"));
        return git ? { path, changed: git.mtimeMs } : null;
      }),
  );
  return found.filter((repository) => repository !== null);
};

const recentRepositories = async (home: string) => {
  const parents = await Promise.all(
    CODE_PARENTS.map(async (name) => {
      const path = join(home, name);
      const stats = await statOf(path);
      return stats?.isDirectory() ? { path, identity: identityOf(stats) } : null;
    }),
  );
  const seen = new Set<string>();
  const unique = parents.flatMap((parent) => {
    if (!parent || seen.has(parent.identity)) return [];
    seen.add(parent.identity);
    return [parent.path];
  });
  const repositories = (await Promise.all(unique.map(repositoriesIn))).flat();
  return repositories
    .toSorted((a, b) => b.changed - a.changed)
    .slice(0, CODE_LIMIT)
    .map(({ path }) => suggestion(path, "code"));
};

export const suggestFolders = async (): Promise<ReadonlyArray<SuggestedFolder>> => {
  const [places, code] = await Promise.all([
    Promise.all(PLACES.map(placeAt)),
    recentRepositories(app.getPath("home")),
  ]);
  return [...places.filter((place) => place !== null), ...code];
};
