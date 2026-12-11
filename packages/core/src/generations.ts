import {
  type ChatId,
  FileId,
  type Generation,
  type GenerationEnded,
  type GenerationResult,
  MCP_SERVER_NAMES,
  type McpServerId,
  type McpServerStatus,
} from "@starlight/contracts";
import { Clock, Context, Effect, FiberSet, Layer, Queue, Stream } from "effect";
import { ChatFiles } from "./chat-files.ts";
import { GenerationStore, IdGenerator, type McpJob, McpServers, type StoredGeneration } from "./ports.ts";

export interface EndedGeneration {
  readonly chatId: ChatId;
  readonly update: GenerationEnded;
}

const failureOf = (server: McpServerId, error: McpServerStatus | Error): GenerationResult => {
  if (error instanceof Error) return { _tag: "Failed", message: error.message };
  const message =
    error._tag === "Failed" ? error.message : `Starlight isn’t connected to ${MCP_SERVER_NAMES[server]}`;
  return { _tag: "Failed", message };
};

export class Generations extends Context.Service<
  Generations,
  {
    readonly start: (
      chatId: ChatId,
      server: McpServerId,
      jobs: ReadonlyArray<McpJob>,
    ) => Effect.Effect<ReadonlyArray<Generation>>;
    readonly discard: (ended: EndedGeneration) => Effect.Effect<void>;
    readonly endings: Stream.Stream<EndedGeneration>;
  }
>()("@starlight/core/Generations") {
  static readonly layer = Layer.effect(Generations)(
    Effect.gen(function* () {
      const store = yield* GenerationStore;
      const servers = yield* McpServers;
      const files = yield* ChatFiles;
      const ids = yield* IdGenerator;
      const followers = yield* FiberSet.make();
      const endings = yield* Queue.unbounded<EndedGeneration>();

      const keep = (chatId: ChatId, { server, task, kind }: StoredGeneration) =>
        servers.connect(server).pipe(
          Effect.flatMap((connection) => connection.follow({ task, kind })),
          Effect.flatMap(({ type, content }) => {
            const file = FileId.generate();
            return Effect.as(files.add(chatId, [{ id: file, type, content }]), {
              _tag: "Ready",
              file,
              type,
            } satisfies GenerationResult);
          }),
          Effect.catchTag("ChatFileFailed", (error) =>
            Effect.as(Effect.logError("A generated file could not be saved", error), {
              _tag: "Failed",
              message: "Starlight couldn’t save it",
            } as const),
          ),
          Effect.catch((error) => Effect.succeed(failureOf(server, error))),
        );

      const follow = (generation: StoredGeneration) =>
        FiberSet.run(
          followers,
          Effect.gen(function* () {
            const { id, chatId, server, kind, task, startedAt } = generation;
            const result = yield* keep(chatId, generation);
            const update: GenerationEnded = {
              _tag: "GenerationEnded",
              id,
              server,
              kind,
              task,
              startedAt,
              result,
            };
            yield* Queue.offer(endings, { chatId, update });
            yield* store.remove(id);
          }),
        );

      yield* Effect.forEach(yield* store.all, follow, { discard: true });

      return Generations.of({
        start: (chatId, server, jobs) =>
          Effect.forEach(jobs, ({ task, kind }) =>
            Effect.gen(function* () {
              const generation = {
                id: yield* ids.next,
                chatId,
                server,
                kind,
                task,
                startedAt: yield* Clock.currentTimeMillis,
              };
              yield* store.add(generation);
              yield* follow(generation);
              return { _tag: "Generation", id: generation.id, server, kind } as const;
            }),
          ),
        discard: ({ chatId, update: { result } }) =>
          result._tag === "Ready" ? files.remove(chatId, [result.file]) : Effect.void,
        endings: Stream.fromQueue(endings),
      });
    }),
  );
}
