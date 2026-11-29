import { Dimensions, Palette, Property } from "@starlight/contracts";
import { type Option, Schema } from "effect";
import type { ProbedFacts, ProcessedFacts } from "./ports.ts";

export interface FactFormat<A> {
  readonly encode: (value: A) => string;
  readonly decode: (stored: string) => Option.Option<A>;
  readonly propertiesOf: (value: A) => ReadonlyArray<Property>;
}

const formatOf = <A>(
  schema: Schema.Codec<A, unknown>,
  propertiesOf: FactFormat<A>["propertiesOf"] = () => [],
): FactFormat<A> => {
  const codec = Schema.fromJsonString(schema);
  return { encode: Schema.encodeSync(codec), decode: Schema.decodeOption(codec), propertiesOf };
};

export const probedFormats: { readonly [F in keyof ProbedFacts]: FactFormat<ProbedFacts[F]> } = {
  visuals: formatOf(
    Schema.Struct({ dimensions: Schema.NullOr(Dimensions), thumbnail: Schema.NullOr(Dimensions) }),
    ({ dimensions }) =>
      dimensions
        ? [
            { key: "media.width", value: dimensions.width },
            { key: "media.height", value: dimensions.height },
          ]
        : [],
  ),
  duration: formatOf(Schema.Number, (duration) => [{ key: "media.duration", value: duration }]),
};

export const processedFormats: {
  readonly [F in keyof ProcessedFacts]: FactFormat<ProcessedFacts[F]>;
} = {
  placeholder: formatOf(Schema.NullOr(Schema.String)),
  palette: formatOf(Palette),
  traits: formatOf(Schema.Array(Property), (traits) => traits),
};
