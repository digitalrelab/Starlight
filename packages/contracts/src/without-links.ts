export const withoutLinks = (text: string) => {
  const labels = /\[((?:\\.|[^[\]\\])*)(\]\()?/g;
  const urlEnds = /[)\s]/g;
  let result = "";
  let copiedTo = 0;
  let urlEnd = 0;
  for (let found = labels.exec(text); found; found = labels.exec(text)) {
    const [, label = "", hasUrl] = found;
    if (!hasUrl) continue;
    if (urlEnd < labels.lastIndex) {
      urlEnds.lastIndex = labels.lastIndex;
      urlEnd = urlEnds.exec(text)?.index ?? text.length;
    }
    if (text[urlEnd] !== ")") continue;
    result += text.slice(copiedTo, found.index) + label.replace(/\\(.)/g, "$1");
    copiedTo = urlEnd + 1;
    labels.lastIndex = copiedTo;
  }
  return result + text.slice(copiedTo);
};
