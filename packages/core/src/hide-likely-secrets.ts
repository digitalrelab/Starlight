import { HIDDEN } from "./hide-secrets.ts";

const GAP = String.raw`[^\S\n]*`;

const SPACE = String.raw`[^\S\n]+`;

const QUOTE = String.raw`\\?["']?`;

const ASSIGN = String.raw`${QUOTE}${GAP}(?:\[[^\]\n]{0,64}\]${GAP})?(?:[:=](?![=>:])|=>(?=${GAP}\\?["']))${GAP}`;

const HARMLESS = String.raw`(?:true|false|null|none|undefined|string|number|boolean)\b`;

const VALUE = String.raw`(?!${HARMLESS})(?:\\"[^"\n]*"?|\\'[^'\n]*'?|"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?|[^\s"']+)`;

const NAME = [
  String.raw`(?:passw(?:or)?d|passphrase|secret|credential)[\w-]{0,32}`,
  String.raw`(?:access|account|api|auth|encryption|master|private|secret|service|shared|signing)[ _-]?key[\w-]{0,32}`,
  String.raw`(?:[\w-]|(?:access|api|auth|bearer|refresh|session) )token[\w-]{0,32}`,
  String.raw`token(?=\\?["']|${GAP}=)`,
  String.raw`[_;](?:pass|pwd)(?!\w)`,
  String.raw`_auth(?==)`,
].join("|");

const VARIABLE = String.raw`\b[A-Z][A-Z\d_]{0,64}_(?:KEY|PASS|PASSWORD|PWD|SECRET|TOKEN)\b`;

const labeled = (label: string, value = VALUE, flags = "gi") => new RegExp(`(${label})${value}`, flags);

const LABELED = [
  labeled(
    String.raw`\b[a-z][a-z\d+.-]{0,16}:\/\/[^\s/:@]{0,256}:`,
    String.raw`(?!\d{1,5}\/)[^\s"']{1,256}(?=@)`,
  ),
  labeled(
    String.raw`\b(?:hooks\.slack\.com\/\w{1,16}|discord(?:app)?\.com\/api\/webhooks)\/`,
    String.raw`[^\s"']+`,
  ),
  labeled(String.raw`[?&][\w-]{0,32}(?:key|sig|signature)=`, String.raw`[^\s&"']+`),
  labeled(String.raw`\b(?:set-)?cookie${QUOTE}${GAP}:${GAP}`, String.raw`[^\n]+`),
  labeled(
    String.raw`\bauthorization${ASSIGN}${QUOTE}(?:(?:basic|bearer|digest|token)${SPACE})?`,
    String.raw`[^\s"'\\]+`,
  ),
  labeled(String.raw`\bbearer${SPACE}`, String.raw`(?=[\w.~+/=-]{0,128}\d)[\w.~+/=-]{8,}`),
  labeled(
    String.raw`\bcurl\b[^\n]{0,256}?\s(?:-u|--user)[ =]["']?[^\s:"']{1,256}:`,
    String.raw`[^\s"']+`,
    "g",
  ),
  labeled(String.raw`<[\w-]{0,32}(?:password|secret|token)[\w-]{0,32}>`, String.raw`[^<\n]{1,1024}(?=<\/)`),
  labeled(
    String.raw`\b(?:machine\s{1,16}\S{1,256}|default)\s{1,16}login\s{1,16}\S{1,256}\s{1,16}password${SPACE}`,
  ),
  labeled(String.raw`:_auth(?:token)?${SPACE}`),
  labeled(String.raw`--[\w-]{0,32}(?:password|secret|token|key)${SPACE}`),
  labeled(String.raw`\b(?:ENV|set -\w{1,4})${SPACE}${VARIABLE}${SPACE}`, VALUE, "g"),
  labeled(
    String.raw`${VARIABLE}(?:${ASSIGN}|\t+|["'],${GAP}(?=["'])|["']?${GAP}\n${GAP}value:${GAP})`,
    VALUE,
    "g",
  ),
  labeled(`(?:${NAME})${ASSIGN}`),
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
