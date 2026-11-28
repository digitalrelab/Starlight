import { type AgentProvider, type AgentProviderId, ProviderInstallFailed } from "@starlight/contracts";
import { Context, Effect, Layer } from "effect";
import { AgentProviderDrivers } from "./ports.ts";

export class AgentProviders extends Context.Service<
  AgentProviders,
  {
    readonly list: Effect.Effect<ReadonlyArray<AgentProvider>>;
    readonly prepare: Effect.Effect<void>;
    readonly install: (provider: AgentProviderId) => Effect.Effect<void, ProviderInstallFailed>;
  }
>()("@starlight/core/AgentProviders") {
  static readonly layer = Layer.effect(AgentProviders)(
    Effect.gen(function* () {
      const drivers = yield* AgentProviderDrivers;
      return AgentProviders.of({
        list: Effect.forEach(
          drivers,
          ([id, driver]) =>
            Effect.gen(function* () {
              const { name } = driver;
              const status = yield* driver.status;
              if (status._tag !== "Ready") return { id, name, status, models: [] };
              const models = yield* driver.models;
              if (models.length > 0) return { id, name, status, models };
              return {
                id,
                name,
                status: { _tag: "Failed", message: `${name} didn't list any models.` },
                models,
              };
            }),
          { concurrency: "unbounded" },
        ),
        prepare: Effect.forEach(drivers, ([, driver]) => driver.prepare, { discard: true }),
        install: (provider) =>
          Effect.fromNullishOr(drivers.get(provider)).pipe(
            Effect.mapError(() => new Error("Starlight doesn't know this provider.")),
            Effect.flatMap((driver) => driver.install),
            Effect.mapError((error) => new ProviderInstallFailed({ provider, reason: error.message })),
          ),
      });
    }),
  );
}
