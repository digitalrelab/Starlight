import { Schema } from "effect";
import { ColorQuery } from "./color.ts";
import { ItemKind } from "./file-types.ts";
import { PropertyKey, PropertyValue } from "./property.ts";

export const RangeField = Schema.Union([Schema.Literals(["size", "createdAt", "modifiedAt"]), PropertyKey]);
export type RangeField = typeof RangeField.Type;

const Criterion = Schema.TaggedUnion({
  Kind: { kinds: Schema.NonEmptyArray(ItemKind) },
  Range: {
    field: RangeField,
    min: Schema.NullOr(Schema.Finite),
    max: Schema.NullOr(Schema.Finite),
  },
  Equals: { field: PropertyKey, value: PropertyValue },
  Contains: { field: PropertyKey, text: Schema.String },
  Color: { color: ColorQuery },
});

export type Condition =
  | typeof Criterion.Type
  | { readonly _tag: "And" | "Or"; readonly conditions: readonly [Condition, ...Array<Condition>] }
  | { readonly _tag: "Not"; readonly condition: Condition };

const nested = Schema.suspend((): Schema.Codec<Condition> => Condition);

export const Condition: Schema.Codec<Condition> = Schema.Union([
  Criterion,
  Schema.TaggedStruct("And", { conditions: Schema.NonEmptyArray(nested) }),
  Schema.TaggedStruct("Or", { conditions: Schema.NonEmptyArray(nested) }),
  Schema.TaggedStruct("Not", { condition: nested }),
]);
