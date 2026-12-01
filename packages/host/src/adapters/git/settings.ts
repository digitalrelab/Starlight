import type { GitSetting } from "@starlight/contracts";
import { Array as Arr } from "effect";

export const LIST_SETTINGS = ["config", "--list", "--null", "--show-scope"];

const USER_SCOPES = new Set(["system", "global", "command"]);

const SAFE_SETTINGS = new Set([
  "advice.*",
  "branch.*",
  "color.*",
  "commit.gpgsign",
  "commit.template",
  "core.autocrlf",
  "core.bare",
  "core.commitgraph",
  "core.editor",
  "core.eol",
  "core.filemode",
  "core.fsmonitor",
  "core.hookspath",
  "core.ignorecase",
  "core.logallrefupdates",
  "core.longpaths",
  "core.multipackindex",
  "core.pager",
  "core.precomposeunicode",
  "core.preloadindex",
  "core.quotepath",
  "core.repositoryformatversion",
  "core.safecrlf",
  "core.sparsecheckout",
  "core.sparsecheckoutcone",
  "core.symlinks",
  "core.untrackedcache",
  "core.whitespace",
  "core.worktree",
  "diff.*",
  "difftool.*",
  "extensions.objectformat",
  "extensions.refstorage",
  "extensions.relativeworktrees",
  "extensions.worktreeconfig",
  "feature.manyfiles",
  "fetch.prune",
  "filter.required",
  "gc.auto",
  "git-town.*",
  "gitbutler.*",
  "gitflow.*",
  "gpg.*",
  "gui.*",
  "index.threads",
  "index.version",
  "interactive.*",
  "lfs.access",
  "lfs.locksverify",
  "lfs.repositoryformatversion",
  "maintenance.auto",
  "maintenance.strategy",
  "merge.*",
  "mergetool.*",
  "pager.*",
  "pull.ff",
  "pull.rebase",
  "push.autosetupremote",
  "push.default",
  "rebase.*",
  "remote.fetch",
  "remote.gh-resolved",
  "remote.prune",
  "remote.pushurl",
  "remote.tagopt",
  "remote.url",
  "rerere.*",
  "sequence.editor",
  "submodule.active",
  "submodule.url",
  "tag.gpgsign",
  "user.*",
  "vp.*",
]);

const LFS_FILTERS = new Map([
  ["filter.lfs.clean", ["git-lfs clean -- %f"]],
  ["filter.lfs.smudge", ["git-lfs smudge -- %f", "git-lfs smudge --skip -- %f"]],
  ["filter.lfs.process", ["git-lfs filter-process", "git-lfs filter-process --skip"]],
]);

export const isSafe = ({ key, value }: GitSetting) => {
  const section = key.slice(0, key.indexOf("."));
  const variable = key.slice(key.lastIndexOf(".") + 1);
  return (
    SAFE_SETTINGS.has(`${section}.*`) ||
    SAFE_SETTINGS.has(`${section}.${variable}`) ||
    LFS_FILTERS.get(key)?.includes(value) === true
  );
};

const isSame = (a: GitSetting, b: GitSetting) => a.key === b.key && a.value === b.value;

export const mergeSettings = (settings: ReadonlyArray<GitSetting>) => Arr.dedupeWith(settings, isSame);

export const withoutSettings = (settings: ReadonlyArray<GitSetting>, others: ReadonlyArray<GitSetting>) =>
  settings.filter((setting) => !others.some((other) => isSame(setting, other)));

export const isFilter = ({ key }: GitSetting) => key.startsWith("filter.");

const parseSetting = (entry: string): GitSetting => {
  const [key = "", ...value] = entry.split("\n");
  return { key, value: value.join("\n") };
};

export const unsafeSettings = (listed: string): ReadonlyArray<GitSetting> => {
  const entries = Arr.chunksOf(listed.split("\0"), 2).flatMap(([scope, entry]) =>
    entry === undefined || USER_SCOPES.has(scope) ? [] : [entry],
  );
  return [...new Set(entries)].map(parseSetting).filter((setting) => !isSafe(setting));
};
