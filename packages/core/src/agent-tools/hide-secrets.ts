import type { CommandOutput } from "#ports.ts";

const HIDDEN = "[hidden]";

interface Span {
  readonly start: number;
  readonly end: number;
}

const spansOf = (text: string, secret: string) => {
  const spans: Array<Span> = [];
  for (let start = text.indexOf(secret); start !== -1; start = text.indexOf(secret, start + 1)) {
    spans.push({ start, end: start + secret.length });
  }
  return spans;
};

const cutSpanOf = (text: string, secret: string): ReadonlyArray<Span> => {
  for (let end = Math.min(secret.length - 1, text.length); end > 0; end--) {
    if (text.startsWith(secret.slice(-end))) return [{ start: 0, end }];
  }
  return [];
};

export const hideSecrets = ({ text, cut }: CommandOutput, secrets: ReadonlyArray<string>) => {
  const spans = secrets
    .flatMap((secret) => [...(cut ? cutSpanOf(text, secret) : []), ...spansOf(text, secret)])
    .sort((a, b) => a.start - b.start);
  let shown = "";
  let position = 0;
  for (const { start, end } of spans) {
    if (start >= position) shown += text.slice(position, start) + HIDDEN;
    position = Math.max(position, end);
  }
  return (shown + text.slice(position)).toWellFormed();
};
