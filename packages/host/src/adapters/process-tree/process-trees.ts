import type { ChildProcess } from "node:child_process";

export interface Invocation {
  readonly file: string;
  readonly args: ReadonlyArray<string>;
}

export type SpawnRoot<Root extends ChildProcess> = (
  invocation: Invocation & { readonly detached: boolean },
) => Root;

export interface ProcessTree<Root extends ChildProcess> {
  readonly root: Root;
  readonly stop: () => Promise<boolean>;
}

export interface GuardedProcessTree<Root extends ChildProcess> extends ProcessTree<Root> {
  readonly stopped: Promise<boolean>;
}

export interface ProcessTrees {
  readonly start: <Root extends ChildProcess>(
    invocation: Invocation,
    spawnRoot: SpawnRoot<Root>,
  ) => ProcessTree<Root>;
  readonly startGuarded: <Root extends ChildProcess>(
    invocation: Invocation,
    spawnRoot: SpawnRoot<Root>,
  ) => GuardedProcessTree<Root>;
  readonly findMembers: (roots: ReadonlyArray<number>) => Promise<ReadonlyMap<number, number>>;
}

export const STOP_FAILED =
  "Starlight couldn't confirm that this command stopped. It, or something it started, might still be running.";

export class GuardFailed extends Error {
  constructor() {
    super("The process guard couldn't start.");
  }
}

export class StopFailed extends Error {
  constructor() {
    super(STOP_FAILED);
  }
}

export class UnsupportedPlatform extends Error {
  constructor() {
    super("Starlight can't run commands on this operating system yet.");
  }
}
