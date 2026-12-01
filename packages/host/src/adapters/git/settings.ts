import { Array as Arr } from "effect";

interface GitSetting {
  readonly key: string;
  readonly value: string;
}

export type GitUse = "history" | "files" | "copy";

export const LIST_KNOWN_SETTINGS = ["--git-dir=/dev/null", "help", "--config"];
export const LIST_SETTINGS = ["config", "--list", "--null", "--show-scope"];

const KNOWN_SECTION = /^[a-z0-9-]+(?=\.)/gm;

const USER_SCOPES = new Set(["system", "global", "command"]);

const UNLISTED_SECTIONS = ["hook", "trailer"];

const HELPER_SECTIONS = new Set([
  "annex",
  "cinnabar",
  "codecommit",
  "filter",
  "gcrypt",
  "git-crypt",
  "lfs",
  "transcrypt",
]);

const CONNECTION_SETTINGS = new Set([
  "core.askpass",
  "core.gitproxy",
  "core.sshcommand",
  "credential.*",
  "http.*",
  "protocol.*",
  "remote.proxy",
  "remote.proxyauthmethod",
  "remote.receivepack",
  "remote.uploadpack",
  "ssh.*",
]);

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
  "credential.usehttppath",
  "credential.username",
  "diff.*",
  "difftool.*",
  "extensions.objectformat",
  "extensions.partialclone",
  "extensions.refstorage",
  "extensions.relativeworktrees",
  "extensions.worktreeconfig",
  "feature.manyfiles",
  "fetch.prune",
  "filter.required",
  "gc.auto",
  "gpg.*",
  "gui.*",
  "http.lowspeedlimit",
  "http.lowspeedtime",
  "http.postbuffer",
  "http.version",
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
  "protocol.version",
  "pull.ff",
  "pull.rebase",
  "push.autosetupremote",
  "push.default",
  "rebase.*",
  "remote.fetch",
  "remote.gh-resolved",
  "remote.partialclonefilter",
  "remote.promisor",
  "remote.prune",
  "remote.pushurl",
  "remote.tagopt",
  "remote.url",
  "rerere.*",
  "sequence.editor",
  "submodule.active",
  "submodule.url",
  "tag.gpgsign",
  "url.insteadof",
  "url.pushinsteadof",
  "user.*",
]);

const LFS_FILTERS = new Set([
  "filter.lfs.clean=git-lfs clean -- %f",
  "filter.lfs.process=git-lfs filter-process",
  "filter.lfs.process=git-lfs filter-process --skip",
  "filter.lfs.smudge=git-lfs smudge -- %f",
  "filter.lfs.smudge=git-lfs smudge --skip -- %f",
]);

const SSH_WITH_KEY = /^ssh(?: -i (["']?)[\w~./][\w~./@+-]*\1| -o IdentitiesOnly=yes| -F \/dev\/null)*$/;

const sectionOf = ({ key }: GitSetting) => key.slice(0, key.indexOf("."));

const isIn = (settings: ReadonlySet<string>, setting: GitSetting) => {
  const section = sectionOf(setting);
  const variable = setting.key.slice(setting.key.lastIndexOf(".") + 1);
  return settings.has(`${section}.*`) || settings.has(`${section}.${variable}`);
};

const isSafe = (setting: GitSetting) =>
  isIn(SAFE_SETTINGS, setting) ||
  LFS_FILTERS.has(`${setting.key}=${setting.value}`) ||
  (setting.key === "core.sshcommand" && SSH_WITH_KEY.test(setting.value));

const canTurnOff = ({ key }: GitSetting) => key.startsWith("alias.") && !key.includes("=");

const isBlocking = (setting: GitSetting, use: GitUse) => {
  if (isSafe(setting) || canTurnOff(setting)) return false;
  if (HELPER_SECTIONS.has(sectionOf(setting))) return use !== "history";
  return use === "copy" || !isIn(CONNECTION_SETTINGS, setting);
};

const parseSetting = (entry: string): GitSetting => {
  const [key = "", ...value] = entry.split("\n");
  return { key, value: value.join("\n") };
};

export const parseCheckedSections = (known: string): ReadonlySet<string> | null => {
  const sections: ReadonlyArray<string> = known.toLowerCase().match(KNOWN_SECTION) ?? [];
  return sections.includes("core") ? new Set([...sections, ...UNLISTED_SECTIONS, ...HELPER_SECTIONS]) : null;
};

export const checkSettings = (listed: string, checkedSections: ReadonlySet<string>, use: GitUse) => {
  const settings = Arr.chunksOf(listed.split("\0"), 2)
    .flatMap(([scope, entry]) => (entry === undefined || USER_SCOPES.has(scope) ? [] : [parseSetting(entry)]))
    .filter((setting) => checkedSections.has(sectionOf(setting)));
  return {
    blocked: settings.some((setting) => isBlocking(setting, use)),
    turnOff: settings.filter(canTurnOff).flatMap(({ key }) => ["-c", `${key}=`]),
  };
};
