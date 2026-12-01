import { hideLikelySecrets } from "./hide-likely-secrets.ts";

const START_LIMIT = 500;
const END_LIMIT = 1500;

export const stepErrorOf = (error: string, hideKnownSecrets: (text: string) => string) => {
  const shown = hideLikelySecrets(hideKnownSecrets(error));
  const hidden = shown.length - START_LIMIT - END_LIMIT;
  if (hidden <= 0) return shown;
  const start = shown.slice(0, START_LIMIT).toWellFormed();
  const end = shown.slice(-END_LIMIT).toWellFormed();
  return `${start}\n\n[${hidden} characters aren't shown.]\n\n${end}`;
};
