import { delimiter, isAbsolute, join } from "node:path";
import { Effect, Option } from "effect";
import { isExecutable } from "#adapters/is-executable.ts";
import { inSystem32 } from "#adapters/system32.ts";
import type { PlatformShell } from "./platform-shell.ts";

const OPTIONS = [
  "-NoLogo",
  "-NoProfile",
  "-NonInteractive",
  "-ExecutionPolicy",
  "Bypass",
  "-OutputFormat",
  "Text",
  "-EncodedCommand",
];
const USE_PLAIN_UTF8 =
  "$ProgressPreference = 'SilentlyContinue'; [Console]::OutputEncoding = $OutputEncoding = New-Object System.Text.UTF8Encoding $false";
const EXIT_LIKE_LAST_COMMAND =
  "if (-not $?) { if ($LASTEXITCODE) { exit $LASTEXITCODE } else { exit 1 } } else { exit 0 }";

const PATH = process.env["PATH"];

const encoded = (command: string) =>
  Buffer.from([USE_PLAIN_UTF8, command, EXIT_LIKE_LAST_COMMAND].join("\n"), "utf16le").toString("base64");

const invoke = (command: string) => ({
  file: inSystem32("WindowsPowerShell\\v1.0\\powershell.exe"),
  args: [...OPTIONS, encoded(command)],
});

export const powershell: PlatformShell = {
  name: "Windows PowerShell 5.1",
  readVariable: (name) => `$env:${name}`,
  invoke,
  invokeWithMergedOutput: invoke,
  findInPath: (name) =>
    Effect.findFirst(
      (PATH ?? "")
        .split(delimiter)
        .filter(isAbsolute)
        .map((directory) => join(directory, `${name}.exe`)),
      isExecutable,
    ),
  readPath: () => Effect.succeed(Option.fromNullishOr(PATH)),
};
