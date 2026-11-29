import type { GitSetting } from "@starlight/contracts";
import { Array as Arr } from "effect";

export const LIST_SETTINGS = ["config", "--list", "--null", "--show-scope"];

const USER_SCOPES = new Set(["system", "global", "command"]);

const SAFE_SETTINGS = new Set([
  "branch.*",
  "commit.gpgsign",
  "core.autocrlf",
  "core.bare",
  "core.eol",
  "core.filemode",
  "core.fsmonitor",
  "core.hookspath",
  "core.ignorecase",
  "core.logallrefupdates",
  "core.longpaths",
  "core.precomposeunicode",
  "core.repositoryformatversion",
  "core.safecrlf",
  "core.sparsecheckout",
  "core.sparsecheckoutcone",
  "core.symlinks",
  "core.untrackedcache",
  "core.worktree",
  "extensions.objectformat",
  "extensions.refstorage",
  "extensions.relativeworktrees",
  "extensions.worktreeconfig",
  "fetch.prune",
  "lfs.access",
  "lfs.locksverify",
  "lfs.repositoryformatversion",
  "pull.ff",
  "pull.rebase",
  "push.autosetupremote",
  "push.default",
  "remote.fetch",
  "remote.gh-resolved",
  "remote.prune",
  "remote.pushurl",
  "remote.tagopt",
  "remote.url",
  "submodule.active",
  "submodule.url",
  "tag.gpgsign",
  "user.*",
]);

const isSafe = (key: string) => {
  const section = key.slice(0, key.indexOf("."));
  const variable = key.slice(key.lastIndexOf(".") + 1);
  return SAFE_SETTINGS.has(`${section}.*`) || SAFE_SETTINGS.has(`${section}.${variable}`);
};

const parseSetting = (entry: string): GitSetting => {
  const [key = "", ...value] = entry.split("\n");
  return { key, value: value.join("\n") };
};

export const unsafeSettings = (listed: string): ReadonlyArray<GitSetting> => {
  const entries = Arr.chunksOf(listed.split("\0"), 2).flatMap(([scope, entry]) =>
    entry === undefined || USER_SCOPES.has(scope) ? [] : [entry],
  );
  return [...new Set(entries)].map(parseSetting).filter(({ key }) => !isSafe(key));
};
