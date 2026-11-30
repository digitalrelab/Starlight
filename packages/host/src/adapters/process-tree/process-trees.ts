import type { ChildProcess } from "node:child_process";

export interface Launch {
  readonly file: string;
  readonly args: ReadonlyArray<string>;
}

export type SpawnRoot<Root extends ChildProcess> = (launch: Launch & { readonly detached: boolean }) => Root;

export interface ProcessTree<Root extends ChildProcess> {
  readonly root: Root;
  readonly stop: () => Promise<boolean>;
}

export interface GuardedProcessTree<Root extends ChildProcess> extends ProcessTree<Root> {
  readonly stopped: Promise<boolean>;
}

export interface ProcessTrees {
  readonly start: <Root extends ChildProcess>(
    launch: Launch,
    spawnRoot: SpawnRoot<Root>,
  ) => ProcessTree<Root>;
  readonly startGuarded: <Root extends ChildProcess>(
    launch: Launch,
    spawnRoot: SpawnRoot<Root>,
  ) => GuardedProcessTree<Root>;
}

export class StopFailed extends Error {
  constructor() {
    super(
      "Starlight couldn't confirm that this command stopped. It, or something it started, might still be running.",
    );
  }
}

export class UnsupportedPlatform extends Error {
  constructor() {
    super("Starlight can't run commands on this operating system yet.");
  }
}
