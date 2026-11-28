import { spawn } from "node:child_process";
import { Effect } from "effect";
import { asError } from "./agent.ts";

const INSTALL_TIMEOUT_MS = 10 * 60 * 1000;

const STDERR_TAIL = 4096;

interface Installer {
  readonly url: string;
  readonly shell: string;
  readonly env?: Readonly<Record<string, string>>;
}

const download = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Couldn't download the installer (HTTP ${response.status}).`);
  return response.text();
};

const execute = (source: string, { shell, env }: Installer) =>
  new Promise<void>((resolve, reject) => {
    const child = spawn(shell, ["-c", source], {
      env: { ...process.env, ...env },
      stdio: ["ignore", "ignore", "pipe"],
      timeout: INSTALL_TIMEOUT_MS,
    });
    let stderr = "";
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      stderr = (stderr + chunk).slice(-STDERR_TAIL);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) return resolve();
      const reason = stderr.trim().split("\n").at(-1)?.trim();
      reject(new Error(reason || "The installer didn't finish."));
    });
  });

export const makeInstall = (installer: Installer): Effect.Effect<void, Error> => {
  let running: Promise<void> | undefined;
  const run = () =>
    (running ??= download(installer.url)
      .then((source) => execute(source, installer))
      .finally(() => {
        running = undefined;
      }));
  return Effect.tryPromise({ try: run, catch: asError });
};
