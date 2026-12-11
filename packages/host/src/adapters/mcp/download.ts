import { extname } from "node:path";
import { GeneratedMediaType, MEDIA_EXTENSIONS } from "@starlight/contracts";
import type { McpMedia } from "@starlight/core";
import { Record, Schema } from "effect";

const MAX_BYTES = 1024 ** 3;

const TOO_LARGE = "The result is too large to keep";

const isMediaType = Schema.is(GeneratedMediaType);

const BY_EXTENSION = new Map<string, GeneratedMediaType>([
  ...Record.toEntries(MEDIA_EXTENSIONS).map(([type, extension]) => [`.${extension}`, type] as const),
  [".jpeg", "image/jpeg"],
]);

export const download = async (url: string, signal: AbortSignal): Promise<McpMedia> => {
  const target = new URL(url);
  if (target.protocol !== "https:") throw new Error("The result isn’t on a secure link");
  const response = await fetch(target, { signal });
  if (!response.ok) throw new Error(`Downloading the result failed with status ${response.status}`);
  if (Number(response.headers.get("content-length")) > MAX_BYTES) throw new Error(TOO_LARGE);
  const declared = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  const type =
    declared !== undefined && isMediaType(declared)
      ? declared
      : BY_EXTENSION.get(extname(target.pathname).toLowerCase());
  if (type === undefined) throw new Error("Starlight can’t keep this kind of media");
  const content = new Uint8Array(await response.arrayBuffer());
  if (content.byteLength > MAX_BYTES) throw new Error(TOO_LARGE);
  return { type, content };
};
