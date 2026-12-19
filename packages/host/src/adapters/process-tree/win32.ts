import type { ChildProcess } from "node:child_process";
import { createRequire } from "node:module";
import { setTimeout } from "node:timers/promises";
import type koffi from "koffi";
import { KILL_TIMEOUT_MS } from "#adapters/stop-process.ts";
import type { ProcessTrees } from "./process-trees.ts";

const POLL_INTERVAL_MS = 50;

const PROCESS_TERMINATE = 0x1;
const PROCESS_SET_QUOTA = 0x100;
const SYNCHRONIZE = 0x100000;
const ASSIGNABLE = PROCESS_TERMINATE | PROCESS_SET_QUOTA | SYNCHRONIZE;
const SIGNALED = 0;

const ACCOUNTING = { kind: 1, size: 48, activeProcesses: 40 };
const PROCESS_IDS = { kind: 3, count: 4, ids: 8, idSize: 8, limit: 4096 };
const LIMITS = { kind: 9, size: 144, flags: 16 };
const KILL_ON_JOB_CLOSE = 0x2000;

const load = () => {
  const { load: open } = createRequire(import.meta.url)("koffi") as typeof koffi;
  const kernel32 = open("kernel32.dll");
  return {
    createJob: kernel32.func("void *CreateJobObjectW(void *attributes, const char16_t *name)"),
    setJob: kernel32.func(
      "int SetInformationJobObject(void *job, int kind, const void *info, uint32_t size)",
    ),
    readJob: kernel32.func(
      "int QueryInformationJobObject(void *job, int kind, void *info, uint32_t size, void *length)",
    ),
    assign: kernel32.func("int AssignProcessToJobObject(void *job, void *process)"),
    terminateJob: kernel32.func("int TerminateJobObject(void *job, uint32_t code)"),
    openProcess: kernel32.func("void *OpenProcess(uint32_t access, int inherit, uint32_t pid)"),
    wait: kernel32.func("uint32_t WaitForSingleObject(void *handle, uint32_t timeout)"),
    close: kernel32.func("int CloseHandle(void *handle)"),
  };
};

let loaded: ReturnType<typeof load> | undefined;
const kernel = () => (loaded ??= load());

const setFlags = (job: unknown, flags: number) => {
  const limits = Buffer.alloc(LIMITS.size);
  limits.writeUInt32LE(flags, LIMITS.flags);
  return kernel().setJob(job, LIMITS.kind, limits, limits.length) !== 0;
};

const addProcess = (job: unknown, pid: number) => {
  const { openProcess, assign, wait, close } = kernel();
  const handle: unknown = openProcess(ASSIGNABLE, 0, pid);
  if (!handle) return false;
  const added = assign(job, handle) !== 0 || wait(handle, 0) === SIGNALED;
  close(handle);
  return added;
};

const openJob = (root: ChildProcess, pid: number) => {
  const { createJob, readJob, terminateJob, close } = kernel();
  const job: unknown = createJob(null, null);
  if (!job || !setFlags(job, KILL_ON_JOB_CLOSE) || !addProcess(job, pid)) {
    root.kill();
    if (job) close(job);
    throw new Error("The process guard couldn't start.");
  }

  const isRunning = () => {
    const accounting = Buffer.alloc(ACCOUNTING.size);
    const read = readJob(job, ACCOUNTING.kind, accounting, accounting.length, null) !== 0;
    return !read || accounting.readUInt32LE(ACCOUNTING.activeProcesses) > 0;
  };

  return {
    members: () => {
      const list = Buffer.alloc(PROCESS_IDS.ids + PROCESS_IDS.limit * PROCESS_IDS.idSize);
      readJob(job, PROCESS_IDS.kind, list, list.length, null);
      return Array.from({ length: list.readUInt32LE(PROCESS_IDS.count) }, (_, index) =>
        Number(list.readBigUInt64LE(PROCESS_IDS.ids + index * PROCESS_IDS.idSize)),
      );
    },
    outliveStarlight: () => void setFlags(job, 0),
    stop: async () => {
      terminateJob(job, 1);
      const deadline = performance.now() + KILL_TIMEOUT_MS;
      while (isRunning()) {
        if (performance.now() >= deadline) return false;
        await setTimeout(POLL_INTERVAL_MS);
      }
      close(job);
      return true;
    },
  };
};

const guardedJobs = new Map<number, ReturnType<typeof openJob>>();

export const win32ProcessTrees: ProcessTrees = {
  start: (invocation, spawnRoot) => {
    const root = spawnRoot({ ...invocation, detached: false });
    const { pid } = root;
    if (pid === undefined) return { root, stop: () => Promise.resolve(true) };
    const job = openJob(root, pid);
    root.once("close", job.outliveStarlight);

    const stopJob = async () => {
      root.off("close", job.outliveStarlight);
      const stopped = await job.stop();
      for (const stream of root.stdio) stream?.destroy();
      return stopped;
    };
    let stopping: Promise<boolean> | undefined;
    return { root, stop: () => (stopping ??= stopJob()) };
  },
  startGuarded: (invocation, spawnRoot) => {
    const root = spawnRoot({ ...invocation, detached: false });
    const { pid } = root;
    const { promise: stopped, resolve } = Promise.withResolvers<boolean>();
    if (pid === undefined) {
      resolve(true);
      return { root, stop: () => stopped, stopped };
    }
    const job = openJob(root, pid);
    guardedJobs.set(pid, job);

    let stopping = false;
    const stop = () => {
      if (stopping) return stopped;
      stopping = true;
      guardedJobs.delete(pid);
      resolve(job.stop());
      return stopped;
    };
    return { root, stop, stopped };
  },
  findMembers: (roots) =>
    Promise.resolve(
      new Map(roots.flatMap((root) => (guardedJobs.get(root)?.members() ?? []).map((pid) => [pid, root]))),
    ),
};
