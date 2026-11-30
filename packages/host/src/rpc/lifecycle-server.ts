import { LifecycleRpcs } from "@starlight/contracts";
import { Chats } from "@starlight/core";
import { Effect, Layer } from "effect";
import { RpcServer } from "effect/rpc";

export const LifecycleServerLive = RpcServer.layer(LifecycleRpcs).pipe(
  Layer.provide(
    LifecycleRpcs.toLayer(
      Effect.map(Chats, (chats) =>
        LifecycleRpcs.of({
          WatchActivity: () => chats.activity,
          HoldWork: () => chats.holdWork,
          ReleaseWork: () => chats.releaseWork,
          ShutDown: ({ resume }) => chats.shutDown(resume),
        }),
      ),
    ),
  ),
);
