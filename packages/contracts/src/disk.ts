import { Schema } from "effect";

export const AppDataUsage = Schema.Struct({
  renditions: Schema.Number,
  chatFiles: Schema.Number,
  database: Schema.Number,
  other: Schema.Number,
});
export type AppDataUsage = typeof AppDataUsage.Type;

export const DatabaseUsage = Schema.Struct({
  chats: Schema.Number,
  library: Schema.Number,
});
export type DatabaseUsage = typeof DatabaseUsage.Type;
