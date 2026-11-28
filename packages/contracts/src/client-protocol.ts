import { Effect, Layer, Queue, Schema } from "effect";
import { RpcClient } from "effect/rpc";
import type { FromServerEncoded } from "effect/rpc/RpcMessage";

interface ClientPort {
  postMessage(message: unknown): void;
  close(): void;
}

export const layerClientProtocol = (connect: (receive: (message: unknown) => void) => Promise<ClientPort>) =>
  Layer.effect(RpcClient.Protocol)(
    RpcClient.Protocol.make(
      Effect.fnUntraced(function* (writeResponse, clientIds) {
        const inbox = yield* Queue.unbounded<FromServerEncoded>();
        const port = yield* Effect.promise(() =>
          connect((message) => Queue.offerUnsafe(inbox, message as FromServerEncoded)),
        );
        yield* Effect.addFinalizer(() => Effect.sync(() => port.close()));
        yield* Queue.take(inbox).pipe(
          Effect.flatMap((response) =>
            Effect.forEach(clientIds, (id) => writeResponse(id, response), { discard: true }),
          ),
          Effect.forever,
          Effect.forkScoped,
        );

        return {
          send: (_clientId, request) => Effect.sync(() => port.postMessage(request)),
          supportsAck: true,
          supportsTransferables: false,
          codecFor: Schema.toCodecJson,
        };
      }),
    ),
  );
