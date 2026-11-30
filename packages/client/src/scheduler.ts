import { Layer, Scheduler } from "effect";

const makeSetImmediate = () => {
  const { port1, port2 } = new MessageChannel();
  const tasks = new Map<number, () => void>();
  let lastId = 0;
  port1.onmessage = ({ data: id }: MessageEvent<number>) => {
    const task = tasks.get(id);
    tasks.delete(id);
    task?.();
  };
  return (task: () => void) => {
    const id = ++lastId;
    tasks.set(id, task);
    port2.postMessage(id);
    return () => void tasks.delete(id);
  };
};

export const layerScheduler = Layer.sync(Scheduler.Scheduler)(
  () => new Scheduler.MixedScheduler("async", makeSetImmediate()),
);
