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
  dimensions: formatOf(Dimensions, ({ width, height }) => [
    { key: "media.width", value: width },
    { key: "media.height", value: height },
  ]),
  thumbnail: formatOf(Dimensions),
  duration: formatOf(Schema.Number, (duration) => [{ key: "media.duration", value: duration }]),
};

export const processedFormats: {
  readonly [F in keyof ProcessedFacts]: FactFormat<ProcessedFacts[F]>;
} = {
  placeholder: formatOf(Schema.NullOr(Schema.String)),
  palette: formatOf(Palette),
  traits: formatOf(Schema.Array(Property), (traits) => traits),
};
