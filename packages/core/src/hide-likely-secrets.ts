import { HIDDEN } from "./hide-secrets.ts";

const SPACE = String.raw`[^\S\n]{0,4}`;

const NAME = [
  String.raw`(?:passw(?:or)?d|passphrase|secret|credential)[\w-]{0,32}`,
  String.raw`(?:access|account|api|auth|encryption|master|private|service|shared|signing)[_-]?key[\w-]{0,32}`,
  String.raw`[\w-]token[\w-]{0,32}`,
  String.raw`token(?=\\?["']|${SPACE}=)`,
  String.raw`_(?:pass|pwd)(?!\w)`,
  String.raw`_auth(?==)`,
].join("|");

const ASSIGN = String.raw`\\?["']?${SPACE}(?:[:=](?![=>:])|=>(?=${SPACE}\\?["']))${SPACE}`;

const VALUE = String.raw`(?!(?:true|false|null|none|undefined)\b)(?:\\"[^"\n]*"?|\\'[^'\n]*'?|"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?|[^\s"']+)`;

const LABELED = [
  /(\b[a-z][a-z\d+.-]{0,16}:\/\/[^\s/:@]{0,256}:)(?!\d{1,5}\/)[^\s"']{1,256}(?=@)/gi,
  /(\b(?:hooks\.slack\.com\/\w{1,16}|discord(?:app)?\.com\/api\/webhooks)\/)[^\s"']+/gi,
  /([?&][\w-]{0,32}(?:key|sig|signature)=)[^\s&"']+/gi,
  /(\b(?:set-)?cookie["']?[^\S\n]{0,4}:[^\S\n]{0,4})[^\n]+/gi,
  /(\bauthorization["']?[^\S\n]{0,4}[:=][^\S\n]{0,4}["']?(?:(?:basic|bearer|digest|token)[^\S\n]{1,4})?)[^\s"']+/gi,
  /(\bbearer[^\S\n]{1,4})(?=[\w.~+/=-]{0,128}\d)[\w.~+/=-]{8,}/gi,
  /(\bcurl\b[^\n]{0,256}?\s(?:-u|--user)[ =]["']?[^\s:"']{1,256}:)[^\s"']+/g,
  /(<[\w-]{0,32}(?:password|secret|token)[\w-]{0,32}>)[^<\n]{1,1024}(?=<\/)/gi,
  new RegExp(`(\\b[A-Z][A-Z\\d_]{0,64}_KEY${ASSIGN})${VALUE}`, "g"),
  new RegExp(`((?:${NAME})${ASSIGN})${VALUE}`, "gi"),
  new RegExp(`(--[\\w-]{0,32}(?:password|secret|token|key)[^\\S\\n]{1,4})${VALUE}`, "gi"),
];

const UNLABELED = [
  /-----BEGIN [A-Z ]{0,32}PRIVATE KEY(?: BLOCK)?-----[\s\S]*?(?:-----END [A-Z ]{0,32}PRIVATE KEY(?: BLOCK)?-----|$)/g,
  /\b(?:gh[opsru]_|github_pat_|glpat-|sk[-_]|rk_|xox[a-z]-|hf_|pypi-|AKIA|ASIA|AIza|ya29\.|eyJ|SG\.)(?=[\w.-]{0,128}\d)[\w.-]{12,}/g,
  /\b[a-z]{2,12}(?:_[a-z\d]{1,8})?_(?=[A-Za-z]{0,64}\d)[A-Za-z\d]{20,}/g,
  /(?<![A-Za-z\d])(?=[a-z\d]{0,64}[A-Z])(?=[A-Z\d]{0,64}[a-z])(?=[A-Za-z]{0,64}\d{1,64}[A-Za-z]{1,64}\d)[A-Za-z\d]{24,}/g,
];

export const hideLikelySecrets = (text: string) => {
  const unlabeled = UNLABELED.reduce((shown, pattern) => shown.replace(pattern, HIDDEN), text);
  return LABELED.reduce((shown, pattern) => shown.replace(pattern, `$1${HIDDEN}`), unlabeled);
};
