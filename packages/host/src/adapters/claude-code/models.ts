import type { EffortLevel, ModelInfo } from "@anthropic-ai/claude-agent-sdk";
import { type AgentModel, ModelId } from "@starlight/contracts";
import { Effect } from "effect";
import { effortLabel } from "#adapters/agent.ts";
import { COMMAND_TIMEOUT_MS } from "#adapters/command.ts";
import type { Pool } from "./pool.ts";

const EFFORTS: ReadonlySet<string> = new Set<EffortLevel>(["low", "medium", "high", "xhigh", "max"]);

const DEFAULT_ALIAS = "default";

const LIGHT_MODEL = "haiku";

export const isEffort = (effort: string): effort is EffortLevel => EFFORTS.has(effort);

const load = (pool: Pool) =>
  Effect.tryPromise(() => pool.prepare().then((session) => session.models())).pipe(
    Effect.timeout(COMMAND_TIMEOUT_MS),
    Effect.map((models) => {
      const isAlias = (model: ModelInfo) =>
        model.resolvedModel !== undefined && model.resolvedModel !== model.value;
      const curated = models.some(isAlias);
      return models
        .filter((model) => model.value !== DEFAULT_ALIAS)
        .map((model): AgentModel => ({
          id: ModelId.make(model.value),
          name: model.displayName,
          efforts: (model.supportedEffortLevels ?? []).map((effort) => ({
            id: effort,
            label: effortLabel(effort),
          })),
          legacy: curated && !isAlias(model),
          light: model.value.includes(LIGHT_MODEL),
        }));
    }),
  );

export const makeModels = (pool: Pool) => {
  let cached: ReadonlyArray<AgentModel> | undefined;
  const list = Effect.suspend(() =>
    cached
      ? Effect.succeed(cached)
      : load(pool).pipe(
          Effect.tap((models) =>
            Effect.sync(() => {
              cached = models;
            }),
          ),
          Effect.orElseSucceed((): ReadonlyArray<AgentModel> => []),
        ),
  );
  const reset = () => {
    cached = undefined;
  };
  return { list, reset };
};
