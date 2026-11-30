export const withoutLinks = (text: string) => {
  const opening = /\[((?:\\.|[^[\]\\])*)(\]\()?/g;
  const urlEnd = /[)\s]|$/g;
  let result = "";
  let copied = 0;
  let end = 0;
  for (let found = opening.exec(text); found; found = opening.exec(text)) {
    const [, label = "", target] = found;
    if (target === undefined) continue;
    if (end < opening.lastIndex) {
      urlEnd.lastIndex = opening.lastIndex;
      end = urlEnd.exec(text)?.index ?? text.length;
    }
    if (text[end] !== ")") continue;
    result += text.slice(copied, found.index) + label.replace(/\\(.)/g, "$1");
    copied = end + 1;
    opening.lastIndex = copied;
  }
  return result + text.slice(copied);
};
