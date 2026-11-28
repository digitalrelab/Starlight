import type { UpdateChanges } from "@starlight/contracts";
import { net } from "electron";

const REQUEST_TIMEOUT_MS = 10_000;

const VERSION = /^## \[?(\d+\.\d+\.\d+[^\]\s]*)/;
const SECTION = /^### (.+)$/;
const ENTRY = /^[*-] (?:\*\*[^*]+:\*\* )?(.+)$/;
const REFERENCES = /(?:,? (?:closes )?\(?\[(?:#\d+|[0-9a-f]{7,})\]\([^)]*\)\)?)+$/;

const changelogUrl = (version: string) =>
  `https://raw.githubusercontent.com/digitalrelab/Starlight/v${version}/CHANGELOG.md`;

const toChange = (entry: string) => {
  const text = entry.replace(REFERENCES, "");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const readChanges = (changelog: string, installed: string): UpdateChanges | null => {
  const breaking: Array<string> = [];
  const features: Array<string> = [];
  const fixes: Array<string> = [];
  let since: string | null = null;
  let section = fixes;

  for (const line of changelog.split("\n")) {
    if (VERSION.exec(line)?.[1] === installed) {
      since = installed;
      break;
    }
    const title = SECTION.exec(line)?.[1];
    if (title) {
      section = title.endsWith("BREAKING CHANGES") ? breaking : title === "Features" ? features : fixes;
      continue;
    }
    const entry = ENTRY.exec(line)?.[1];
    if (entry) section.push(toChange(entry));
  }

  const highlights = [...new Set([...breaking, ...features])];
  return highlights.length + fixes.length > 0 ? { since, features: highlights, fixes } : null;
};

export const fetchChanges = async (version: string, installed: string) => {
  const response = await net.fetch(changelogUrl(version), {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  return response.ok ? readChanges(await response.text(), installed) : null;
};
