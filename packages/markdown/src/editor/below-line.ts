import type { Placement } from "@starlight/editor";

export const belowLine: Placement = (state, { to: at }, text) => {
  const { doc } = state;
  const line = doc.lineAt(at);
  const isBlank = line.text.trim() === "";
  const above = isBlank ? doc.line(Math.max(1, line.number - 1)) : line;
  const breaks = Number(!isBlank) + Number(above.text.trim() !== "");
  const from = isBlank ? line.from : line.to;
  const insert = state.toText("\n".repeat(breaks) + text);
  return { from, to: line.to, insert, caret: from + insert.length };
};
