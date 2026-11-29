import { Schema } from "effect";

export const LinkUpdate = Schema.Union([
  Schema.TaggedStruct("Finished", {
    links: Schema.Int,
    documents: Schema.Int,
    failed: Schema.Array(Schema.String),
    unchecked: Schema.Int,
  }),
  Schema.TaggedStruct("Unfinished", {}),
]);
export type LinkUpdate = typeof LinkUpdate.Type;
