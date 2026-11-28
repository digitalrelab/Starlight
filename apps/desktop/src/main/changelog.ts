import type { UpdateChanges } from "@starlight/contracts";
import { net } from "electron";

const REQUEST_TIMEOUT_MS = 10_000;

const SECTION = /^### (.+)$/;
const ENTRY = /^\* (?:\*\*[^*]+:\*\* )?(.+)$/;
const REFERENCES = /(?:,? (?:closes )?\(?\[(?:[^\]]*#\d+|[0-9a-f]{7,})\]\([^)]*\)\)?)+$/;

const changelogUrl = (version: string) =>
  `https://raw.githubusercontent.com/digitalrelab/Starlight/v${version}/CHANGELOG.md`;

const toChange = (entry: string) => {
  const text = entry.replace(REFERENCES, "");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const readChanges = (changelog: string, installed: string): UpdateChanges | null => {
  const end = changelog.indexOf(`\n## [${installed}]`);
  const since = end === -1 ? null : installed;
  const breaking: Array<string> = [];
  const features: Array<string> = [];
  const fixes: Array<string> = [];
  const sections = new Map([
    ["⚠ BREAKING CHANGES", breaking],
    ["Features", features],
  ]);
  let section = fixes;

  for (const line of (since ? changelog.slice(0, end) : changelog).split("\n")) {
    const title = SECTION.exec(line)?.[1];
    if (title) section = sections.get(title) ?? fixes;
    const entry = ENTRY.exec(line)?.[1];
    if (!entry) continue;
    const change = toChange(entry);
    if (!breaking.includes(change)) section.push(change);
  }

  return breaking.length + features.length + fixes.length > 0
    ? { since, features: [...breaking, ...features], fixes }
    : null;
};

export const fetchChanges = async (version: string, installed: string) => {
  const url = changelogUrl(version);
  const response = await net.fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Couldn't download ${url} (HTTP ${response.status}).`);
  return readChanges(await response.text(), installed);
};
