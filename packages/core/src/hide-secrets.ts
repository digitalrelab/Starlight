import type { CommandOutput } from "./ports.ts";

const HIDDEN = "[hidden]";

const NAME =
  "(?:password|passwd|passphrase|secret|credential|(?:api|access|private)[_-]?key|[\\w-]token|token(?=[\"']|\\s{0,4}=))[\\w-]{0,32}";

const VALUE = "(?:\"[^\"\\n]*\"?|'[^'\\n]*'?|[^\\s\"']+)";

const LIKELY_SECRETS = [
  /()-----BEGIN [A-Z ]{0,32}PRIVATE KEY(?: BLOCK)?-----[\s\S]*?(?:-----END [A-Z ]{0,32}PRIVATE KEY(?: BLOCK)?-----|$)/g,
  /(:\/\/[^\s/:@]{0,256}:)(?!\d{1,5}\/)[^\s"']{1,256}(?=@)/g,
  /(\b(?:set-)?cookie["']?\s{0,4}:\s{0,4})[^\n]+/gi,
  /(\bauthorization["']?\s{0,4}[:=]\s{0,4}["']?(?:(?:basic|bearer|digest|token)\s{1,4})?)[^\s"']+/gi,
  /(\bbearer\s{1,4})[\w.~+/=-]{8,}/gi,
  /()\b(?:gh[opsru]_|github_pat_|glpat-|sk[-_]|rk_|xox[a-z]-|npm_|hf_|pypi-|AKIA|ASIA|AIza|ya29\.|eyJ)[\w.-]{12,}/g,
  new RegExp(`(${NAME}["']?\\s{0,4}[:=](?![=>:])\\s{0,4})${VALUE}`, "gi"),
  new RegExp(`(--[\\w-]{0,32}(?:password|secret|token|key)\\s{1,4})${VALUE}`, "gi"),
];

const wholeSpansOf = (text: string, secret: string) => {
  const spans: Array<readonly [start: number, end: number]> = [];
  for (let start = text.indexOf(secret); start !== -1; start = text.indexOf(secret, start + 1)) {
    spans.push([start, start + secret.length]);
  }
  return spans;
};

const longestPart = (secret: string, isShown: (length: number) => boolean) => {
  let length = secret.length - 1;
  while (length > 0 && !isShown(length)) length--;
  return length;
};

const spansOf = ({ text, startCut, endCut }: CommandOutput, secret: string) => {
  const spans = wholeSpansOf(text, secret);
  if (startCut) spans.push([0, longestPart(secret, (length) => text.startsWith(secret.slice(-length)))]);
  if (endCut) {
    const length = longestPart(secret, (candidate) => text.endsWith(secret.slice(0, candidate)));
    spans.push([text.length - length, text.length]);
  }
  return spans.filter(([start, end]) => start < end);
};

export const hideSecrets = (output: CommandOutput, secrets: ReadonlyArray<string>) => {
  const { text } = output;
  const spans = secrets.flatMap((secret) => spansOf(output, secret)).sort(([a], [b]) => a - b);
  let shown = "";
  let position = 0;
  for (const [start, end] of spans) {
    if (start >= position) shown += text.slice(position, start) + HIDDEN;
    position = Math.max(position, end);
  }
  return (shown + text.slice(position)).toWellFormed();
};

export const hideLikelySecrets = (text: string) =>
  LIKELY_SECRETS.reduce((shown, pattern) => shown.replace(pattern, `$1${HIDDEN}`), text);
