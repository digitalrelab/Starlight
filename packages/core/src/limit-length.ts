export const limitLength = (text: string, limit: number) => {
  const hidden = text.length - limit;
  return hidden > 0
    ? `${text.slice(0, limit).toWellFormed()}\n\n[${hidden} more characters aren't shown.]`
    : text;
};
