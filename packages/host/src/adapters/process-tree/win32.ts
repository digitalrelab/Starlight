import type { ChildProcess } from "node:child_process";
import { createRequire } from "node:module";
import type koffi from "koffi";
import { KILL_TIMEOUT_MS } from "#adapters/stop-process.ts";
import { endsWithin } from "./ends-within.ts";
import { GuardFailed, type Invocation, type ProcessTrees, type SpawnRoot } from "./process-trees.ts";

const PROCESS_TERMINATE = 0x1;
const PROCESS_SET_QUOTA = 0x100;
const SYNCHRONIZE = 0x100000;
const JOINABLE = PROCESS_TERMINATE | PROCESS_SET_QUOTA | SYNCHRONIZE;
const SIGNALED = 0;

const KILL_ON_JOB_CLOSE = 0x2000;
const MAX_MEMBERS = 4096;
const ID_SIZE = 8;
const ACCOUNTING = { infoClass: 1, size: 48, activeProcessesAt: 40 };
const MEMBERS = { infoClass: 3, size: 8 + MAX_MEMBERS * ID_SIZE, countAt: 4, idsAt: 8 };
const LIMITS = { infoClass: 9, size: 144, flagsAt: 16 };

const loadKernel = () => {
  const { load } = createRequire(import.meta.url)("koffi") as typeof koffi;
  const kernel32 = load("kernel32.dll");
  return {
    createJob: kernel32.func("void *CreateJobObjectW(void *attributes, const char16_t *name)"),
    setJob: kernel32.func(
      "int SetInformationJobObject(void *job, int infoClass, const void *info, uint32_t size)",
    ),
    queryJob: kernel32.func(
      "int QueryInformationJobObject(void *job, int infoClass, void *info, uint32_t size, void *length)",
    ),
    joinJob: kernel32.func("int AssignProcessToJobObject(void *job, void *process)"),
    terminateJob: kernel32.func("int TerminateJobObject(void *job, uint32_t code)"),
    openProcess: kernel32.func("void *OpenProcess(uint32_t access, int inherit, uint32_t pid)"),
    wait: kernel32.func("uint32_t WaitForSingleObject(void *handle, uint32_t timeout)"),
    closeHandle: kernel32.func("int CloseHandle(void *handle)"),
  };
};

let kernel: ReturnType<typeof loadKernel> | undefined;

const openJob = () => {
  const { createJob, setJob, queryJob, joinJob, terminateJob, openProcess, wait, closeHandle } = (kernel ??=
    loadKernel());
  const job: unknown = createJob(null, null);

  const setFlags = (flags: number) => {
    const limits = Buffer.alloc(LIMITS.size);
    limits.writeUInt32LE(flags, LIMITS.flagsAt);
    return setJob(job, LIMITS.infoClass, limits, limits.length) !== 0;
  };

  const query = ({ infoClass, size }: { readonly infoClass: number; readonly size: number }) => {
    const info = Buffer.alloc(size);
    return queryJob(job, infoClass, info, size, null) === 0 ? undefined : info;
  };

  const close = () => void closeHandle(job);

  if (!job) throw new GuardFailed();
  if (!setFlags(KILL_ON_JOB_CLOSE)) {
    close();
    throw new GuardFailed();
  }

  return {
    add: (pid: number) => {
      const added: unknown = openProcess(JOINABLE, 0, pid);
      if (!added) return false;
      const joined = joinJob(job, added) !== 0 || wait(added, 0) === SIGNALED;
      closeHandle(added);
      return joined;
    },
    members: () => {
      const info = query(MEMBERS);
      return Array.from({ length: info?.readUInt32LE(MEMBERS.countAt) ?? 0 }, (_, index) =>
        Number(info?.readBigUInt64LE(MEMBERS.idsAt + index * ID_SIZE)),
      );
    },
    releaseMembers: () => void setFlags(0),
    close,
    stop: async () => {
      terminateJob(job, 1);
      const stopped = await endsWithin(
        () => query(ACCOUNTING)?.readUInt32LE(ACCOUNTING.activeProcessesAt) !== 0,
        KILL_TIMEOUT_MS,
      );
      if (stopped) close();
      return stopped;
    },
  };
};

type Job = ReturnType<typeof openJob>;

const startInJob = <Root extends ChildProcess>(invocation: Invocation, spawnRoot: SpawnRoot<Root>) => {
  const job = openJob();
  try {
    const root = spawnRoot({ ...invocation, detached: false });
    if (root.pid !== undefined && !job.add(root.pid)) {
      root.kill();
      throw new GuardFailed();
    }
    let stopping: Promise<boolean> | undefined;
    return { root, job, stop: () => (stopping ??= job.stop()) };
  } catch (error) {
    job.close();
    throw error;
  }
};

const guardedJobs = new Map<number, Job>();

export const win32ProcessTrees: ProcessTrees = {
  start: (invocation, spawnRoot) => {
    const { root, job, stop } = startInJob(invocation, spawnRoot);
    root.once("close", job.releaseMembers);
    return {
      root,
      stop: () => {
        root.off("close", job.releaseMembers);
        return stop();
      },
    };
  },
  startGuarded: (invocation, spawnRoot) => {
    const { root, job, stop } = startInJob(invocation, spawnRoot);
    const { pid } = root;
    if (pid !== undefined) guardedJobs.set(pid, job);
    const { promise: stopped, resolve } = Promise.withResolvers<boolean>();
    return {
      root,
      stop: () => {
        if (pid !== undefined && guardedJobs.get(pid) === job) guardedJobs.delete(pid);
        resolve(stop());
        return stopped;
      },
      stopped,
    };
  },
  findMembers: (roots) =>
    Promise.resolve(
      new Map(roots.flatMap((root) => (guardedJobs.get(root)?.members() ?? []).map((pid) => [pid, root]))),
    ),
};
