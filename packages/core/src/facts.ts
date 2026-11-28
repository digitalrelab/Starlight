import { Dimensions, Palette, Property } from "@starlight/contracts";
import { Schema } from "effect";
import type { ProbedFacts, ProcessedFacts } from "./ports.ts";

export interface FactFormat<A> {
  readonly codec: Schema.Codec<A, string>;
  readonly propertiesOf: (value: A) => ReadonlyArray<Property>;
}

export const probedFormats: { readonly [F in keyof ProbedFacts]: FactFormat<ProbedFacts[F]> } = {
  dimensions: {
    codec: Schema.fromJsonString(Dimensions),
    propertiesOf: ({ width, height }) => [
      { key: "media.width", value: width },
      { key: "media.height", value: height },
    ],
  },
  duration: {
    codec: Schema.fromJsonString(Schema.Number),
    propertiesOf: (duration) => [{ key: "media.duration", value: duration }],
  },
};

export const processedFormats: {
  readonly [F in keyof ProcessedFacts]: FactFormat<ProcessedFacts[F]>;
} = {
  placeholder: {
    codec: Schema.fromJsonString(Schema.NullOr(Schema.String)),
    propertiesOf: () => [],
  },
  palette: { codec: Schema.fromJsonString(Palette), propertiesOf: () => [] },
  traits: {
    codec: Schema.fromJsonString(Schema.Array(Property)),
    propertiesOf: (traits) => traits,
  },
};
