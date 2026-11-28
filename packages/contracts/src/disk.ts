import { Schema } from "effect";

export const DiskUsage = Schema.Struct({
  renditions: Schema.Number,
  library: Schema.Number,
  other: Schema.Number,
});
export type DiskUsage = typeof DiskUsage.Type;
