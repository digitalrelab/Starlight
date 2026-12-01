import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import {
  type Activity,
  type Actor,
  type HostChannel,
  NO_ACTIVITY,
  type StarchiveEnvironment,
} from "@starlight/contracts";
import { app, MessageChannelMain, type MessagePortMain, utilityProcess } from "electron";
import { appData } from "./app-data.ts";
import { connectLifecycle } from "./lifecycle.ts";

const STARCHIVE_ENVIRONMENT: StarchiveEnvironment = app.isPackaged ? "production" : "staging";
const MIN_UPTIME_MS = 5_000;
const SHUTDOWN_TIMEOUT_MS = 15_000;
const EXIT_TIMEOUT_MS = 2_000;

const fork = (env: Readonly<Record<string, string>>) => {
  const { database, agent, chatFiles, logs, worktrees } = appData();
  return utilityProcess.fork(join(import.meta.dirname, "host.js"), [], {
    serviceName: "Starlight Host",
    stdio: "inherit",
    env: {
      ...process.env,
      ...env,
      STARLIGHT_DATABASE_PATH: database,
      STARLIGHT_AGENT_PATH: agent,
      STARLIGHT_CHAT_FILES_PATH: chatFiles,
      STARLIGHT_LOGS_PATH: logs,
      STARLIGHT_WORKTREES_PATH: worktrees,
      STARLIGHT_STARCHIVE_ENVIRONMENT: STARCHIVE_ENVIRONMENT,
    },
  });
};

const open = (env: Readonly<Record<string, string>>, onActivity: (activity: Activity) => void) => {
  const child = fork(env);
  const { port1, port2 } = new MessageChannelMain();
  child.postMessage({ _tag: "Lifecycle" } satisfies HostChannel, [port2]);
  const exited = new Promise<void>((resolve) => child.once("exit", () => resolve()));
  return { child, exited, lifecycle: connectLifecycle(port1, onActivity), running: true };
};

export const superviseHost = (
  env: Readonly<Record<string, string>>,
  serveDesktop: (port: MessagePortMain) => void,
  onActivity: (activity: Activity) => void,
  onRestart: () => void,
) => {
  let stopping = false;
  let holding = false;
  let current: ReturnType<typeof open>;

  const start = () => {
    const startedAt = Date.now();
    const opened = open(env, (activity) => {
      if (current === opened) onActivity(activity);
    });
    current = opened;
    const { child, lifecycle } = opened;
    const desktop = new MessageChannelMain();
    serveDesktop(desktop.port1);
    child.postMessage({ _tag: "Desktop" } satisfies HostChannel, [desktop.port2]);
    if (holding) lifecycle.holdWork().catch(console.error);
    child.once("exit", (code) => {
      opened.running = false;
      lifecycle.close().catch(console.error);
      if (current !== opened) return;
      onActivity(NO_ACTIVITY);
      if (stopping) return;
      console.error(`[host] exited with code ${code}`);
      if (Date.now() - startedAt < MIN_UPTIME_MS) return;
      start();
      onRestart();
    });
  };
  start();

  return {
    connect: (actor: Actor, port: MessagePortMain) =>
      current.child.postMessage({ _tag: "Client", actor } satisfies HostChannel, [port]),
    holdWork: () => {
      holding = true;
      const host = current;
      return host.lifecycle.holdWork().catch((error: unknown) => {
        if (host.running) throw error;
        return NO_ACTIVITY;
      });
    },
    releaseWork: () => {
      holding = false;
      current.lifecycle.releaseWork().catch(console.error);
    },
    shutDown: async (resume: boolean) => {
      stopping = true;
      const { child, exited, lifecycle } = current;
      const finished = lifecycle.shutDown(resume).catch(console.error);
      await Promise.race([finished, exited, setTimeout(SHUTDOWN_TIMEOUT_MS)]);
      child.kill();
      await Promise.race([exited, setTimeout(EXIT_TIMEOUT_MS)]);
    },
    restart: () => {
      stopping = false;
      holding = false;
      start();
    },
    stop: () => {
      stopping = true;
      current.child.kill();
    },
  };
};

export type Host = ReturnType<typeof superviseHost>;
