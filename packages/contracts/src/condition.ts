import { Schema } from "effect";
import { ColorQuery } from "./color.ts";
import { ItemKind } from "./file-types.ts";
import { EntryRef } from "./ids.ts";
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
  Folder: { folders: Schema.NonEmptyArray(EntryRef) },
});

type Tree<A> =
  | A
  | { readonly _tag: "And" | "Or"; readonly conditions: readonly [Tree<A>, ...Array<Tree<A>>] }
  | { readonly _tag: "Not"; readonly condition: Tree<A> };

export type Condition = Tree<typeof Criterion.Type>;

type Codec = Schema.Codec<Condition, Tree<typeof Criterion.Encoded>>;

const nested = Schema.suspend((): Codec => Condition);

export const Condition: Codec = Schema.Union([
  Criterion,
  Schema.TaggedStruct("And", { conditions: Schema.NonEmptyArray(nested) }),
  Schema.TaggedStruct("Or", { conditions: Schema.NonEmptyArray(nested) }),
  Schema.TaggedStruct("Not", { condition: nested }),
]);
