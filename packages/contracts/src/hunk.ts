import { Schema } from "effect";

export const Hunk = Schema.Array(Schema.String);
export type Hunk = typeof Hunk.Type;
