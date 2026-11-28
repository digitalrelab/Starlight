import type { GitSetting } from "@starlight/contracts";

export const LIST_SETTINGS = ["config", "--list", "--null", "--show-scope"];

const USER_SCOPES = new Set(["system", "global", "command"]);

const SAFE_SECTIONS = new Set(["branch", "user"]);

const SAFE_VARIABLES: Readonly<Record<string, ReadonlyArray<string>>> = {
  commit: ["gpgsign"],
  core: [
    "autocrlf",
    "bare",
    "eol",
    "filemode",
    "fsmonitor",
    "hookspath",
    "ignorecase",
    "logallrefupdates",
    "longpaths",
    "precomposeunicode",
    "repositoryformatversion",
    "safecrlf",
    "sparsecheckout",
    "sparsecheckoutcone",
    "symlinks",
    "untrackedcache",
    "worktree",
  ],
  extensions: ["objectformat", "refstorage", "relativeworktrees", "worktreeconfig"],
  fetch: ["prune"],
  lfs: ["access", "locksverify", "repositoryformatversion"],
  pull: ["ff", "rebase"],
  push: ["autosetupremote", "default"],
  remote: ["fetch", "gh-resolved", "prune", "pushurl", "tagopt", "url"],
  submodule: ["active", "url"],
  tag: ["gpgsign"],
};

const isSafe = (key: string) => {
  const section = key.slice(0, key.indexOf("."));
  const variable = key.slice(key.lastIndexOf(".") + 1);
  return (
    SAFE_SECTIONS.has(section) ||
    (Object.hasOwn(SAFE_VARIABLES, section) && SAFE_VARIABLES[section]?.includes(variable) === true)
  );
};

const parseSetting = (entry: string): GitSetting => {
  const [key = "", ...value] = entry.split("\n");
  return { key, value: value.join("\n") };
};

export const unsafeSettings = (listed: string): ReadonlyArray<GitSetting> => {
  const fields = listed.split("\0");
  const entries = fields.filter((_, index) => index % 2 === 1 && !USER_SCOPES.has(fields[index - 1] ?? ""));
  return [...new Set(entries)].map(parseSetting).filter(({ key }) => !isSafe(key));
};
