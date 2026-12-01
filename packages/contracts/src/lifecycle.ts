import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

export const Activity = Schema.Struct({
  replies: Schema.Number,
  waiting: Schema.Number,
  tasks: Schema.Number,
  servers: Schema.Number,
});
export type Activity = typeof Activity.Type;

export const NO_ACTIVITY: Activity = { replies: 0, waiting: 0, tasks: 0, servers: 0 };

export const isBusy = ({ replies, tasks }: Activity) => replies > 0 || tasks > 0;

export const DepartureAction = Schema.Literals(["restart", "quit"]);
export type DepartureAction = typeof DepartureAction.Type;

export const Departure = Schema.Struct({
  action: DepartureAction,
  leavesAt: Schema.NullOr(Schema.Number),
});
export type Departure = typeof Departure.Type;

export const DepartureState = Schema.Struct({
  activity: Activity,
  departure: Schema.NullOr(Departure),
});
export type DepartureState = typeof DepartureState.Type;

export class LifecycleRpcs extends RpcGroup.make(
  Rpc.make("WatchActivity", {
    success: Activity,
    stream: true,
  }),
  Rpc.make("HoldWork", {
    success: Activity,
  }),
  Rpc.make("ReleaseWork"),
  Rpc.make("ShutDown", {
    payload: { resume: Schema.Boolean },
  }),
) {}
