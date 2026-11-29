import { join } from "node:path";
import type { Dimensions } from "@starlight/contracts";
import { utilityProcess } from "electron";

const TIME_LIMIT_MS = 3_000;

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
  let waiting = 0;

  const measure = (path: string) => {
    if (!current?.alive) current = startProcess();
    return current.measure(path);
  };

  return (path: string) => {
    waiting++;
    const measured = queue
      .then(() => measure(path))
      .finally(() => {
        waiting--;
        if (waiting === 0) current?.stop();
      });
    queue = measured.catch(() => {});
    return measured;
  };
};
