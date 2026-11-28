import { type AgentProvider, type AgentProviderId, ProviderSetupFailed } from "@starlight/contracts";
import { Context, Effect, Layer } from "effect";
import { type AgentProviderDriver, AgentProviderDrivers } from "./ports.ts";

export class AgentProviders extends Context.Service<
  AgentProviders,
  {
    readonly list: Effect.Effect<ReadonlyArray<AgentProvider>>;
    readonly prepare: Effect.Effect<void>;
    readonly install: (provider: AgentProviderId) => Effect.Effect<void, ProviderSetupFailed>;
    readonly signIn: (provider: AgentProviderId) => Effect.Effect<void, ProviderSetupFailed>;
    readonly hasUpdate: (provider: AgentProviderId) => Effect.Effect<boolean>;
    readonly update: (provider: AgentProviderId) => Effect.Effect<void, ProviderSetupFailed>;
    readonly cancelSetup: (provider: AgentProviderId) => Effect.Effect<void>;
  }
>()("@starlight/core/AgentProviders") {
  static readonly layer = Layer.effect(AgentProviders)(
    Effect.gen(function* () {
      const drivers = yield* AgentProviderDrivers;
      const setUp = (
        provider: AgentProviderId,
        step: (driver: AgentProviderDriver) => Effect.Effect<void, Error>,
      ) =>
        Effect.fromNullishOr(drivers.get(provider)).pipe(
          Effect.mapError(() => new Error("Starlight doesn't know this provider.")),
          Effect.flatMap(step),
          Effect.mapError((error) => new ProviderSetupFailed({ provider, reason: error.message })),
        );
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
        install: (provider) => setUp(provider, (driver) => driver.install),
        signIn: (provider) => setUp(provider, (driver) => driver.signIn),
        hasUpdate: (provider) => drivers.get(provider)?.hasUpdate ?? Effect.succeed(false),
        update: (provider) => setUp(provider, (driver) => driver.update),
        cancelSetup: (provider) => drivers.get(provider)?.cancelSetup ?? Effect.void,
      });
    }),
  );
}
