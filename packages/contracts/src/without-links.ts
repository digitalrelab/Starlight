export const withoutLinks = (text: string) => {
  const marks = /\\.|[[\]\\]/g;
  const urlEnds = /[)\s]/g;
  let result = "";
  let copiedTo = 0;
  let labelStart = 0;
  let urlEnd = 0;
  for (let found = marks.exec(text); found; found = marks.exec(text)) {
    const [mark] = found;
    if (mark === "[" || (mark === "\\[" && labelStart === 0)) {
      labelStart = marks.lastIndex;
      continue;
    }
    if (mark.length > 1) continue;
    const start = labelStart;
    labelStart = 0;
    if (start === 0 || !text.startsWith("](", found.index)) continue;
    const urlStart = found.index + 2;
    if (urlEnd < urlStart) {
      urlEnds.lastIndex = urlStart;
      urlEnd = urlEnds.exec(text)?.index ?? text.length;
    }
    if (text[urlEnd] !== ")") continue;
    const label = text.slice(start, found.index).replace(/\\(.)/g, "$1");
    result += text.slice(copiedTo, start - 1) + label;
    copiedTo = urlEnd + 1;
    marks.lastIndex = copiedTo;
  }
  return result + text.slice(copiedTo);
};
