import { type Activity, LifecycleRpcs } from "@starlight/contracts";
import { layerMainPort } from "@starlight/host/transport";
import type { MessagePortMain } from "electron";
import { Context, Effect, Layer, ManagedRuntime, Stream } from "effect";
import { RpcClient, type RpcClientError } from "effect/rpc";

type LifecycleClient = RpcClient.FromGroup<typeof LifecycleRpcs, RpcClientError.RpcClientError>;

class Lifecycle extends Context.Service<Lifecycle, LifecycleClient>()("@starlight/desktop/Lifecycle") {}

export const connectLifecycle = (port: MessagePortMain, onActivity: (activity: Activity) => void) => {
  const runtime = ManagedRuntime.make(
    Layer.effect(Lifecycle)(RpcClient.make(LifecycleRpcs)).pipe(
      Layer.provide(layerMainPort(async () => port)),
    ),
  );
  const run = async <A, E>(f: (client: LifecycleClient) => Effect.Effect<A, E>) =>
    runtime.runPromise(Lifecycle.use(f));

  runtime.runFork(
    Lifecycle.use((client) =>
      client.WatchActivity().pipe(Stream.runForEach((activity) => Effect.sync(() => onActivity(activity)))),
    ).pipe(Effect.ignoreCause({ log: true })),
  );

  return {
    holdWork: () => run((client) => client.HoldWork()),
    releaseWork: () => run((client) => client.ReleaseWork()),
    shutDown: (resume: boolean) => run((client) => client.ShutDown({ resume })),
    close: () => runtime.dispose(),
  };
};
