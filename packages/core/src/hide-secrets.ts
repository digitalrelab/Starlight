import type { CommandOutput } from "./ports.ts";

export const HIDDEN = "[hidden]";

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
