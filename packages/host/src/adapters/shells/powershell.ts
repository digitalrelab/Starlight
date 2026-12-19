import { Effect, Option } from "effect";
import { inSystem32 } from "#adapters/system32.ts";
import type { PlatformShell } from "./platform-shell.ts";

const OPTIONS = ["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command"];
const USE_PLAIN_UTF8 =
  "$ProgressPreference = 'SilentlyContinue'; [Console]::OutputEncoding = $OutputEncoding = New-Object System.Text.UTF8Encoding $false";
const EXIT_LIKE_LAST_COMMAND =
  "if (-not $?) { if ($LASTEXITCODE) { exit $LASTEXITCODE } else { exit 1 } } else { exit 0 }";

const invoke = (command: string) => ({
  file: inSystem32("WindowsPowerShell\\v1.0\\powershell.exe"),
  args: [...OPTIONS, [USE_PLAIN_UTF8, command, EXIT_LIKE_LAST_COMMAND].join("\n")],
});

export const powershell: PlatformShell = {
  name: "Windows PowerShell 5.1",
  readVariable: (name) => `$env:${name}`,
  invoke,
  invokeWithMergedOutput: invoke,
  readPath: () => Effect.sync(() => Option.fromNullishOr(process.env["PATH"])),
};
