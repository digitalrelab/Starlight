import type {
  AgentProviderId,
  AgentProviderUsage,
  UsageHistory,
  UsagePeak,
  UsageSeries,
} from "@starlight/contracts";
import { Clock, Context, Duration, Effect, Layer, Option, PubSub, Ref, Stream } from "effect";
import { Chats } from "./chats.ts";
import { keepRunning } from "./keep-running.ts";
import { AgentProviderDrivers, type UsageSample, UsageStore } from "./ports.ts";

const SAMPLE_INTERVAL = Duration.minutes(15);
const SETTLE_DELAY = Duration.seconds(3);
const RETENTION_MS = Duration.toMillis(Duration.weeks(12));
const HISTORY_MIN_DURATION_MS = Duration.toMillis(Duration.days(1));
const RESET_PRECISION_MS = Duration.toMillis(Duration.minutes(1));

const samplesOf = (at: number, usage: ReadonlyArray<AgentProviderUsage>): Array<UsageSample> =>
  usage.flatMap(({ provider, usage }) =>
    usage._tag === "Metered"
      ? usage.windows.flatMap(({ label, usedPercent, resetsAt, durationMs }) =>
          resetsAt === null || durationMs === null || resetsAt - durationMs > at - RESET_PRECISION_MS
            ? []
            : [
                {
                  at,
                  provider,
                  label,
                  usedPercent,
                  resetsAt: Math.round(resetsAt / RESET_PRECISION_MS) * RESET_PRECISION_MS,
                  durationMs,
                },
              ],
        )
      : [],
  );

const seriesOf = (samples: ReadonlyArray<UsageSample>): Array<UsageSeries> =>
  [
    ...Map.groupBy(samples, ({ provider, label, resetsAt }) =>
      JSON.stringify([provider, label, resetsAt]),
    ).values(),
  ].flatMap((group) => {
    const [first] = group;
    return first
      ? [
          {
            provider: first.provider,
            label: first.label,
            resetsAt: first.resetsAt,
            durationMs: first.durationMs,
            points: group.map(({ at, usedPercent }) => ({ at, usedPercent })),
          },
        ]
      : [];
  });

const historyOf = (open: ReadonlyArray<UsageSample>, past: ReadonlyArray<UsagePeak>): UsageHistory => {
  const series = seriesOf(open);
  const ended = ({ provider, label, resetsAt }: UsageSeries) =>
    series.some((other) => other.provider === provider && other.label === label && other.resetsAt > resetsAt);
  return {
    current: series.filter((window) => !ended(window)),
    past: [
      ...past,
      ...series
        .filter(ended)
        .map(({ points, ...window }) => ({
          ...window,
          peakPercent: Math.max(...points.map(({ usedPercent }) => usedPercent)),
        }))
        .toSorted((a, b) => a.resetsAt - b.resetsAt),
    ],
  };
};

export class Usage extends Context.Service<
  Usage,
  {
    readonly read: Effect.Effect<ReadonlyArray<AgentProviderUsage>>;
    readonly sample: (started: ReadonlyArray<AgentProviderId>) => Effect.Effect<void>;
    readonly reads: Stream.Stream<ReadonlyArray<AgentProviderUsage>>;
    readonly history: Effect.Effect<UsageHistory>;
  }
>()("@starlight/core/Usage") {
  static readonly layer = Layer.effect(Usage)(
    Effect.gen(function* () {
      const drivers = yield* AgentProviderDrivers;
      const store = yield* UsageStore;
      const reads = yield* PubSub.sliding<ReadonlyArray<AgentProviderUsage>>({ capacity: 1, replay: 1 });

      const latest = yield* Ref.make<ReadonlyArray<AgentProviderUsage>>([]);

      const refresh = (starts: (provider: AgentProviderId) => boolean) =>
        Effect.gen(function* () {
          const fresh = (yield* Effect.forEach(
            drivers,
            ([provider, driver]) =>
              Effect.map(starts(provider) ? Effect.asSome(driver.usage) : driver.usageIfRunning, (usage) =>
                Option.map(usage, (usage) => ({ provider, usage })),
              ),
            { concurrency: "unbounded" },
          )).flatMap(Option.toArray);
          if (fresh.length === 0) return yield* Ref.get(latest);
          const at = yield* Clock.currentTimeMillis;
          yield* store.record(samplesOf(at, fresh)).pipe(
            Effect.andThen(store.forget(at - RETENTION_MS)),
            Effect.catchDefect((defect) => Effect.logWarning("Usage could not be recorded", defect)),
          );
          const merged = new Map(
            [...(yield* Ref.get(latest)), ...fresh].map((entry) => [entry.provider, entry]),
          );
          const usage = Array.from(drivers.keys()).flatMap((provider) => merged.get(provider) ?? []);
          yield* Ref.set(latest, usage);
          yield* PubSub.publish(reads, usage);
          return usage;
        });

      const read = refresh(() => true);
      const sample = (started: ReadonlyArray<AgentProviderId>) =>
        Effect.asVoid(refresh((provider) => started.includes(provider)));

      const history = Effect.gen(function* () {
        const filter = { now: yield* Clock.currentTimeMillis, minDurationMs: HISTORY_MIN_DURATION_MS };
        const [open, past] = yield* Effect.all([store.open(filter), store.peaks(filter)], {
          concurrency: "unbounded",
        });
        return historyOf(open, past);
      });

      return Usage.of({ read, sample, reads: Stream.fromPubSub(reads), history });
    }),
  );
}

export const UsageSamplerLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const usage = yield* Usage;
    const chats = yield* Chats;
    yield* usage.read.pipe(
      Effect.andThen(
        Stream.tick(SAMPLE_INTERVAL).pipe(
          Stream.drop(1),
          Stream.as([]),
          Stream.merge(chats.settledTurns.pipe(Stream.groupedWithin(Infinity, SETTLE_DELAY))),
          Stream.runForEach(usage.sample),
        ),
      ),
      keepRunning("Sampling usage"),
      Effect.forkScoped,
    );
  }),
);
