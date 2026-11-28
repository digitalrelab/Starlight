import { decodeNamedCharacterReference } from "decode-named-character-reference";

const ESCAPED = /\\([!-/:-@[-`{-~])/g;
const SAFE_URL = /^(?:https?|mailto):/i;
const SCHEME = /^[a-z][a-z\d+.-]*:/i;
const REPLACEMENT = "\uFFFD";

export const unescape = (text: string) => text.replace(ESCAPED, "$1");

export const destinationOf = (raw: string) => unescape(raw.startsWith("<") ? raw.slice(1, -1) : raw);

export const decodeEntity = (entity: string) => {
  const body = entity.slice(1, -1);
  if (!body.startsWith("#")) return decodeNamedCharacterReference(body) || entity;
  const isHex = body[1] === "x" || body[1] === "X";
  const code = Number.parseInt(body.slice(isHex ? 2 : 1), isHex ? 16 : 10);
  const isScalar = code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff);
  return isScalar ? String.fromCodePoint(code) : REPLACEMENT;
};

const OPEN_LINK = /!?\[((?:\\.|[^\\\]\n])*)(?:\](?:\([^)\n]*)?)?$/;

export const openLinkAsText = (text: string) => {
  const line = text.lastIndexOf("\n") + 1;
  const open = OPEN_LINK.exec(text.slice(line));
  return open ? text.slice(0, line + open.index) + open[1] : text;
};

export const safeUrl = (url: string) => (SAFE_URL.test(url) ? url : undefined);

export const relativePathOf = (url: string) => {
  if (SCHEME.test(url) || url.startsWith("/")) return undefined;
  const [path = ""] = url.split(/[?#]/, 1);
  if (path === "") return undefined;
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
};

const UNSAFE_IN_URL = /[\t\n\r ()<>%#?\\]/g;

const percentEncode = (char: string) => `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`;

export const relativeUrlOf = (path: string) => {
  const url = path.replace(UNSAFE_IN_URL, percentEncode);
  return SCHEME.test(url) ? `./${url}` : url;
};

export const autolinkUrl = (url: string) => {
  if (SCHEME.test(url)) return url;
  return url.includes("@") ? `mailto:${url}` : `https://${url}`;
};

export const referenceKey = (label: string) => label.trim().replace(/\s+/g, " ").toLowerCase();
