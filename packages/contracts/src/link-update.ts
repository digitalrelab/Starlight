import { Schema } from "effect";

export const LinkUpdate = Schema.Struct({
  links: Schema.Int,
  documents: Schema.Int,
  failed: Schema.Array(Schema.String),
  unchecked: Schema.Int,
});
export type LinkUpdate = typeof LinkUpdate.Type;
