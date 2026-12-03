const SEPARATORS = /[\s/\\:\p{Cc}]+/gu;
const EDGES = /^[\s.]+|[\s.,;]+$/g;
const SHORTENED = /^(?:.{1,48}(?=\s|$)|.{0,48})/u;

const trimmed = (name: string) => name.replace(EDGES, "");

export const fileNameOf = (title: string) => {
  const [shortened = ""] = SHORTENED.exec(trimmed(title.replace(SEPARATORS, " "))) ?? [];
  return trimmed(shortened);
};
