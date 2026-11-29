import { join } from "node:path";
import type { Dimensions } from "@starlight/contracts";
import { utilityProcess } from "electron";

const TIME_LIMIT_MS = 3_000;
const IDLE_LIMIT_MS = 10_000;

const startProcess = () => {
  const child = utilityProcess.fork(join(import.meta.dirname, "pdf-measurer-process.js"), [], {
    serviceName: "Starlight PDF Measurer",
  });
  let alive = true;
  let answer: ((dimensions: Dimensions | null) => void) | undefined;

  const stop = () => {
    if (!alive) return;
    alive = false;
    child.kill();
    answer?.(null);
  };

  child.on("message", (dimensions: Dimensions | null) => answer?.(dimensions));
  child.on("error", stop);
  child.on("exit", stop);

  return {
    measure: async (path: string) => {
      const { promise, resolve } = Promise.withResolvers<Dimensions | null>();
      answer = resolve;
      const timer = setTimeout(stop, TIME_LIMIT_MS);
      child.postMessage(path);
      const dimensions = await promise;
      clearTimeout(timer);
      return dimensions;
    },
    stop,
    get alive() {
      return alive;
    },
  };
};

export const createPdfMeasurer = () => {
  let current: ReturnType<typeof startProcess> | undefined;
  let queue: Promise<unknown> = Promise.resolve();
  let idle: NodeJS.Timeout | undefined;

  const measure = async (path: string) => {
    clearTimeout(idle);
    const running = current?.alive ? current : startProcess();
    current = running;
    const dimensions = await running.measure(path);
    idle = setTimeout(running.stop, IDLE_LIMIT_MS);
    return dimensions;
  };

  return (path: string) => {
    const measured = queue.then(() => measure(path));
    queue = measured.catch(() => {});
    return measured;
  };
};
